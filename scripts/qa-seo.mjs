/**
 * SEO / discoverability audit (Phase 5, §63). No npm dependencies; XML uses
 * Python's standard-library parser.
 *
 * Static checks over dist/ (no server needed):
 *   titles, descriptions (+lengths, +duplicates), canonical, hreflang
 *   reciprocity, robots meta, H1/heading order, JSON-LD parse + type rules,
 *   sitemap↔file consistency, 404/shell head, entity consistency, OG/Twitter.
 *
 * Served checks (--serve): status codes with multiple user agents against a
 * plain static server (no SPA fallback), proving 200 canonicals, real 404s
 * and identical treatment for Googlebot/Bingbot/OAI-SearchBot.
 *
 * Usage: node scripts/qa-seo.mjs [--serve]
 */
import { readFileSync, existsSync, createReadStream, statSync, mkdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, dirname, extname, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "node:http";
import { spawnSync } from "node:child_process";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DIST = join(ROOT, "dist");
const PUBLIC = join(ROOT, "public");
const ORIGIN = "https://www.elitemaisonmarketing.com";
const { getCanonicalRoutes, getIndexableRoutes, getRouteById, getRouteByPath, LEGACY_ROUTE_PATHS } =
  await import("../src/lib/route-registry.js");
const { EM } = await import("../src/data/em.js");
const { getFaqEntries } = await import("../src/lib/faq.ts");
const { getOfficialProfiles, PUBLIC_BRAND_NAME } = await import("../src/lib/brand.ts");
const { casesArePublic } = await import("../src/lib/em.ts");

const routes = getCanonicalRoutes();
const indexableRoutes = getIndexableRoutes();
const canonicalPaths = indexableRoutes.map((route) => route.path);
const expectedLocs = new Set(
  ["ar", "en"].flatMap((lang) => indexableRoutes.map((route) => `${ORIGIN}/${lang}${route.path === "/" ? "" : route.path}`))
);

let fails = 0;
let passes = 0;
function ok(cond, label, extra = "") {
  if (cond) {
    passes += 1;
  } else {
    fails += 1;
    console.log(`FAIL ${label}${extra ? " :: " + extra : ""}`);
  }
}

const fileFor = (loc) => {
  const rel = loc.replace(ORIGIN, "").replace(/^\//, "");
  return join(DIST, rel === "" ? "index.html" : rel, "index.html");
};
const normalizedText = (value) => value
  .replace(/<br\s*\/?>/gi, " ")
  .replace(/<[^>]+>/g, "")
  .replace(/&nbsp;/gi, " ")
  .replace(/&amp;/gi, "&")
  .replace(/&lt;/gi, "<")
  .replace(/&gt;/gi, ">")
  .replace(/&quot;/gi, "\"")
  .replace(/&#39;|&apos;/gi, "'")
  .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
  .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
  .replace(/\s+/g, " ")
  .trim();
const visibleFaqEntries = (html) => [...html.matchAll(
  /<details\b(?=[^>]*class="[^"]*\babout-faq__item\b[^"]*")[^>]*>([\s\S]*?)<\/details>/gi
)].map(([, item]) => ({
  question: normalizedText(item.match(/<summary\b[^>]*>([\s\S]*?)<\/summary>/i)?.[1] || ""),
  answer: normalizedText(item.match(/<p\b[^>]*class="[^"]*\babout-faq__answer\b[^"]*"[^>]*>([\s\S]*?)<\/p>/i)?.[1] || "")
}));

/* --------------------------------------------------------- route registry */

const expectedTypeCounts = {
  home: 1,
  about: 1,
  consulting: 1,
  "consulting-detail": 8,
  execution: 1,
  "execution-detail": 6,
  sectors: 1,
  "sector-detail": 6,
  cases: 1,
  case: 5,
  insights: 1,
  insight: 6,
  contact: 1,
  geo: 3
};
const actualTypeCounts = Object.fromEntries(
  Object.keys(expectedTypeCounts).map((type) => [type, routes.filter((route) => route.type === type).length])
);
for (const [type, count] of Object.entries(expectedTypeCounts)) {
  ok(actualTypeCounts[type] === count, `registry-count-${type}`, `found=${actualTypeCounts[type]} expected=${count}`);
}
ok(routes.length === 42, "registry-total", `found=${routes.length}`);
ok(new Set(routes.map((route) => route.id)).size === routes.length, "registry-unique-ids");
ok(new Set(routes.map((route) => route.path)).size === routes.length, "registry-unique-paths");
ok(routes.every((route) => route.path === "/" || /^\/[a-z0-9/-]+$/.test(route.path)), "registry-canonical-path-shape");

const originalPaths = [
  "/", "/about", "/consulting", "/execution", "/sectors", "/cases", "/insights", "/contact",
  "/cases/attractive-smile", "/cases/bloom", "/cases/bin-ablan", "/cases/patchouli", "/cases/ai-brains",
  "/insights/growth-guide", "/insights/sales-article", "/insights/expansion-brief",
  "/insights/ai-insight", "/insights/cx-check", "/insights/gcc-market-entry-readiness"
];
ok(originalPaths.length === 19, "registry-baseline-localized-count", `localized=${originalPaths.length * 2}`);
for (const path of originalPaths) ok(Boolean(getRouteByPath(path)), `registry-original-route-${path}`);
ok(
  routes.filter((route) => ["consulting-detail", "execution-detail", "sector-detail", "geo"].includes(route.type)).length === 23,
  "registry-expansion-localized-count",
  "expected 23 added canonical routes / 46 localized pages"
);
for (const [legacy, path] of Object.entries(LEGACY_ROUTE_PATHS)) {
  ok(Boolean(getRouteByPath(path)), `legacy-map-target-${legacy}`, path);
}
for (const route of routes) {
  if (route.parentPath) ok(Boolean(getRouteByPath(route.parentPath)), `registry-parent-${route.id}`, route.parentPath);
  for (const id of route.relatedServices || []) {
    const related = getRouteById(id);
    ok(related?.type === "consulting-detail" || related?.type === "execution-detail", `registry-service-reference-${route.id}`, id);
  }
  for (const id of route.relatedSectors || []) {
    ok(getRouteById(id)?.type === "sector-detail", `registry-sector-reference-${route.id}`, id);
  }
  for (const id of route.supportingCaseIds || []) {
    ok(getRouteById(`case-${id}`)?.type === "case", `registry-case-reference-${route.id}`, id);
  }
  for (const id of route.supportingInsightIds || []) {
    ok(getRouteById(`insight-${id}`)?.type === "insight", `registry-insight-reference-${route.id}`, id);
  }
  if (["consulting-detail", "execution-detail", "sector-detail", "geo"].includes(route.type)) {
    for (const lang of ["ar", "en"]) {
      const intent = route.intent?.[lang];
      ok(Boolean(intent?.primary && intent.topic && intent.audience && intent.distinction), `registry-intent-${route.id}-${lang}`);
    }
  }
}
for (const id of [...EM.CASES.map((item) => item.id)]) {
  ok(getRouteByPath(`/cases/${id}`)?.id === `case-${id}`, `registry-case-source-${id}`);
}
for (const id of [...EM.INSIGHTS.map((item) => item.id)]) {
  ok(getRouteByPath(`/insights/${id}`)?.id === `insight-${id}`, `registry-insight-source-${id}`);
}
for (const path of ["/unknown", "/consulting/not-a-service", "/sectors/not-a-sector"]) {
  ok(getRouteByPath(path) === null, `registry-unknown-${path}`);
}

/* ------------------------------------------------------------ sitemap map */

const sitemap = readFileSync(join(DIST, "sitemap.xml"), "utf8");
const publicSitemap = readFileSync(join(PUBLIC, "sitemap.xml"), "utf8");
const baselineSitemapHash = "4606A3FC82F6A8C9706E005391F223346089ABDE6AF3C473F5A2413397797E1E";
const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
const sitemapEntries = [...sitemap.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((m) => m[1]);
const xmlParser = process.platform === "win32" ? "python" : "python3";
const xmlResult = spawnSync(xmlParser, ["-c", "import sys, xml.etree.ElementTree as ET; ET.parse(sys.stdin)"], {
  input: sitemap,
  encoding: "utf8"
});
ok(xmlResult.status === 0, "sitemap-xml-well-formed", xmlResult.stderr.trim());
ok(locs.length === expectedLocs.size, "sitemap-url-count", `found=${locs.length} expected=${expectedLocs.size}`);
ok(new Set(locs).size === locs.length, "sitemap-no-duplicates");
ok(!locs.some((u) => /\.html|404|\?|#|preview|localhost|127\.0\.0\.1/i.test(u)), "sitemap-canonical-only");
const arCount = locs.filter((u) => /\/ar(\/|$)/.test(u)).length;
const enCount = locs.filter((u) => /\/en(\/|$)/.test(u)).length;
ok(arCount === canonicalPaths.length && enCount === canonicalPaths.length, "sitemap-lang-split", `ar=${arCount} en=${enCount} expected=${canonicalPaths.length}`);
ok(locs.length === 84 && arCount === 42 && enCount === 42, "sitemap-approved-84-url-inventory");
ok(createHash("sha256").update(publicSitemap).digest("hex").toUpperCase() === baselineSitemapHash, "approved-source-sitemap-baseline-sha256");
for (const expected of expectedLocs) ok(locs.includes(expected), "sitemap-route-registry", expected);
for (const u of locs) ok(existsSync(fileFor(u)), "sitemap-file-exists", u);
ok(publicSitemap === sitemap, "sitemap-byte-identical-to-approved-source");

const routeByPath = new Map(routes.map((route) => [route.path, route]));
const today = new Date();
const todayUtc = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
let lastmodMissing = 0;
let lastmodInvalid = 0;
for (const entry of sitemapEntries) {
  const loc = entry.match(/<loc>([^<]+)<\/loc>/)?.[1] || "";
  const routePath = loc.replace(ORIGIN, "").replace(/^\/(?:ar|en)/, "") || "/";
  const route = routeByPath.get(routePath);
  const lastmod = entry.match(/<lastmod>([^<]+)<\/lastmod>/)?.[1];
  if (!route?.lastmod) {
    if (lastmod) lastmodInvalid += 1;
    else lastmodMissing += 1;
    continue;
  }
  const timestamp = Date.parse(lastmod || "");
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(lastmod || "") && !Number.isNaN(timestamp);
  if (!validDate || lastmod !== route.lastmod || timestamp > todayUtc + 86400000) lastmodInvalid += 1;
}
ok(lastmodInvalid === 0, "sitemap-lastmod-valid", `invalid=${lastmodInvalid}`);
ok(sitemapEntries.filter((entry) => /<lastmod>/.test(entry)).length === 54, "sitemap-lastmod-covered-54");
ok(lastmodMissing === 30, "sitemap-lastmod-omitted-30");
console.log(`INFO sitemap-lastmod omitted=${lastmodMissing} (routes without a trustworthy modification date)`);

/* ---------------------------------------------------------- per-page head */

const tag = (html, re) => html.match(re)?.[1] || "";
const titles = new Map();
const descs = new Map();
const faqRouteAudit = [];
const FORBIDDEN_TYPES = ["Review", "AggregateRating", "HowTo", "SpeakableSpecification", "Product", "Event", "Course", "JobPosting", "NewsArticle", "LocalBusiness"];

for (const u of locs) {
  const html = readFileSync(fileFor(u), "utf8");
  const lang = /\/ar(\/|$)/.test(u) ? "ar" : "en";
  const scope = u.replace(ORIGIN, "");
  const routePath = scope.replace(/^\/(?:ar|en)/, "") || "/";

  const title = tag(html, /<title>([\s\S]*?)<\/title>/i);
  ok(title.length > 10, `title-present ${scope}`);
  ok(!/Elite Maison Marketing Consultancies|Elite Maison(?!\s+Marketing)/.test(title), `public-brand-in-title ${scope}`);
  titles.set(title, [...(titles.get(title) || []), scope]);

  const desc = tag(html, /<meta name="description" content="([^"]*)"/i);
  ok(desc.length > 30, `desc-present ${scope}`);
  ok(desc.length <= 165, `desc-length ${scope}`, `len=${desc.length}`);
  ok(!/Elite Maison Marketing Consultancies|Elite Maison(?!\s+Marketing)/.test(desc), `public-brand-in-description ${scope}`);
  descs.set(desc, [...(descs.get(desc) || []), scope]);

  const canonical = tag(html, /<link rel="canonical" href="([^"]*)"/i);
  ok(canonical === u, `canonical-self ${scope}`, `got=${canonical}`);
  ok(!/localhost|127\.0\.0\.1|\?|#/.test(canonical), `canonical-clean ${scope}`);

  const htmlTag = html.match(/<html lang="([^"]*)" dir="([^"]*)">/i);
  ok(htmlTag?.[1] === lang, `html-lang ${scope}`, `got=${htmlTag?.[1]}`);
  ok(htmlTag?.[2] === (lang === "ar" ? "rtl" : "ltr"), `html-dir ${scope}`);

  const robots = tag(html, /<meta name="robots" content="([^"]*)"/i);
  ok(robots === "index, follow", `robots-meta ${scope}`, `got=${robots}`);
  const visibleFaqContent = visibleFaqEntries(html);
  const sourceFaqContent = getFaqEntries(routePath, lang);
  const normalizedSourceFaqs = sourceFaqContent.map(({ question, answer }) => ({
    question: normalizedText(question),
    answer: normalizedText(answer)
  }));
  const faqContentMatches = JSON.stringify(visibleFaqContent) === JSON.stringify(normalizedSourceFaqs);
  const faqPublicationFilter = routePath !== "/cases" ||
    (casesArePublic() ? sourceFaqContent.length > 0 : sourceFaqContent.length === 0);
  ok(faqContentMatches, `faq-visible-source-match ${scope}`);
  ok(faqPublicationFilter, `faq-publication-filter ${scope}`);
  let faqSchemaCount = 0;
  let faqQuestionCount = 0;
  let faqCanonicalAssociation = true;

  const href = (h) => tag(html, new RegExp(`<link rel="alternate" hreflang="${h}" href="([^"]*)"`, "i"));
  const other = lang === "ar" ? "en" : "ar";
  const selfAlt = href(lang);
  const otherAlt = href(other);
  const xdef = href("x-default");
  ok(selfAlt === u, `hreflang-self ${scope}`);
  ok(otherAlt.startsWith(ORIGIN), `hreflang-other-absolute ${scope}`);
  ok(xdef === href("en"), `hreflang-xdefault-en ${scope}`, `got=${xdef}`);
  // Reciprocity: the alternate file must point back.
  if (existsSync(fileFor(otherAlt))) {
    const otherHtml = readFileSync(fileFor(otherAlt), "utf8");
    const back = tag(otherHtml, new RegExp(`<link rel="alternate" hreflang="${lang}" href="([^"]*)"`, "i"));
    ok(back === u, `hreflang-reciprocal ${scope}`);
  } else {
    ok(false, `hreflang-target-exists ${scope}`, otherAlt);
  }

  // Headings in static HTML.
  const main = html.match(/<main[\s\S]*?<\/main>/i)?.[0] || "";
  ok((main.match(/<h1[\s>]/g) || []).length === 1, `h1-once ${scope}`);
  if (routePath === "/") {
    const h1 = main.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1] || "";
    const visibleH1 = h1
      .replace(/<[^>]+>/g, "")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/\s+/g, " ")
      .trim();
    const slogan = main.match(/<p\b[^>]*class="[^"]*\bhero__tagline\b[^"]*"[^>]*>([\s\S]*?)<\/p>/i)?.[1] || "";
    const visibleSlogan = slogan.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
    const expectedH1 = lang === "ar"
      ? "شركة استشارات نمو وتسويق في دبي والإمارات"
      : "Growth & Marketing Consultancy in Dubai, UAE";
    const expectedSlogan = lang === "ar"
      ? "وضوح أكبر. قرارات أفضل. نمو محقق."
      : "Greater clarity. Better decisions. Measurable growth.";
    ok(visibleH1 === expectedH1, `homepage-h1-${lang}`, `got=${visibleH1}`);
    ok(visibleSlogan === expectedSlogan, `homepage-slogan-${lang}`, `got=${visibleSlogan}`);
  }
  const headOrder = [...main.matchAll(/<(h[1-3])[\s>]/g)].map((m) => m[1]);
  let orderBad = headOrder[0] !== "h1";
  for (let i = 1; i < headOrder.length && !orderBad; i += 1) {
    if (Number(headOrder[i][1]) - Number(headOrder[i - 1][1]) > 1) orderBad = true;
  }
  ok(!orderBad, `heading-order ${scope}`, headOrder.slice(0, 6).join(","));

  // JSON-LD.
  const rawLd = tag(html, /<script type="application\/ld\+json" id="em-jsonld">([\s\S]*?)<\/script>/i);
  let ld = null;
  try {
    ld = JSON.parse(rawLd);
  } catch {
    ok(false, `jsonld-parse ${scope}`);
  }
  if (ld) {
    ok(ld["@context"] === "https://schema.org", `jsonld-context ${scope}`);
    const graph = Array.isArray(ld["@graph"]) ? ld["@graph"] : [];
    ok(graph.length > 0, `jsonld-graph ${scope}`);
    const types = graph.map((n) => n["@type"]);
    ok(!types.some((t) => FORBIDDEN_TYPES.includes(t)), `jsonld-no-forbidden ${scope}`, types.join(","));
    const orgNodes = graph.filter((node) => node["@type"] === "Organization");
    ok(orgNodes.length === 1, `organization-entity-count ${scope}`, `found=${orgNodes.length}`);
    const organizationId = `${ORIGIN}/#org`;
    for (const node of graph) {
      if (node["@type"] === "Article") {
        ok(!!(node.headline && node.description && node.mainEntityOfPage && node.publisher), `article-fields ${scope}`);
        ok(node.inLanguage === lang, `article-lang ${scope}`);
        ok(!node.datePublished && !node.author?.name, `article-no-invented ${scope}`);
      }
      if (node["@type"] === "BreadcrumbList") {
        const items = node.itemListElement || [];
        ok(items.length >= 2 && items.every((it, i) => it.position === i + 1), `crumb-positions ${scope}`);
        ok(items.every((it) => String(it.item || "").startsWith(ORIGIN)), `crumb-absolute ${scope}`);
      }
      if (node["@type"] === "Organization") {
        ok(node.name === PUBLIC_BRAND_NAME, `org-name ${scope}`);
        ok(node["@id"] === `${ORIGIN}/#org`, `org-stable-id ${scope}`);
        ok(node.email === EM.CONFIG.contact.email, `org-email ${scope}`);
        ok(node.telephone === "+971555400705", `org-normalized-phone ${scope}`);
        ok(!("legalName" in node) && !("address" in node), `org-no-unverified-legal-or-address ${scope}`);
        const verifiedProfiles = getOfficialProfiles().map((profile) => profile.url);
        ok(JSON.stringify(node.sameAs || []) === JSON.stringify(verifiedProfiles), `org-verified-sameas-only ${scope}`);
      }
      if (node["@type"] === "WebSite") {
        ok(node.name === PUBLIC_BRAND_NAME && !!node["@id"], `website-entity ${scope}`);
      }
      if (node["@type"] === "Service") {
        ok(!!node.name && node.provider?.["@id"] === organizationId, `service-brand-entity-link ${scope}`);
      }
      if (node["@type"] === "FAQPage") {
        ok(node["@id"] === `${u}#faq`, `faq-id ${scope}`);
        ok(node.inLanguage === lang, `faq-language ${scope}`);
        ok(Array.isArray(node.mainEntity) && node.mainEntity.length > 0, `faq-questions ${scope}`);
      }
    }
    const visibleFaqs = getFaqEntries(routePath, lang);
    const faqNodes = graph.filter((node) => node["@type"] === "FAQPage");
    const webpageNodes = graph.filter((node) => node["@type"] === "WebPage");
    faqSchemaCount = faqNodes.length;
    ok(faqNodes.length === (visibleFaqs.length ? 1 : 0), `faq-page-eligibility ${scope}`, `visible=${visibleFaqs.length} schema=${faqNodes.length}`);
    if (faqNodes.length === 1) {
      faqQuestionCount = faqNodes[0].mainEntity?.length || 0;
      const actualFaqs = faqNodes[0].mainEntity.map((item) => ({
        question: item.name,
        answer: item.acceptedAnswer?.text
      }));
      ok(JSON.stringify(actualFaqs) === JSON.stringify(visibleFaqs), `faq-visible-content-match ${scope}`);
      const expectedWebpageId = `${u}#webpage`;
      faqCanonicalAssociation = faqNodes[0].url === u &&
        faqNodes[0]["@id"] === `${u}#faq` &&
        faqNodes[0].isPartOf?.["@id"] === expectedWebpageId &&
        webpageNodes.length === 1 &&
        webpageNodes[0]["@id"] === expectedWebpageId &&
        webpageNodes[0].mainEntity?.["@id"] === `${u}#faq`;
      ok(faqCanonicalAssociation, `faq-canonical-page-association ${scope}`);
    }
    if (faqNodes.length === 0) {
      faqCanonicalAssociation = visibleFaqContent.length === 0 && visibleFaqs.length === 0;
    }
    const schemaFaqContent = (faqNodes[0]?.mainEntity || []).map((item) => ({
      question: normalizedText(item.name || ""),
      answer: normalizedText(item.acceptedAnswer?.text || "")
    }));
    ok(
      JSON.stringify(visibleFaqContent) === JSON.stringify(schemaFaqContent),
      `faq-rendered-html-schema-match ${scope}`
    );
  }
  faqRouteAudit.push({
    url: u,
    visibleSection: visibleFaqContent.length > 0,
    visibleQuestions: visibleFaqContent.length,
    faqPageEntities: faqSchemaCount,
    structuredQuestions: faqQuestionCount,
    visibleSourceSchemaMatch: faqContentMatches,
    canonicalPageAssociation: faqCanonicalAssociation,
    publicationPolicyMatch: faqPublicationFilter
  });

  // OG / Twitter.
  const ogUrl = tag(html, /<meta property="og:url" content="([^"]*)"/i);
  ok(ogUrl === u, `og-url-self ${scope}`);
  ok(!!tag(html, /<meta property="og:title" content="([^"]*)"/i), `og-title ${scope}`);
  ok(!!tag(html, /<meta property="og:description" content="([^"]*)"/i), `og-desc ${scope}`);
  ok(tag(html, /<meta property="og:type" content="([^"]*)"/i) === (scope.includes("/cases/") || scope.includes("/insights/") ? "article" : "website"), `og-type ${scope}`);
  const ogImage = tag(html, /<meta property="og:image" content="([^"]*)"/i);
  ok(ogImage === `${ORIGIN}/assets/images/og-share.png`, `og-image ${scope}`);
  ok(!!tag(html, /<meta name="twitter:card" content="([^"]*)"/i), `twitter-card ${scope}`);
  ok(tag(html, /<meta property="og:site_name" content="([^"]*)"/i) === PUBLIC_BRAND_NAME, `site-name ${scope}`);

  const route = routeByPath.get(routePath);
  if (route && ["consulting-detail", "execution-detail", "sector-detail", "geo"].includes(route.type)) {
    const graph = JSON.parse(tag(html, /<script type="application\/ld\+json" id="em-jsonld">([\s\S]*?)<\/script>/i));
    const types = (graph["@graph"] || []).map((node) => node["@type"]);
    ok(types.includes("WebPage") && types.includes("BreadcrumbList"), `commercial-webpage-schema ${scope}`);
    if (route.type === "consulting-detail" || route.type === "execution-detail") {
      ok(types.includes("Service"), `service-schema ${scope}`);
    }
    if (route.type === "geo") {
      ok(types.includes("Service"), `geo-service-schema ${scope}`);
    }
  }
}

const faqPages = faqRouteAudit.filter((route) => route.visibleSection);
const faqRouteAuditPath = join(ROOT, ".qa", "faq-route-audit.json");
mkdirSync(dirname(faqRouteAuditPath), { recursive: true });
writeFileSync(faqRouteAuditPath, `${JSON.stringify(faqRouteAudit, null, 2)}\n`, "utf8");
ok(
  faqRouteAudit.length === locs.length &&
  faqRouteAudit.every((route) =>
    route.visibleSourceSchemaMatch &&
    route.canonicalPageAssociation &&
    route.publicationPolicyMatch &&
    route.visibleQuestions === route.structuredQuestions &&
    route.faqPageEntities === (route.visibleSection ? 1 : 0)
  ),
  "faq-route-level-audit-complete"
);
console.log(`INFO FAQ route audit: ${faqPages.length} FAQ pages, ${faqPages.reduce((sum, route) => sum + route.visibleQuestions, 0)} visible/schema questions; details=${faqRouteAuditPath}`);
for (const route of faqPages) {
  console.log(`FAQ ${route.url}: visible=${route.visibleQuestions} schema=${route.structuredQuestions} exact=true canonical=true`);
}

/* --------------------------------------- crawlability / internal link graph */

const linkGraph = new Map();
const unresolvedInternalLinks = [];
for (const loc of expectedLocs) {
  const html = readFileSync(fileFor(loc), "utf8");
  const edges = new Set();
  for (const match of html.matchAll(/<a\b[^>]*\bhref=(["'])(.*?)\1/gi)) {
    const rawHref = match[2].replace(/&amp;/g, "&").trim();
    if (!rawHref || rawHref.startsWith("#")) continue;
    let target;
    try {
      target = new URL(rawHref, loc);
    } catch {
      continue;
    }
    if (target.origin !== ORIGIN || /^\/assets\//.test(target.pathname)) continue;
    const path = target.pathname.replace(/\/+$/, "") || "/";
    if (/\.(?:html?|pdf)$/i.test(path)) {
      unresolvedInternalLinks.push(`${loc} -> ${rawHref}`);
      continue;
    }
    if (!/^\/(?:ar|en)(?:\/|$)/.test(path)) continue;
    const targetLoc = `${ORIGIN}${path}`;
    if (!expectedLocs.has(targetLoc)) {
      unresolvedInternalLinks.push(`${loc} -> ${rawHref}`);
      continue;
    }
    edges.add(targetLoc);
  }
  linkGraph.set(loc, edges);
}
ok(unresolvedInternalLinks.length === 0, "internal-links-resolve", unresolvedInternalLinks.slice(0, 10).join(" | "));

const unreachable = [];
for (const lang of ["ar", "en"]) {
  const start = `${ORIGIN}/${lang}`;
  const visited = new Set();
  const pending = [start];
  while (pending.length) {
    const current = pending.shift();
    if (!current || visited.has(current)) continue;
    visited.add(current);
    for (const next of linkGraph.get(current) || []) {
      if (!visited.has(next)) pending.push(next);
    }
  }
  for (const route of indexableRoutes) {
    const loc = `${ORIGIN}/${lang}${route.path === "/" ? "" : route.path}`;
    if (!visited.has(loc)) unreachable.push(loc);
  }
}
ok(unreachable.length === 0, "sitemap-routes-reachable-from-home", unreachable.slice(0, 15).join(", "));
console.log(`INFO crawl graph localized_routes=${expectedLocs.size} reachable=${expectedLocs.size - unreachable.length}`);

const dupTitles = [...titles.entries()].filter(([, v]) => v.length > 1);
ok(dupTitles.length === 0, "duplicate-titles", JSON.stringify(dupTitles.slice(0, 3)));
const dupDescs = [...descs.entries()].filter(([, v]) => v.length > 1);
ok(dupDescs.length === 0, "duplicate-descriptions", JSON.stringify(dupDescs.map(([k, v]) => [k.slice(0, 40), v]).slice(0, 3)));

/* ------------------------------------------------- 404 / shell / robots */

const notfound = readFileSync(join(DIST, "404.html"), "utf8");
ok(notfound.includes("noindex"), "404-noindex");
ok(!notfound.includes('rel="canonical"'), "404-no-canonical");
ok(notfound.includes("الصفحة التي تبحث عنها غير موجودة.") && notfound.includes("The page you are looking for does not exist."), "404-approved-wording");
ok(!locs.some((u) => /404/.test(u)), "404-not-in-sitemap");

const shell = readFileSync(join(DIST, "index.html"), "utf8");
ok(shell.includes(`rel="canonical" href="${ORIGIN}/en"`), "shell-canonical-en");

const robotsTxt = readFileSync(join(DIST, "robots.txt"), "utf8");
const closed = /Disallow: \//.test(robotsTxt) && !/Sitemap:/.test(robotsTxt);
console.log(`INFO robots-mode=${closed ? "PRE-RELEASE-closed" : "production-open"}`);
if (!closed) {
  ok(robotsTxt.includes(`Sitemap: ${ORIGIN}/sitemap.xml`), "robots-canonical-sitemap");
  ok(/User-agent: OAI-SearchBot[\s\S]*?Allow: \//.test(robotsTxt), "robots-allows-oai-search");
  ok(/User-agent: GPTBot[\s\S]*?Disallow: \//.test(robotsTxt), "robots-keeps-gptbot-blocked");
  ok(/User-agent: \*[\s\S]*?Allow: \//.test(robotsTxt), "robots-allows-general-crawling");
}

/* ------------------------------------------------------------- og asset */

const ogPath = join(DIST, "assets", "images", "og-share.png");
ok(existsSync(ogPath), "og-file-exists");
ok(existsSync(join(DIST, "assets", "images", "favicon.png")), "favicon-file-exists");

console.log(`\nSTATIC passes=${passes} fails=${fails}`);

/* ------------------------------------------------------ served checks */

if (process.argv.includes("--serve")) {
  const MIME = { ".html": "text/html", ".xml": "application/xml", ".txt": "text/plain", ".png": "image/png" };
  const server = createServer((req, res) => {
    const raw = decodeURIComponent((req.url || "/").split("?")[0]);
    if (raw.includes("..")) {
      res.statusCode = 400;
      res.end();
      return;
    }
    let file = normalize(join(DIST, raw));
    let okFile = false;
    try {
      const st = statSync(file);
      if (st.isDirectory()) file = join(file, "index.html");
      okFile = statSync(file).isFile();
    } catch {
      okFile = false;
    }
    if (!okFile) {
      res.statusCode = 404;
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.end(readFileSync(join(DIST, "404.html")));
      return;
    }
    res.statusCode = 200;
    res.setHeader("Content-Type", `${MIME[extname(file)] || "application/octet-stream"}; charset=utf-8`);
    createReadStream(file).pipe(res);
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const port = server.address().port;
  const agents = {
    browser: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/152",
    googlebot: "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
    bingbot: "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)",
    oai: "OAI-SearchBot/1.0; +https://openai.com/searchbot"
  };
  const fetchAs = async (path, ua) => {
    const res = await fetch(`http://127.0.0.1:${port}${path}`, { headers: { "user-agent": agents[ua] } });
    const body = await res.text();
    return { status: res.status, body };
  };
  // Canonicals 200 + identical across agents (no UA discrimination).
  for (const sample of [`/ar`, `/en`, `/ar/consulting`, `/en/consulting/market-entry`, `/ar/execution/ai-automation`, `/en/sectors/healthcare`, `/ar/growth-marketing-consultancy-dubai`, `/en/cases/bloom`, `/ar/insights/cx-check`, `/en/contact`]) {
    const ref = await fetchAs(sample, "browser");
    ok(ref.status === 200, `serve-200 ${sample}`, `got=${ref.status}`);
    for (const ua of ["googlebot", "bingbot", "oai"]) {
      const alt = await fetchAs(sample, ua);
      ok(alt.status === 200 && alt.body === ref.body, `serve-same-${ua} ${sample}`, `status=${alt.status}`);
    }
  }
  // Unknown + legacy aliases 404 (no soft-404 duplicates).
  for (const bad of [`/ar/nope`, `/en/consulting/not-a-service`, `/ar/sectors/not-a-sector`, `/consulting.html`, `/about.html`, `/en/case.html`]) {
    const ref = await fetchAs(bad, "browser");
    ok(ref.status === 404, `serve-404 ${bad}`, `got=${ref.status}`);
    const g = await fetchAs(bad, "googlebot");
    ok(g.status === 404 && g.body === ref.body, `serve-404-same-googlebot ${bad}`);
  }
  ok((await fetchAs("/robots.txt", "browser")).status === 200, "serve-robots");
  ok((await fetchAs("/sitemap.xml", "browser")).status === 200, "serve-sitemap");
  server.close();
  console.log(`SERVED passes=${passes} fails=${fails}`);
}

if (fails > 0) {
  console.error(`\nqa-seo: ${fails} FAILURES`);
  process.exit(1);
}
console.log("qa-seo: ALL CHECKS PASS");
