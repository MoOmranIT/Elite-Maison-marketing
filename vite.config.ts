import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath, URL } from "node:url";
import { existsSync, statSync, createReadStream } from "node:fs";
import { join, relative, resolve } from "node:path";

/**
 * `vite preview` ships an SPA fallback that answers every unknown path with
 * dist/index.html. That hides the per-route files written by
 * scripts/prerender.mjs, so `npm run preview` would not show the production
 * route behavior.
 *
 * This development-only middleware runs before Vite's internal middlewares and resolves
 * /ar/cases/patchouli -> dist/ar/cases/patchouli/index.html when that file
 * exists, falling back to Vite otherwise. The production Node server serves
 * the same finite route files directly.
 */
function prerenderedRouteFallback(outDir: string): Plugin {
  const root = resolve(outDir);
  return {
    name: "em-prerendered-route-fallback",
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        const rawUrl = (req.url || "/").split("?")[0].split("#")[0];
        let raw = rawUrl;
        try {
          raw = decodeURIComponent(rawUrl);
        } catch {
          return next();
        }
        if (raw.includes(".")) return next(); // real files are handled by Vite

        const target = resolve(join(root, raw, "index.html"));
        const relativeTarget = relative(root, target);
        const insideRoot = relativeTarget.length > 0
          && !relativeTarget.startsWith("..")
          && !relativeTarget.startsWith("/")
          && !relativeTarget.startsWith("\\");
        if (!insideRoot) return next();

        let isFile = false;
        try {
          isFile = existsSync(target) && statSync(target).isFile();
        } catch {
          isFile = false;
        }
        if (!isFile) return next();

        res.statusCode = 200;
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        createReadStream(target).pipe(res);
      });
    }
  };
}

const outDir = fileURLToPath(new URL("./dist", import.meta.url));
const rootDir = fileURLToPath(new URL(".", import.meta.url));
const srcDir = fileURLToPath(new URL("./src", import.meta.url));

function publicationContentAliases(): Plugin {
  const dataDir = process.env.EM_BUILD_DATA_DIR;
  const casesArePublic = process.env.EM_BUILD_CASES_PUBLIC === "1";
  const restrictedOverride =
    process.env.EM_PUBLICATION_APPROVED === "0" ||
    process.env.EM_ANONYMIZE_CASES === "1";
  if (restrictedOverride && !dataDir) {
    throw new Error("Restricted case builds must use scripts/build-production.mjs for pre-bundle filtering.");
  }
  if (!dataDir && casesArePublic) return { name: "em-publication-content-aliases" };

  const generatedEm = dataDir ? join(dataDir, "em.js") : "";
  const generatedGeoPages = dataDir ? join(dataDir, "geo-pages.js") : "";
  const restrictedCasesPage = join(rootDir, "src", "pages", "RestrictedCasesPage.tsx");
  const isRouteRegistry = (importer?: string) =>
    importer?.replace(/\\/g, "/").endsWith("/src/lib/route-registry.js") === true;
  const generatedData = (file: string) => (dataDir ? join(dataDir, file) : "");
  const restrictedDataAliases: Record<string, string> = dataDir && !casesArePublic
    ? {
        "@/data/insights-en.js": generatedData("insights-en.js"),
        "@/data/insights-ar.js": generatedData("insights-ar.js"),
        "@/data/cases-en-study.js": generatedData("cases-en-study.js"),
        "@/data/cases-ar-study.js": generatedData("cases-ar-study.js"),
        "@/data/cases-en-image-data.js": generatedData("cases-en-image-data.js")
      }
    : {};
  return {
    name: "em-publication-content-aliases",
    enforce: "pre",
    resolveId(source, importer) {
      if (dataDir && (source === "@/data/em.js" || (source === "../data/em.js" && isRouteRegistry(importer)))) {
        return generatedEm;
      }
      if (dataDir && (source === "@/data/geo-pages.js" || (source === "../data/geo-pages.js" && isRouteRegistry(importer)))) {
        return generatedGeoPages;
      }
      if (restrictedDataAliases[source]) return restrictedDataAliases[source];
      if (dataDir && !casesArePublic && source === "@/pages/CasesPage") return restrictedCasesPage;
      return null;
    }
  };
}

export default defineConfig({
  plugins: [publicationContentAliases(), react(), tailwindcss(), prerenderedRouteFallback(outDir)],
  appType: "spa",
  publicDir: process.env.EM_BUILD_PUBLIC_DIR || "public",
  resolve: {
    alias: [
      ...(process.env.EM_BUILD_DATA_DIR
        ? [
            { find: "@/data/em.js", replacement: join(process.env.EM_BUILD_DATA_DIR, "em.js") },
            { find: "@/data/geo-pages.js", replacement: join(process.env.EM_BUILD_DATA_DIR, "geo-pages.js") },
            { find: "../data/em.js", replacement: join(process.env.EM_BUILD_DATA_DIR, "em.js") },
            { find: "../data/geo-pages.js", replacement: join(process.env.EM_BUILD_DATA_DIR, "geo-pages.js") },
            ...(process.env.EM_BUILD_CASES_PUBLIC === "1"
              ? []
              : [
                  { find: "@/pages/CasesPage", replacement: join(rootDir, "src", "pages", "RestrictedCasesPage.tsx") },
                  { find: "@/data/insights-en.js", replacement: join(process.env.EM_BUILD_DATA_DIR, "insights-en.js") },
                  { find: "@/data/insights-ar.js", replacement: join(process.env.EM_BUILD_DATA_DIR, "insights-ar.js") },
                  { find: "@/data/cases-en-study.js", replacement: join(process.env.EM_BUILD_DATA_DIR, "cases-en-study.js") },
                  { find: "@/data/cases-ar-study.js", replacement: join(process.env.EM_BUILD_DATA_DIR, "cases-ar-study.js") },
                  {
                    find: "@/data/cases-en-image-data.js",
                    replacement: join(process.env.EM_BUILD_DATA_DIR, "cases-en-image-data.js")
                  }
                ])
          ]
        : []),
      { find: "@", replacement: srcDir }
    ]
  },
  server: {
    host: "127.0.0.1",
    port: 5173,
    watch: {
      ignored: ["**/*.zip", "**/tmp/**", "**/.qa/**"]
    }
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normalized = id.replace(/\\/g, "/");
          const generatedDataDir = process.env.EM_BUILD_DATA_DIR?.replace(/\\/g, "/");
          if (normalized.includes("/src/data/") || (generatedDataDir && normalized.startsWith(generatedDataDir))) {
            return "site-data";
          }
          if (!id.includes("node_modules")) return;
          if (id.includes("react-dom") || id.includes("/react/") || id.includes("\\react\\") || id.includes("react-router")) {
            return "react-vendor";
          }
          if (id.includes("motion")) return "motion";
          if (id.includes("lucide-react")) return "icons";
        }
      }
    }
  },
  ssr: {
    // SSR build for server-render bundle (entry-server.tsx).
    // Keep all framework packages external so Node resolves a single React instance.
    noExternal: []
  }
});
