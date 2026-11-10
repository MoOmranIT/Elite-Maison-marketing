/**
 * Contact page review captures — output under .qa/contact/ (gitignored).
 * Usage: node scripts/qa-contact-screenshots.mjs
 * Requires preview on QA_BASE (default http://127.0.0.1:4188).
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";

const base = (process.env.QA_BASE || "http://127.0.0.1:4188").replace(/\/$/, "");
const out = join(process.cwd(), ".qa", "contact");
mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage();

async function shot(name, path, opts = {}) {
  await page.goto(base + path, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForSelector("main h1", { timeout: 20000 });
  if (opts.wait) await page.waitForTimeout(opts.wait);
  if (opts.scroll) await page.locator(opts.scroll).scrollIntoViewIfNeeded();
  await page.screenshot({ path: join(out, name), fullPage: opts.fullPage !== false });
}

await page.setViewportSize({ width: 1440, height: 900 });
await shot("en-contact-full-1440.png", "/en/contact", { wait: 400 });
await page.setViewportSize({ width: 390, height: 844 });
await shot("en-contact-full-390.png", "/en/contact", { wait: 400 });

await page.setViewportSize({ width: 1440, height: 900 });
await page.goto(base + "/en/contact", { waitUntil: "domcontentloaded" });
await page.waitForSelector(".hero__title");
await page.locator(".hero").screenshot({ path: join(out, "en-contact-hero-1440.png") });

await page.locator(".contact-en__direct").scrollIntoViewIfNeeded();
await page.waitForTimeout(200);
await page.locator(".contact-en__process").scrollIntoViewIfNeeded();
await page.waitForTimeout(200);
await page.screenshot({
  path: join(out, "en-contact-direct-process-1440.png"),
  clip: { x: 0, y: 180, width: 1440, height: 720 }
});

await page.locator("#contact-form").scrollIntoViewIfNeeded();
await page.waitForTimeout(300);
await page.setViewportSize({ width: 1440, height: 900 });
await page.locator(".contact-en__form").screenshot({ path: join(out, "en-contact-form-1440.png") });

await page.setViewportSize({ width: 390, height: 844 });
await page.locator("#contact-form").scrollIntoViewIfNeeded();
await page.waitForTimeout(300);
await page.locator(".contact-en__form").screenshot({ path: join(out, "en-contact-form-390.png") });

await page.setViewportSize({ width: 1440, height: 900 });
await page.locator(".contact-en__faq").scrollIntoViewIfNeeded();
await page.waitForTimeout(200);
await page.screenshot({
  path: join(out, "en-contact-faq-cta-1440.png"),
  clip: { x: 0, y: 320, width: 1440, height: 580 }
});

await page.goto(base + "/en/consulting", { waitUntil: "domcontentloaded" });
await page.waitForSelector(".nav__primary");
await page.locator(".topbar").screenshot({ path: join(out, "en-nav-1440.png") });

await page.setViewportSize({ width: 390, height: 844 });
await page.goto(base + "/en/contact", { waitUntil: "domcontentloaded" });
await page.locator(".nav__menu").click();
await page.waitForSelector(".drawer[open], dialog.drawer");
await page.waitForTimeout(300);
await page.screenshot({ path: join(out, "en-nav-drawer-390.png"), fullPage: false });

await page.setViewportSize({ width: 1440, height: 900 });
await page.goto(base + "/en/contact", { waitUntil: "domcontentloaded" });
await page.waitForSelector("#name");
await page.locator("#name").fill("");
await page.locator('button[type="submit"]').click();
await page.waitForTimeout(200);
await page.locator(".error-summary").screenshot({ path: join(out, "en-contact-form-validation-1440.png") });

await page.route("**/formsubmit.co/**", async (route) => {
  await route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({ success: true })
  });
});
await page.locator("#name").fill("Review");
await page.locator("#email").fill("review@example.com");
await page.locator("#message").fill("QA success state");
await page.locator('button[type="submit"]').click();
await page.waitForTimeout(800);
await page.locator(".form-success").screenshot({ path: join(out, "en-contact-form-success-1440.png") });

await page.unroute("**/formsubmit.co/**");
await page.route("**/formsubmit.co/**", async (route) => {
  await route.fulfill({ status: 500, body: "error" });
});
await page.reload({ waitUntil: "domcontentloaded" });
await page.waitForSelector("#name");
await page.locator("#name").fill("Review");
await page.locator("#email").fill("review@example.com");
await page.locator("#message").fill("QA error state");
await page.locator('button[type="submit"]').click();
await page.waitForTimeout(800);
await page.locator(".form-error").screenshot({ path: join(out, "en-contact-form-error-1440.png") });

await browser.close();
console.log(`Contact review screenshots written to ${out}`);
