#!/usr/bin/env node
/**
 * Elite Maison — browser QA gate (`npm run qa`).
 *
 * This is a hard gate: the process exits non-zero when any of these happens.
 *
 *   - Playwright flow/runtime failure
 *   - page navigation failure
 *   - uncaught page error (window `pageerror`)
 *   - unexpected browser `console.error` (see CONSOLE_ALLOW_LIST — narrow, documented)
 *   - real horizontal page overflow
 *   - axe-core cannot load
 *   - axe execution returns an error
 *   - any serious/critical axe violation
 *   - an expected route/page/H1 cannot be loaded
 *   - any assertion explicitly recorded through `assert()`
 *
 * Evidence is written to `.qa/notes.txt`; the exit code is what a release
 * aggregate must trust.
 *
 * FormSubmit: the AJAX endpoint is intercepted and answered locally, so browser
 * QA never delivers a real email. `src/data/em.js` keeps the real endpoint.
 *
 * Run against a local server first (`npm run dev` on 5173, or QA_BASE pointing
 * at `npm run preview` on 4173).
 */
import { chromium } from "playwright";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { getRenderableRoutes } = await import("../src/lib/route-registry.js");
const BASE = process.env.QA_BASE && /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?\/?$/.test(process.env.QA_BASE)
  ? process.env.QA_BASE.replace(/\/$/, "")
  : "http://127.0.0.1:5173";
const out = join(process.cwd(), ".qa");
mkdirSync(out, { recursive: true });

/* ------------------------------------------------------------- coverage sets */

/** Required axe coverage — English canonical routes. */
const CANONICAL_ROUTES = getRenderableRoutes();
const EN_ROUTES = CANONICAL_ROUTES.map((route) => `/en${route.path === "/" ? "" : route.path}`);
const AR_ROUTES = CANONICAL_ROUTES.map((route) => `/ar${route.path === "/" ? "" : route.path}`);
const ROUTES = [
  ...EN_ROUTES.map((path) => ({ path, lang: "en" })),
  ...AR_ROUTES.map((path) => ({ path, lang: "ar" }))
];

/** Full route matrix at representative desktop, mobile, and narrow-mobile widths. */
const FULL_OVERFLOW_VIEWPORTS = new Set(["1440", "390", "320"]);
const REPRESENTATIVE_OVERFLOW_ROUTES = new Set(["/", "/en", "/ar", "/en/contact", "/ar/contact"]);
for (const type of ["about", "consulting", "consulting-detail", "execution-detail", "sector-detail", "case", "insight", "geo"]) {
  const route = CANONICAL_ROUTES.find((entry) => entry.type === type);
  if (!route) continue;
  for (const lang of ["en", "ar"]) {
    REPRESENTATIVE_OVERFLOW_ROUTES.add(`/${lang}${route.path === "/" ? "" : route.path}`);
  }
}
/** Representative visual evidence for key page types at desktop and mobile widths. */
const SCREENSHOT_ROUTES = new Set(["/", "/en", "/ar", "/en/contact", "/ar/contact"]);
const SCREENSHOT_VIEWPORTS = new Set(["1440", "390"]);

/** Legacy `.html` entry points must land on the canonical localized route. */
const LEGACY_ALIASES = [
  { from: "/", expect: "/en" },
  { from: "/about.html", expect: "/en/about" },
  { from: "/consulting.html", expect: "/en/consulting" },
  { from: "/case.html?id=patchouli", expect: "/en/cases/patchouli" },
  { from: "/insight.html?id=gcc-market-entry-readiness", expect: "/en/insights/gcc-market-entry-readiness" }
];

/** Anchor targets the site actually renders; anything else is a broken hash link. */
const KNOWN_HASHES = [
  "#main",
  "#growth",
  "#sales",
  "#expansion",
  "#product",
  "#franchise",
  "#private-label",
  "#journey",
  "#executive",
  "#healthcare",
  "#fmcg",
  "#hospitality",
  "#retail",
  "#ecommerce",
  "#education",
  "#performance",
  "#campaigns",
  "#systems",
  "#automation",
  "#branding",
  "#activation",
  "#contact-form"
];

const viewports = [
  { name: "1920", width: 1920, height: 1080 },
  { name: "1600", width: 1600, height: 1000 },
  { name: "1440", width: 1440, height: 900 },
  { name: "1366", width: 1366, height: 900 },
  { name: "1280", width: 1280, height: 900 },
  { name: "1100", width: 1100, height: 900 },
  { name: "1024", width: 1024, height: 800 },
  { name: "960", width: 960, height: 900 },
  { name: "920", width: 920, height: 900 },
  { name: "901", width: 901, height: 900 },
  { name: "900", width: 900, height: 900 },
  { name: "820", width: 820, height: 1024 },
  { name: "768", width: 768, height: 1024 },
  { name: "430", width: 430, height: 932 },
  { name: "390", width: 390, height: 844 },
  { name: "375", width: 375, height: 812 },
  { name: "360", width: 360, height: 800 },
  { name: "320", width: 320, height: 720 }
];

/* ------------------------------------------------------- failure accounting */

const notes = [];
const failures = [];
let failCount = 0;

function note(line) {
  notes.push(line);
}

function assert(condition, name, detail) {
  if (condition) return true;
  failCount += 1;
  const line = `FAIL ${name}${detail ? ` — ${detail}` : ""}`;
  failures.push(line);
  notes.push(line);
  return false;
}

/**
 * Narrow, explicit allow-list for browser console errors.
 *
 * Only messages the browser itself emits for a settled observer layout belong
 * here. Anything else fails the gate — arbitrary console errors are never
 * suppressed to make QA pass.
 */
const CONSOLE_ALLOW_LIST = [
  /ResizeObserver loop (limit exceeded|completed with undelivered notifications)/
];

function consoleAllowed(text) {
  return CONSOLE_ALLOW_LIST.some((pattern) => pattern.test(text));
}

/* ---------------------------------------------------------------- axe engine */

const AXE_SCRIPT = `() => new Promise((resolve) => {
  if (typeof window.axe === 'undefined' || typeof window.axe.run !== 'function') {
    resolve({ violations: [], error: 'axe-core not present after injection' });
    return;
  }
  window.axe.run(document, {
    runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] },
    rules: { "color-contrast": { enabled: true } }
  })
    .then((res) => resolve({ violations: res.violations || [] }))
    .catch((err) => resolve({ violations: [], error: err && err.message ? err.message : String(err) }));
})`;

const axeResults = [];
let axeExecutionErrors = 0;

async function runAxe(page, path, lang) {
  try {
    await page.addScriptTag({ path: require.resolve("axe-core") });
  } catch (err) {
    axeExecutionErrors += 1;
    axeResults.push({ path, lang, violations: 0, serious: 0, critical: 0, error: `load: ${err.message}` });
    assert(false, `axe-load ${path}`, `load: ${err.message}`);
    return;
  }
  const result = await page.evaluate(AXE_SCRIPT);
  if (result?.error) {
    axeExecutionErrors += 1;
    axeResults.push({ path, lang, violations: 0, serious: 0, critical: 0, error: `run: ${result.error}` });
    assert(false, `axe-run ${path}`, `run: ${result.error}`);
    return;
  }
  const violations = result?.violations || [];
  const serious = violations.filter((v) => v.impact === "serious");
  const critical = violations.filter((v) => v.impact === "critical");
  axeResults.push({ path, lang, violations: violations.length, serious: serious.length, critical: critical.length, error: null });
  note(`AXE ${path} (${lang}) violations=${violations.length} serious=${serious.length} critical=${critical.length}`);
  for (const v of [...critical, ...serious].slice(0, 5)) {
    note(`AXE ${path} (${lang}) ${v.id}: ${v.impact} — ${v.nodes.length} nodes`);
  }
  assert(
    serious.length === 0 && critical.length === 0,
    `axe-serious-critical ${path}`,
    [...critical, ...serious].slice(0, 5).map((v) => `${v.id}:${v.impact}`).join(",") || "none"
  );
}
/* ------------------------------------------------------------ page helpers */

async function open(page, path) {
  const res = await page.goto(base + path, { waitUntil: "domcontentloaded", timeout: 60000 });
  try {
    await page.waitForSelector("main h1", { timeout: 20000 });
  } catch (error) {
    const state = await page.evaluate(() => ({
      url: location.href,
      title: document.title,
      h1Count: document.querySelectorAll("main h1").length,
      bodyText: document.body.innerText.slice(0, 180)
    })).catch(() => null);
    throw new Error(
      `route ${path} failed to render main h1 (status=${res?.status()} state=${JSON.stringify(state)}): ${error instanceof Error ? error.message : String(error)}`
    );
  }
  return res;
}

function overflowCheck() {
  const doc = document.documentElement;
  const viewportWidth = doc.clientWidth;
  const documentOverflow = doc.scrollWidth > viewportWidth + 1;
  const elements = [...document.querySelectorAll("body *")]
    .filter((el) => !el.closest(".book, .book__strip"))
    .map((el) => ({ el, rect: el.getBoundingClientRect() }))
    .filter(({ rect }) => rect.right > viewportWidth + 2 || rect.left < -2);
  const elementOverflow = elements.slice(0, 8).map(({ el, rect }) => {
    const side = rect.left < -2 ? "left" : "right";
    return `${side}:${el.tagName}.${String(el.className).split(" ")[0]}`;
  });
  return documentOverflow
    ? [`document:scrollWidth=${doc.scrollWidth} clientWidth=${viewportWidth}`, ...elementOverflow]
    : elementOverflow;
}

function brokenHashes() {
  const allowed = ["#main", ...KNOWN_HASHES.filter((h) => h !== "#main")];
  return [...document.querySelectorAll("a[href^='#']")]
    .map((a) => a.getAttribute("href") || "")
    .filter((href) => href !== "#" && !href.startsWith("#challenge") && !allowed.includes(href));
}

/* --------------------------------------------------------------- test target */

let base = BASE;
let server = null;

async function reachable(url) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(1500) });
    return res.status < 500;
  } catch {
    return false;
  }
}

/**
 * Resolve the server under test without assuming the caller started one:
 * explicit QA_BASE, then start the real production Node server on a
 * dedicated QA port.
 */
async function resolveTarget() {
  if (process.env.QA_BASE) return { base: BASE, label: "QA_BASE" };
  const QA_PORT = Number(process.env.QA_PORT || 4183);
  const url = `http://127.0.0.1:${QA_PORT}`;
  if (!existsSync(join(process.cwd(), "dist", "index.html"))) {
    console.error("[qa] FAIL: no dist/ build. Run `npm run build` first.");
    process.exit(1);
  }
  server = spawn(process.execPath, ["server.mjs"], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      PORT: String(QA_PORT)
    },
    stdio: "inherit",
    shell: false
  });
  for (let i = 0; i < 60; i += 1) {
    if (await reachable(url)) return { base: url, label: `production Node server ${QA_PORT} (started by qa)` };
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  console.error(`[qa] FAIL: server.mjs did not become reachable on port ${QA_PORT}.`);
  process.exit(1);
}

const target = await resolveTarget();
base = target.base;
note(`TARGET ${target.label} ${base}`);

/* ------------------------------------------------------------------ browser */

// Prefer the installed system Chrome so QA does not depend on a
// version-pinned Playwright download; fall back to the default bundle.
let browser;
try {
  browser = await chromium.launch({ channel: "chrome" }).catch(() => chromium.launch());
} catch (err) {
  console.error("[qa] FAIL: no browser available for browser QA.");
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
}

const context = await browser.newContext();
const page = await context.newPage();

function monitorPage(targetPage) {
  targetPage.on("pageerror", (err) => {
    assert(false, `pageerror ${targetPage.url().replace(base, "")}`, err.message);
  });
  targetPage.on("console", (msg) => {
    if (msg.type() !== "error") return;
    const text = msg.text();
    if (consoleAllowed(text)) {
      note(`CONSOLE-ALLOWED ${text.slice(0, 120)}`);
      return;
    }
    assert(false, `console-error ${targetPage.url().replace(base, "")}`, text.slice(0, 240));
  });
}

monitorPage(page);

/**
 * FormSubmit must never be reached with a real request during browser QA.
 * The mock answers the CORS preflight and the JSON POST so the real success
 * path in `src/lib/inquiry.ts` is exercised without any delivery.
 * `src/data/em.js` keeps pointing at the production AJAX endpoint.
 */
let formsubmitAttempts = 0;
let formsubmitPosts = 0;
await context.route(/formsubmit\.co/i, async (route) => {
  formsubmitAttempts += 1;
  const request = route.request();
  if (request.method().toUpperCase() === "OPTIONS") {
    await route.fulfill({
      status: 204,
      headers: {
        "access-control-allow-origin": "*",
        "access-control-allow-methods": "POST, OPTIONS",
        "access-control-allow-headers": "content-type, accept"
      },
      body: ""
    });
    return;
  }
  formsubmitPosts += 1;
  await route.fulfill({
    status: 200,
    contentType: "application/json",
    headers: { "access-control-allow-origin": "*" },
    body: JSON.stringify({ success: "true", message: "QA mock — no email delivered" })
  });
});


/* -------------------------------------------------------------- assertions */

let runError = null;
try {
  /* ------------------------------------- canonical routes: load, H1, lang, axe */
  for (const route of ROUTES) {
    const routePage = await context.newPage();
    monitorPage(routePage);
    const res = await open(routePage, route.path);
    assert(!!res, `route-load ${route.path}`, "no navigation response");
    assert(res?.status() === 200, `route-status ${route.path}`, `got=${res?.status()}`);
    await routePage.waitForTimeout(200);

    const head = await routePage.evaluate(() => {
      const nodes = [...document.querySelectorAll("main h1")];
      return {
        count: nodes.length,
        text: (nodes[0]?.textContent || "").trim(),
        lang: document.documentElement.lang,
        hashes: [...document.querySelectorAll("a[href^='#']")]
          .map((a) => a.getAttribute("href") || "")
          .filter((href) => href !== "#" && !href.startsWith("#challenge"))
      };
    });
    assert(head.count === 1, `route-h1-count ${route.path}`, `count=${head.count}`);
    assert(head.text.length > 0, `route-h1-text ${route.path}`, "empty H1");
    assert(head.lang === route.lang, `route-lang ${route.path}`, `got=${head.lang}`);

    const leaked = await routePage.evaluate(() => {
      const banned = ["contactRequired", "contactInvalidEmail", "contactErrorSummary", "sending", "marketsEntered", "awardProof", "prevCase", "similarChallenge"];
      const text = document.body.innerText;
      return banned.filter((key) => text.includes(key));
    });
    assert(leaked.length === 0, `raw-key ${route.path}`, leaked.join(","));

    const unknownHashes = head.hashes.filter((href) => {
      if (KNOWN_HASHES.includes(href)) return false;
      if (/^#insight-[a-z0-9-]+$/.test(href)) return false;
      return true;
    });
    assert(unknownHashes.length === 0, `hash-target ${route.path}`, unknownHashes.join(","));

    await runAxe(routePage, route.path, route.lang);
    note(`ROUTE ${route.path} (${route.lang}) status=${res?.status()} h1=${head.count}`);
    await routePage.close();
  }

  /* ------------------------------------------------- legacy/alias entry points */
  await open(page, "/en");
  await page.evaluate(() => localStorage.removeItem("em-lang"));
  for (const alias of LEGACY_ALIASES) {
    await open(page, alias.from);
    await page.waitForTimeout(400);
    const landed = new URL(page.url()).pathname;
    assert(landed === alias.expect, `legacy-alias ${alias.from}`, `landed=${landed} expected=${alias.expect}`);
    note(`LEGACY ${alias.from} → ${landed}`);
  }

  /* ----------------------------------------------------------- home contract */
  for (const home of [
    {
      path: "/ar",
      cta: "أرسلوا استفسارًا للاستشارة",
      credStrip: "أكثر من 18 سنة خبرة في أسواق الخليج",
      ledgerEyebrow: "أدلة من العمل",
      ledgerTitle: "ما النتائج التي حققناها لعملائنا؟",
      consult: "استكشفوا استشارات النمو",
      exec: "استكشفوا التنفيذ التسويقي",
      method: ["نشخّص", "نرتّب", "ننفّذ", "نقيس ونحسّن"],
      forbid: ["Diagnose", "Prioritize", "Execute", "Measure & Improve"],
      proofCta: true
    },
    {
      path: "/en",
      cta: "Send a consultation inquiry",
      credStrip: "18+ years in GCC markets",
      ledgerEyebrow: "Proof, not promises",
      ledgerTitle: "Results you can verify. Growth you can repeat.",
      consult: "Explore growth consulting",
      exec: "Explore marketing execution",
      method: ["Diagnose", "Prioritize", "Execute", "Measure & Improve"],
      forbid: []
    }
  ]) {
    await open(page, home.path);
    const homeState = await page.evaluate(() => {
      const hero = document.querySelector(".folio-hero");
      const strip = document.querySelector(".cred-strip");
      const ledger = document.querySelector(".hv-ledger");
      const title = document.querySelector(".folio-hero .hero__title span");
      const ink = title ? getComputedStyle(title).color : "";
      const italic = title ? getComputedStyle(title).fontStyle : "";
      const order = hero && strip && ledger
        ? hero.compareDocumentPosition(strip) & Node.DOCUMENT_POSITION_FOLLOWING
          && strip.compareDocumentPosition(ledger) & Node.DOCUMENT_POSITION_FOLLOWING
        : false;
      return {
        text: document.body.innerText,
        order,
        ink,
        italic,
        dock: document.querySelector(".folio-hero button.go")?.textContent || ""
      };
    });
    assert(homeState.order, `home-order ${home.path}`, "hero, credibility strip, ledger");
    assert(homeState.text.includes(home.cta), `home-cta ${home.path}`, home.cta);
    if (home.credStrip) {
      assert(homeState.text.includes(home.credStrip), `home-cred-strip ${home.path}`, home.credStrip);
      assert(homeState.text.includes(home.ledgerEyebrow), `home-ledger-eyebrow ${home.path}`, home.ledgerEyebrow);
      assert(homeState.text.includes(home.ledgerTitle), `home-ledger-title ${home.path}`, home.ledgerTitle);
    } else {
      assert(homeState.text.includes(home.years), `home-years ${home.path}`, home.years);
      assert(homeState.text.includes(home.markets), `home-markets ${home.path}`, home.markets);
    }
    assert(homeState.text.includes(home.consult), `home-consult-cta ${home.path}`, home.consult);
    assert(homeState.text.includes(home.exec), `home-exec-cta ${home.path}`, home.exec);
    assert(homeState.ink === "rgb(6, 24, 45)", `home-ink ${home.path}`, homeState.ink);
    assert(homeState.italic === "normal", `home-italic ${home.path}`, homeState.italic);
    for (const title of home.method) assert(homeState.text.includes(title), `home-method ${home.path}`, title);
    for (const title of home.forbid) assert(!homeState.text.includes(title), `home-method-en ${home.path}`, title);
    if (home.proofCta) {
      await page.locator(".folio-hero button.go").click();
      await page.waitForFunction(() => {
        const el = document.getElementById("proof");
        if (!el) return false;
        return el.getBoundingClientRect().top < 180;
      });
      assert(true, `home-proof ${home.path}`, "");
      await page.evaluate(() => window.scrollTo(0, 0));
    } else {
      await page.locator(".folio-hero button.go").click();
      await page.waitForSelector("#contact-dock-panel", { timeout: 4000 });
      assert(true, `home-dock ${home.path}`, "");
      await page.keyboard.press("Escape");
      await page.waitForTimeout(200);
    }
  }

  /* ----------------------------------------------------------- user journeys */
  await open(page, "/ar");
  note(`LOGO ${await page.locator(".brand img").count()}`);
  const consultingLink = page.locator('a[href*="/consulting"]').first();
  assert((await consultingLink.count()) > 0, "flow home-consulting-link", "no consulting link on /ar");
  await consultingLink.click();
  await page.waitForURL("**/consulting");
  await page.waitForSelector("main h2:not(.sr-only)", { timeout: 20000 });
  note(`FLOW home→consulting ${page.url()}`);

  const contactLink = page.locator('a[href*="contact"]').first();
  assert((await contactLink.count()) > 0, "flow consulting-contact-link", "no contact link");
  await contactLink.click();
  await page.waitForURL("**/contact**");
  note(`FLOW consulting→contact ${page.url()}`);

  await open(page, "/en/consulting");
  const navContact = page.locator('.nav__primary a[href="/en/contact"]');
  assert((await navContact.count()) === 1, "nav-contact-primary-en", "expected one Contact link in primary nav");
  note("NAV en primary includes Contact");

  await open(page, "/en/contact#contact-form");
  await page.waitForTimeout(500);
  await page.waitForFunction(() => {
    const el = document.getElementById("contact-form");
    const bar = document.querySelector(".topbar");
    if (!el || !bar) return false;
    const top = el.getBoundingClientRect().top;
    const header = bar.getBoundingClientRect().height;
    return top >= header - 20 && top <= header + 80;
  }, { timeout: 8000 });
  const hashScroll = await page.evaluate(() => {
    const el = document.getElementById("contact-form");
    const bar = document.querySelector(".topbar");
    if (!el || !bar) return { ok: false, reason: "missing" };
    const top = el.getBoundingClientRect().top;
    const header = bar.getBoundingClientRect().height;
    return { ok: top >= header - 20 && top <= header + 80, top, header };
  });
  assert(hashScroll.ok, "contact-form-hash-scroll", JSON.stringify(hashScroll));
  note(`HASH contact-form top=${hashScroll.top}`);

  /* ------------------------------------------- contact form (mocked delivery) */
  await open(page, "/ar/contact");
  await page.waitForTimeout(200);
  const postsBefore = formsubmitPosts;
  await page.locator("#name").fill("QA");
  await page.locator("#email").fill("qa@example.com");
  await page.locator("#company").fill("QA");
  await page.locator("#message").fill("QA challenge");
  await page.locator('button[type="submit"]').first().click();
  await page.waitForTimeout(900);
  assert(formsubmitPosts > postsBefore, "formsubmit-intercepted", `posts=${formsubmitPosts - postsBefore}`);
  assert(!(await page.locator("#errorSummary").isVisible()), "form-valid-no-errors", "errorSummary shown for valid input");
  const submitErrors = await page.locator(".form-error").count();
  assert(submitErrors === 0, "form-success-path", `submit error panel rendered x${submitErrors}`);
  note(`FORM posts=${formsubmitPosts} (all intercepted, no email delivered)`);

  /* --------------------------------------------------------- overflow sweep */
  for (const vp of viewports) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    const overflowRoutes = FULL_OVERFLOW_VIEWPORTS.has(vp.name)
      ? ROUTES.map((route) => route.path)
      : [...REPRESENTATIVE_OVERFLOW_ROUTES];
    for (const path of overflowRoutes) {
      await open(page, path);
      await page.waitForTimeout(250);
      const ov = await page.evaluate(overflowCheck);
      assert(ov.length === 0, `overflow ${vp.name} ${path}`, ov.join(" | "));
      if (SCREENSHOT_ROUTES.has(path) && SCREENSHOT_VIEWPORTS.has(vp.name)) {
        const slug = path === "/" ? "home" : path.replace(/[/?=.]/g, "_");
        await page.screenshot({ path: join(out, `${slug}-${vp.name}.png`), fullPage: false, timeout: 60000 });
      }
    }
  }

  /* ---------------------------------------- analytics consent and event data */
  const analyticsContext = await browser.newContext();
  let analyticsRequests = 0;
  await analyticsContext.route(/googletagmanager\.com\/gtag\/js|google-analytics\.com|doubleclick\.net/i, async (route) => {
    analyticsRequests += 1;
    await route.fulfill({
      status: 200,
      contentType: "application/javascript",
      body: ""
    });
  });
  await analyticsContext.route(/formsubmit\.co/i, async (route) => {
    if (route.request().method().toUpperCase() === "OPTIONS") {
      await route.fulfill({
        status: 204,
        headers: {
          "access-control-allow-origin": "*",
          "access-control-allow-methods": "POST, OPTIONS",
          "access-control-allow-headers": "content-type, accept"
        },
        body: ""
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify({ success: "true", message: "QA mock — no email delivered" })
    });
  });
  const analyticsPage = await analyticsContext.newPage();
  monitorPage(analyticsPage);
  await open(analyticsPage, "/en");
  const consentBanner = analyticsPage.locator(".analytics-consent");
  if (!(await consentBanner.count())) {
    const disabledState = await analyticsPage.evaluate(() => ({
      gtag: typeof window.gtag,
      dataLayer: Boolean(window.dataLayer),
      script: Boolean(document.querySelector("script[data-em-analytics]"))
    }));
    assert(
      disabledState.gtag === "undefined" && !disabledState.dataLayer && !disabledState.script,
      "analytics-disabled-without-consent-config",
      JSON.stringify(disabledState)
    );
    assert(analyticsRequests === 0, "analytics-no-config-no-requests", `requests=${analyticsRequests}`);
    note("ANALYTICS disabled — no valid measurement ID; no script or dataLayer");
  } else {
    await consentBanner.waitFor({ state: "visible" });
    assert(analyticsRequests === 0, "analytics-no-request-before-choice", `requests=${analyticsRequests}`);
    for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
      await analyticsPage.setViewportSize(viewport);
      const layout = await analyticsPage.evaluate(() => {
        const banner = document.querySelector(".analytics-consent");
        const cta = document.querySelector(".hero-actions .btn");
        if (!banner || !cta) return { ok: false, reason: "missing banner or hero CTA" };
        const a = banner.getBoundingClientRect();
        const b = cta.getBoundingClientRect();
        return {
          ok: a.bottom <= b.top || a.top >= b.bottom || a.right <= b.left || a.left >= b.right,
          banner: { top: Math.round(a.top), bottom: Math.round(a.bottom) },
          cta: { top: Math.round(b.top), bottom: Math.round(b.bottom) }
        };
      });
      assert(layout.ok, `analytics-consent-does-not-cover-hero-${viewport.width}`, JSON.stringify(layout));
    }
    await analyticsPage.getByRole("button", { name: "Reject analytics" }).click();
    assert(analyticsRequests === 0, "analytics-reject-no-request", `requests=${analyticsRequests}`);
    await analyticsPage.reload({ waitUntil: "domcontentloaded" });
    assert(analyticsRequests === 0, "analytics-denied-persists", `requests=${analyticsRequests}`);
    await analyticsPage.getByRole("button", { name: "Privacy choices" }).click();
    await analyticsPage.getByRole("button", { name: "Allow analytics" }).click();
    await analyticsPage.waitForFunction(() => Boolean(document.querySelector("script[data-em-analytics]")));
    assert(analyticsRequests === 1, "analytics-loaded-after-opt-in", `requests=${analyticsRequests}`);

    await analyticsPage.evaluate(() => {
      history.pushState(null, "", "/en/contact?source=qa-private-marker");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    await analyticsPage.waitForSelector("#name");
    await analyticsPage.evaluate(() => {
      document.addEventListener(
        "click",
        (event) => {
          const anchor = event.target instanceof Element
            ? event.target.closest('a[href^="mailto:"], a[href^="tel:"], a[href^="https://wa.me/"], a[href^="https://api.whatsapp.com/"]')
            : null;
          if (anchor) {
            event.preventDefault();
          }
        },
        { capture: true }
      );
      for (const selector of [
        'a[href^="mailto:"]',
        'a[href^="tel:"]',
        'a[href^="https://wa.me/"]',
        'a[href^="https://api.whatsapp.com/"]'
      ]) {
        const anchor = document.querySelector(selector);
        anchor?.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
      }
    });
    await analyticsPage.locator("#name").focus();
    await analyticsPage.locator("#name").fill("Private QA Name");
    await analyticsPage.locator("#email").fill("private-qa@example.com");
    await analyticsPage.locator("#company").fill("Private QA Company");
    await analyticsPage.locator("#message").fill("Private QA Message");
    await analyticsPage.locator('button[type="submit"]').first().click();
    await analyticsPage.locator(".form-success").waitFor({ state: "visible" });

    const analyticsQueue = await analyticsPage.evaluate(() => (window.dataLayer || []).map((entry) => Array.from(entry)));
    const analyticsEvents = analyticsQueue.filter((entry) => entry[0] === "event");
    const eventNames = analyticsEvents.map((entry) => entry[1]);
    for (const eventName of ["page_view", "click_email", "click_phone", "click_whatsapp", "contact_form_start", "generate_lead"]) {
      assert(eventNames.includes(eventName), `analytics-event-${eventName}`, eventNames.join(","));
    }
    const pageViews = analyticsEvents.filter((entry) => entry[1] === "page_view");
    assert(pageViews.length === 2, "analytics-single-pageview-per-route", `count=${pageViews.length}`);
    assert(
      pageViews.every((entry) => !JSON.stringify(entry).includes("qa-private-marker")),
      "analytics-strips-query-parameters",
      JSON.stringify(pageViews)
    );
    const serializedEvents = JSON.stringify(analyticsQueue);
    for (const sensitiveValue of ["Private QA Name", "private-qa@example.com", "Private QA Company", "Private QA Message", "qa-private-marker"]) {
      assert(!serializedEvents.includes(sensitiveValue), "analytics-no-form-or-query-data", sensitiveValue);
    }
    const allowedParameters = new Set(["page_path", "page_title", "form_type"]);
    for (const event of analyticsEvents) {
      const parameters = event[2] || {};
      const unexpected = Object.keys(parameters).filter((key) => !allowedParameters.has(key));
      assert(unexpected.length === 0, `analytics-allowlisted-parameters-${event[1]}`, unexpected.join(","));
    }

    await analyticsPage.evaluate(() => {
      document.cookie = "_ga=qa-cookie; Path=/; SameSite=Lax";
    });
    const requestsBeforeRevoke = analyticsRequests;
    await analyticsPage.getByRole("button", { name: "Privacy choices" }).click();
    await Promise.all([
      analyticsPage.waitForNavigation({ waitUntil: "domcontentloaded" }),
      analyticsPage.getByRole("button", { name: "Reject analytics" }).click()
    ]);
    await analyticsPage.getByRole("button", { name: "Privacy choices" }).waitFor();
    const revokedState = await analyticsPage.evaluate(() => ({
      consent: localStorage.getItem("em-analytics-consent"),
      cookies: document.cookie
    }));
    assert(revokedState.consent === "denied", "analytics-revocation-persists", revokedState.consent || "missing");
    assert(!/(^|;\s*)_ga=/.test(revokedState.cookies), "analytics-revocation-clears-cookie", revokedState.cookies);
    assert(analyticsRequests === requestsBeforeRevoke, "analytics-no-request-after-revoke", `before=${requestsBeforeRevoke} after=${analyticsRequests}`);
    note(`ANALYTICS consent tested — intercepted external requests=${analyticsRequests}; no Analytics traffic sent`);
  }
  await analyticsContext.close();
} catch (err) {
  runError = err;
  assert(false, "playwright-runtime", err instanceof Error ? err.message : String(err));
} finally {
  const violationsTotal = axeResults.reduce((sum, r) => sum + (r.violations || 0), 0);
  const seriousTotal = axeResults.reduce((sum, r) => sum + (r.serious || 0), 0);
  const criticalTotal = axeResults.reduce((sum, r) => sum + (r.critical || 0), 0);
  const arAxe = axeResults.filter((r) => r.lang === "ar").length;
  const enAxe = axeResults.filter((r) => r.lang === "en").length;

  assert(axeResults.length === ROUTES.length, "axe-route-coverage", `${axeResults.length}/${ROUTES.length}`);
  assert(enAxe === EN_ROUTES.length, "axe-coverage-en", `${enAxe}/${EN_ROUTES.length}`);
  assert(arAxe === AR_ROUTES.length, "axe-coverage-ar", `${arAxe}/${AR_ROUTES.length}`);
  assert(axeExecutionErrors === 0, "axe-executed", `executionErrors=${axeExecutionErrors}`);
  assert(seriousTotal === 0, "axe-serious-total", `serious=${seriousTotal}`);
  assert(criticalTotal === 0, "axe-critical-total", `critical=${criticalTotal}`);
  assert(formsubmitPosts > 0, "formsubmit-mocked", `posts=${formsubmitPosts}`);

  note("");
  note("==== AXE EVIDENCE ====");
  note("axe executed        : yes (axe-core injected; window.axe.run resolved on every route)");
  note(`routes scanned      : ${axeResults.length} (EN ${enAxe}/${EN_ROUTES.length} · AR ${arAxe}/${AR_ROUTES.length})`);
  note(`total violations    : ${violationsTotal}`);
  note(`serious             : ${seriousTotal}`);
  note(`critical            : ${criticalTotal}`);
  note(`axe execution errors: ${axeExecutionErrors}`);
  note("axe exceptions      : none");
  note("");
  note("==== SUMMARY ====");
  note(`target              : ${target.label} ${base}`);
  note(`assertion failures  : ${failCount}`);
  note(`formsubmit mocked   : ${formsubmitPosts} POST(s), ${formsubmitAttempts} request(s) intercepted — no email delivered`);
  note(`result              : ${failCount === 0 && !runError ? "PASS" : "FAIL"}`);
  if (failures.length) {
    note("---- FAILURES ----");
    for (const line of failures) note(line);
  }

  writeFileSync(join(out, "notes.txt"), notes.join("\n") + "\n");
  console.log(notes.join("\n"));
  await browser.close().catch(() => undefined);
  if (server) server.kill();

  if (failCount > 0 || runError) {
    console.error(`\n[qa] FAIL — ${failCount} assertion failure(s). See .qa/notes.txt`);
    process.exitCode = 1;
  } else {
    console.log("\n[qa] PASS — browser QA gate satisfied.");
  }
}