/**
 * Node ESM resolve hook: maps the Vite "@/" alias onto ./src so build-time
 * scripts can import the real application modules (src/lib/seo.ts, etc.)
 * instead of re-implementing their logic.
 */
import { existsSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const SRC_ROOT = fileURLToPath(new URL("../../src/", import.meta.url));

const EXTENSIONS = [".ts", ".tsx", ".js", ".mjs"];
const INDEXES = EXTENSIONS.map((ext) => `index${ext}`);

function asFile(candidate) {
  try {
    return existsSync(candidate) && statSync(candidate).isFile() ? candidate : null;
  } catch {
    return null;
  }
}

export async function resolve(specifier, context, nextResolve) {
  const buildDataDir = process.env.EM_BUILD_DATA_DIR;
  const casesArePublic = process.env.EM_BUILD_CASES_PUBLIC === "1";
  if (buildDataDir && specifier === "@/data/em.js") {
    return { url: pathToFileURL(join(buildDataDir, "em.js")).href, shortCircuit: true };
  }
  if (buildDataDir && specifier === "@/data/geo-pages.js") {
    return { url: pathToFileURL(join(buildDataDir, "geo-pages.js")).href, shortCircuit: true };
  }
  if (buildDataDir && !casesArePublic && specifier === "@/pages/CasesPage") {
    return { url: pathToFileURL(join(SRC_ROOT, "pages", "RestrictedCasesPage.tsx")).href, shortCircuit: true };
  }
  const restrictedDataModules = buildDataDir && !casesArePublic
    ? {
        "@/data/insights-en.js": "insights-en.js",
        "@/data/insights-ar.js": "insights-ar.js",
        "@/data/cases-en-study.js": "cases-en-study.js",
        "@/data/cases-ar-study.js": "cases-ar-study.js",
        "@/data/cases-en-image-data.js": "cases-en-image-data.js"
      }
    : null;
  if (buildDataDir && restrictedDataModules?.[specifier]) {
    return {
      url: pathToFileURL(join(buildDataDir, restrictedDataModules[specifier])).href,
      shortCircuit: true
    };
  }

  if (specifier.startsWith("@/")) {
    const base = join(SRC_ROOT, specifier.slice(2));
    const candidates = [base, ...EXTENSIONS.map((ext) => base + ext), ...INDEXES.map((name) => join(base, name))];

    for (const candidate of candidates) {
      const hit = asFile(candidate);
      if (hit) return { url: pathToFileURL(hit).href, shortCircuit: true };
    }

    throw new Error(`[em-alias] Cannot resolve "${specifier}" from ${SRC_ROOT}`);
  }

  const resolved = await nextResolve(specifier, context);
  if (buildDataDir && resolved.url.startsWith("file:")) {
    const resolvedPath = fileURLToPath(resolved.url);
    if (resolvedPath === join(SRC_ROOT, "data", "em.js")) {
      return { url: pathToFileURL(join(buildDataDir, "em.js")).href, shortCircuit: true };
    }
    if (resolvedPath === join(SRC_ROOT, "data", "geo-pages.js")) {
      return { url: pathToFileURL(join(buildDataDir, "geo-pages.js")).href, shortCircuit: true };
    }
    if (restrictedDataModules) {
      for (const [alias, file] of Object.entries(restrictedDataModules)) {
        const relativePath = alias.slice(2).replace(/\//g, "\\");
        if (resolvedPath === join(SRC_ROOT, relativePath)) {
          return { url: pathToFileURL(join(buildDataDir, file)).href, shortCircuit: true };
        }
      }
    }
  }
  return resolved;
}
