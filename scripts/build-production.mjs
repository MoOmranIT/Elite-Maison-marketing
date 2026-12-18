/**
 * Browserless production build orchestrator.
 *
 * Pipeline:
 *   1. Vite client build (assets, CSS, JS bundles)
 *   2. Vite SSR bundle (entry-server.tsx → .ssr/)
 *   3. Head prerender (scripts/prerender.mjs — title/meta/JSON-LD)
 *   4. React static body render (scripts/prerender-static.mjs — no browser)
 *   5. Static verification (scripts/verify-static.mjs)
 *   6. Cleanup .ssr/ temp directory
 *
 * No Chromium, no Playwright, no browser binaries are invoked.
 */

import { spawn } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { EM } from "../src/data/em.js";
import { GEO_PAGES } from "../src/data/geo-pages.js";
import {
  cleanupRestrictedPublicationBuild,
  createRestrictedPublicationBuild
} from "./lib/publication-build-data.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SSR_DIR = join(ROOT, ".ssr");
const PUBLIC_DIR = join(ROOT, "public");

function configuredFlag(name, fallback) {
  const value = process.env[name];
  if (value === undefined) return fallback;
  if (value === "1" || value.toLowerCase() === "true") return true;
  if (value === "0" || value.toLowerCase() === "false") return false;
  throw new Error(`${name} must be 1/0 or true/false`);
}

function run(label, command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: ROOT,
      stdio: "inherit"
    });
    child.on("close", (code) => {
      if (code === 0) {
        console.log(`[build] ${label}: OK`);
        resolve();
      } else {
        console.error(`[build] ${label}: FAIL (exit ${code})`);
        reject(new Error(`${label} failed`));
      }
    });
  });
}

async function main() {
  let restrictedBuild = false;
  try {
    const publicationApproved = configuredFlag(
      "EM_PUBLICATION_APPROVED",
      EM.CONFIG.publicationApproved !== false
    );
    const anonymizeCases = configuredFlag("EM_ANONYMIZE_CASES", EM.CONFIG.anonymizeCases === true);
    const casesArePublic = publicationApproved && !anonymizeCases;
    delete process.env.EM_BUILD_DATA_DIR;
    delete process.env.EM_BUILD_PUBLIC_DIR;
    process.env.EM_BUILD_CASES_PUBLIC = casesArePublic ? "1" : "0";

    if (!casesArePublic) {
      const buildData = createRestrictedPublicationBuild(
        EM,
        GEO_PAGES,
        PUBLIC_DIR,
        publicationApproved,
        anonymizeCases
      );
      process.env.EM_BUILD_DATA_DIR = buildData.dataDir;
      process.env.EM_BUILD_PUBLIC_DIR = buildData.publicDir;
      restrictedBuild = true;
      console.log(`[build] Restricted case data removed before bundling (${buildData.restrictedTerms.length} deny-list terms)`);
    }

    if (existsSync(SSR_DIR)) rmSync(SSR_DIR, { recursive: true });
    console.log("[build] Starting browserless production build...");

    const vite = join(ROOT, "node_modules", "vite", "bin", "vite.js");
    await run("client build", process.execPath, [vite, "build"]);
    await run("SSR bundle", process.execPath, [vite, "build", "--ssr", "src/entry-server.tsx", "--outDir", ".ssr"]);
    await run("head prerender", process.execPath, ["--env-file=.env.production", "scripts/prerender.mjs"]);
    await run("static body render", process.execPath, ["--env-file=.env.production", "scripts/prerender-static.mjs"]);
    await run("static verification", process.execPath, ["--env-file=.env.production", "scripts/verify-static.mjs"]);

    await import("./lib/register-alias.mjs");
    const { getRenderableRoutes } = await import("../src/lib/route-registry.js");
    const expectedPages = getRenderableRoutes().length * 2;
    console.log(`[build] Production build complete — ${expectedPages}/${expectedPages} renderable localized pages rendered (browserless)`);
  } finally {
    if (existsSync(SSR_DIR)) rmSync(SSR_DIR, { recursive: true, force: true });
    delete process.env.EM_BUILD_DATA_DIR;
    delete process.env.EM_BUILD_PUBLIC_DIR;
    delete process.env.EM_BUILD_CASES_PUBLIC;
    if (restrictedBuild) cleanupRestrictedPublicationBuild();
  }
}

main().catch((err) => {
  console.error("[build] FATAL:", err.message);
  process.exit(1);
});
