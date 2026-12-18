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

try {
  for (const lang of ["en", "ar"]) {
    for (const route of ROUTES) {
      for (const vp of VIEWPORTS) {
        const page = await context.newPage();
        await page.setViewportSize({ width: vp.width, height: vp.height });
        const url = `${BASE}/${lang}${route.path}`;
        await page.goto(url, { waitUntil: "networkidle", timeout: 60000 });
        const file = join(OUT, `${lang}-${route.slug}-${vp.name}.png`);
        await page.screenshot({ path: file, fullPage: true });
        captured += 1;
        await page.close();
      }
    }
  }
} finally {
  await browser.close();
  server.kill();
}

console.log(`[qa:visual] PASS — ${captured} screenshots in ${OUT}`);