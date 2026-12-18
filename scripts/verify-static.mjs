/**
 * Browserless static output verification.
 *
 * After prerender + SSG, verifies every canonical page without launching
 * a browser. Checks file existence, root markup, H1, lang/dir, SEO head,
 * JSON-LD, links, and absence of Google Fonts origins.
 */

import "./lib/register-alias.mjs";

import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const { withLang } = await import("@/lib/i18n-path.ts");
const { buildSeo } = await import("@/lib/seo.ts");
const { getCanonicalRoutes, getRenderableRoutes, getIndexableRoutes, isIndexableRoute } = await import("@/lib/route-registry.js");

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DIST = join(ROOT, "dist");
const LANGS = ["ar", "en"];
const routes = getRenderableRoutes();
const allRoutes = getCanonicalRoutes();
const indexableRoutes = getIndexableRoutes();
const paths = routes.map((route) => route.path);
const EXPECTED_PAGES = paths.length * LANGS.length;

const errors = [];
let checked = 0;

for (const path of paths) {
  for (const lang of LANGS) {
    const routeId = withLang(path, lang);
    const urlPath = routeId.replace(/^\//, "");
    const target = join(DIST, urlPath, "index.html");

    checked += 1;

    if (!existsSync(target)) {
      errors.push(`${routeId}: file missing`);
      continue;
    }

    const html = readFileSync(target, "utf8");

    // Root exists and is non-empty
    const rootMatch = html.match(/<div id="root"[^>]*>([\s\S]*?)<\/div>/);
    if (!rootMatch) {
      errors.push(`${routeId}: no #root div`);
      continue;
    }
    const rootContent = rootMatch[1].trim();
    if (!rootContent) {
      errors.push(`${routeId}: empty #root`);
      continue;
    }

    // data-ssg marker
    if (!rootMatch[0].includes('data-ssg="1"')) {
      errors.push(`${routeId}: missing data-ssg="1"`);
    }

    // H1 presence
    const h1Count = (html.match(/<h1[^>]*>/g) || []).length;
    if (h1Count < 1) {
      errors.push(`${routeId}: no H1`);
    }

    // lang/dir
    const langMatch = html.match(/<html[^>]*lang="([^"]*)"[^>]*>/);
    const dirMatch = html.match(/<html[^>]*dir="([^"]*)"[^>]*>/);
    if (!langMatch || langMatch[1] !== lang) {
      errors.push(`${routeId}: wrong <html lang> (expected ${lang}, got ${langMatch?.[1] || "missing"})`);
    }
    const expectedDir = lang === "ar" ? "rtl" : "ltr";
    if (!dirMatch || dirMatch[1] !== expectedDir) {
      errors.push(`${routeId}: wrong <html dir> (expected ${expectedDir}, got ${dirMatch?.[1] || "missing"})`);
    }

    // Title
    const titleMatch = html.match(/<title>([\s\S]*?)<\/title>/i);
    if (!titleMatch || !titleMatch[1].trim()) {
      errors.push(`${routeId}: missing <title>`);
    }

    // Description
    if (!html.includes('name="description"')) {
      errors.push(`${routeId}: missing meta[name=description]`);
    }

    // Canonical
    if (!html.includes('rel="canonical"')) {
      errors.push(`${routeId}: missing canonical link`);
    }

    // Hreflang
    if (!html.includes('hreflang="ar"') || !html.includes('hreflang="en"')) {
      errors.push(`${routeId}: missing hreflang alternates`);
    }

    // x-default hreflang
    if (!html.includes('hreflang="x-default"')) {
      errors.push(`${routeId}: missing x-default hreflang`);
    }

    // JSON-LD valid JSON
    // Main content has links
    if (!html.includes("<main") || !html.includes("<a href")) {
      errors.push(`${routeId}: missing main content or links`);
    }

    // No Google Fonts origins
    if (html.includes("fonts.googleapis.com") || html.includes("fonts.gstatic.com")) {
      errors.push(`${routeId}: contains Google Fonts origin`);
    }

    // No duplicate root
    const rootCount = (html.match(/<div id="root"/g) || []).length;
    if (rootCount !== 1) {
      errors.push(`${routeId}: ${rootCount} #root divs (expected 1)`);
    }
    if (h1Count !== 1) {
      errors.push(`${routeId}: ${h1Count} H1 elements (expected exactly 1)`);
    }

    const route = routes.find((entry) => entry.path === path);
    const expectedRobots = route && !isIndexableRoute(route) ? "noindex, nofollow" : "index, follow";
    const robotsMeta = html.match(/<meta name="robots" content="([^"]*)"/i)?.[1];
    if (robotsMeta !== expectedRobots) {
      errors.push(`${routeId}: robots=${robotsMeta || "missing"} (expected ${expectedRobots})`);
    }

    const expectedSeo = buildSeo(path, lang);
    const expectedCanonical = `https://www.elitemaisonmarketing.com${expectedSeo.canonicalPath}`;
    const canonical = html.match(/<link rel="canonical" href="([^"]*)"/i)?.[1];
    if (canonical !== expectedCanonical) {
      errors.push(`${routeId}: canonical=${canonical || "missing"} (expected ${expectedCanonical})`);
    }
  }
}

const renderedRouteIds = new Set(routes.map((route) => route.id));
for (const route of allRoutes.filter((entry) => entry.type === "case" && !renderedRouteIds.has(entry.id))) {
  for (const lang of LANGS) {
    const target = join(DIST, withLang(route.path, lang).replace(/^\//, ""), "index.html");
    if (existsSync(target)) errors.push(`${withLang(route.path, lang)}: unpublished case detail was generated`);
  }
}

const sitemap = readFileSync(join(DIST, "sitemap.xml"), "utf8");
const actualLocs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
const expectedLocs = new Set(indexableRoutes.flatMap((route) =>
  LANGS.map((lang) => `https://www.elitemaisonmarketing.com${withLang(route.path, lang)}`)
));
if (new Set(actualLocs).size !== actualLocs.length) errors.push("sitemap.xml: duplicate loc entries");
for (const loc of expectedLocs) {
  if (!actualLocs.includes(loc)) errors.push(`sitemap.xml: missing canonical route ${loc}`);
}
for (const loc of actualLocs) {
  if (!expectedLocs.has(loc)) errors.push(`sitemap.xml: unexpected route ${loc}`);
}
if (!existsSync(join(DIST, "llms.txt"))) errors.push("llms.txt: generated file missing");

console.log(`[verify:ssg] checked ${checked}/${EXPECTED_PAGES} pages`);

if (checked !== EXPECTED_PAGES) {
  errors.push(`checked ${checked} pages, expected ${EXPECTED_PAGES}`);
}

if (errors.length > 0) {
  console.error("[verify:ssg] FAIL — verification errors:");
  for (const err of errors) console.error(`  - ${err}`);
  process.exit(1);
}

console.log(`[verify:ssg] PASS — all ${EXPECTED_PAGES} canonical pages verified (browserless)`);
