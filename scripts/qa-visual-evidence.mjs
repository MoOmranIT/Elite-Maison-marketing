/**
 * Capture representative localized screenshots for owner visual review.
 * Output: .qa/visual-evidence/ (not deployed)
 */
import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";
import { spawn } from "node:child_process";

const ROOT = process.cwd();
const OUT = join(ROOT, ".qa", "visual-evidence");
const PORT = Number(process.env.QA_VISUAL_PORT || 4195);
const BASE = `http://127.0.0.1:${PORT}`;

const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "mobile", width: 390, height: 844 }
];

const ROUTES = [
  { slug: "home", path: "" },
  { slug: "consulting-hub", path: "/consulting" },
  { slug: "execution-hub", path: "/execution" },
  { slug: "sectors-hub", path: "/sectors" },
  { slug: "consulting-detail", path: "/consulting/business-growth" },
  { slug: "execution-detail", path: "/execution/performance-marketing" },
  { slug: "sector-detail", path: "/sectors/healthcare" },
  { slug: "geo-dubai", path: "/growth-marketing-consultancy-dubai" },
  { slug: "geo-saudi", path: "/growth-consulting-saudi-arabia" },
  { slug: "contact", path: "/contact" }
];

function startServer() {
  return spawn(process.execPath, [join(ROOT, "server.mjs")], {
    cwd: ROOT,
    env: { ...process.env, PORT: String(PORT) },
    stdio: "inherit",
    shell: false
  });
}

async function reachable() {
  try {
    const res = await fetch(`${BASE}/en`, { signal: AbortSignal.timeout(1500) });
    return res.ok;
  } catch {
    return false;
  }
}

if (!existsSync(join(ROOT, "dist", "index.html"))) {
  console.error("[qa:visual] FAIL: missing dist/index.html — run `npm run build` first");
  process.exit(1);
}

mkdirSync(OUT, { recursive: true });
const server = startServer();
for (let i = 0; i < 80; i++) {
  if (await reachable()) break;
  await new Promise((r) => setTimeout(r, 500));
}

if (!(await reachable())) {
  console.error("[qa:visual] FAIL: dist server not reachable on port", PORT);
  server.kill();
  process.exit(1);
}

const browser = await chromium.launch({ channel: "chrome" }).catch(() => chromium.launch());
const context = await browser.newContext();
let captured = 0;
const browserErrors = [];
const visualFailures = [];

try {
  for (const lang of ["en", "ar"]) {
    for (const route of ROUTES) {
      for (const vp of VIEWPORTS) {
        const page = await context.newPage();
        await page.setViewportSize({ width: vp.width, height: vp.height });
        const url = `${BASE}/${lang}${route.path}`;
        page.on("pageerror", (error) => browserErrors.push(`${url} pageerror: ${error.message}`));
        page.on("console", (message) => {
          if (message.type() === "error" && !message.text().includes("ERR_FAILED")) {
            browserErrors.push(`${url} console: ${message.text()}`);
          }
        });
        page.on("requestfailed", (request) => {
          browserErrors.push(`${url} request failed: ${request.url()} (${request.failure()?.errorText || "unknown"})`);
        });
        await page.goto(url, { waitUntil: "networkidle", timeout: 60000 });
        await page.evaluate(() => document.fonts.ready);
        const scrollStep = Math.max(240, Math.floor(vp.height * 0.75));
        const pageHeight = await page.evaluate(() => document.documentElement.scrollHeight);
        for (let top = 0; top < pageHeight; top += scrollStep) {
          await page.evaluate((position) => {
            document.documentElement.scrollTop = position;
            document.body.scrollTop = position;
          }, top);
          await page.waitForTimeout(120);
        }
        await page.evaluate(() => {
          document.documentElement.scrollTop = 0;
          document.body.scrollTop = 0;
        });
        await page.waitForTimeout(300);
        const file = join(OUT, `${lang}-${route.slug}-${vp.name}.png`);
        await page.screenshot({ path: file, fullPage: true });
        if (route.slug === "home") {
          await page.screenshot({
            path: join(OUT, `${lang}-home-${vp.name}-viewport.png`),
            fullPage: false
          });
        }
        if (route.slug === "consulting-hub") {
          await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
          await page.waitForTimeout(300);
          const footerLayout = await page.evaluate(() => {
            const dock = document.querySelector(".contact-dock")?.getBoundingClientRect();
            const phone = document.querySelector(".footer-meta__link:last-child")?.getBoundingClientRect();
            if (!dock || !phone) return { error: "dock or footer phone link missing" };
            const overlap = dock.left < phone.right && dock.right > phone.left &&
              dock.top < phone.bottom && dock.bottom > phone.top;
            return {
              overlap,
              horizontalOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth
            };
          });
          if (footerLayout.error || footerLayout.overlap || footerLayout.horizontalOverflow) {
            visualFailures.push(`${lang}-${vp.name} footer: ${JSON.stringify(footerLayout)}`);
          }
          await page.screenshot({
            path: join(OUT, `${lang}-footer-dock-${vp.name}.png`),
            fullPage: false
          });
        }
        captured += 1;
        await page.close();
      }
    }
  }
} finally {
  await browser.close();
  server.kill();
}

if (browserErrors.length || visualFailures.length) {
  console.error(`[qa:visual] FAIL — ${browserErrors.length} browser errors / failed requests; ${visualFailures.length} layout failures`);
  for (const error of browserErrors) console.error(error);
  for (const failure of visualFailures) console.error(failure);
  process.exitCode = 1;
} else {
  console.log(`[qa:visual] PASS — ${captured} screenshots in ${OUT}; no browser errors, failed requests, or footer dock overlaps`);
}