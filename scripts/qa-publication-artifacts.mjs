import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { spawnSync } from "node:child_process";
import { EM } from "../src/data/em.js";
import { EN_CASE_STUDY_IMAGES } from "../src/data/cases-en-image-data.js";
import {
  publicationConfidentialPhrases,
  publicationIdentityTerms
} from "./lib/publication-build-data.mjs";

const ROOT = process.cwd();
const DIST = join(ROOT, "dist");
const CASES = EM.CASES || [];
const IMAGE_TERMS = Object.values(EN_CASE_STUDY_IMAGES).flatMap((image) =>
  [image.en.src, image.en.srcSet]
    .flatMap((value) => value.split(/[,\s]+/))
    .filter((value) => value.startsWith("/assets/images/cases/"))
    .map((value) => value.replace(/^.*\//, "").replace(/-\d+w?\.webp$/, "").replace(/\.webp$/, ""))
    .filter((value) => value.length >= 4)
);
const IDENTITY_TERMS = publicationIdentityTerms(EM);
const CONFIDENTIAL_PHRASES = publicationConfidentialPhrases(EM);
const RESTRICTED_TERMS = [...new Set([...IDENTITY_TERMS, ...IMAGE_TERMS])];
const CASE_IDS = CASES.map((item) => item.id);
const STRUCTURAL_PATTERNS = [/"type"\s*:\s*"CaseStudy"/i];
const MODES = [
  {
    name: "publication-approved",
    publicationApproved: true,
    anonymizeCases: false,
    expectedPages: 84,
    expectedSitemapUrls: 84
  },
  {
    name: "publication-revoked",
    publicationApproved: false,
    anonymizeCases: false,
    expectedPages: 74,
    expectedSitemapUrls: 74
  },
  {
    name: "case-anonymization-enabled",
    publicationApproved: true,
    anonymizeCases: true,
    expectedPages: 74,
    expectedSitemapUrls: 74
  }
];

function filesUnder(directory) {
  const files = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...filesUnder(path));
    else files.push(path);
  }
  return files;
}

function countPages() {
  return ["ar", "en"].reduce((total, lang) => {
    const directory = join(DIST, lang);
    return total + (existsSync(directory)
      ? filesUnder(directory).filter((path) => path.endsWith("index.html")).length
      : 0);
  }, 0);
}

function scanPublicBuild() {
  if (!existsSync(DIST)) throw new Error("dist is missing after build");
  const files = filesUnder(DIST);
  const matches = [];
  let matchCount = 0;
  const record = (path, detail) => {
    matchCount += 1;
    if (matches.length < 40) matches.push(`${relative(DIST, path)} ${detail}`);
  };

  for (const path of files) {
    const raw = readFileSync(path).toString("utf8");
    const content = raw.normalize("NFKC").toLocaleLowerCase();
    const lowerPath = relative(DIST, path).replace(/\\/g, "/").normalize("NFKC").toLocaleLowerCase();
    const rel = relative(DIST, path).replace(/\\/g, "/");

    if (lowerPath.includes("/assets/images/cases/")) {
      record(path, "case image asset path");
      continue;
    }

    for (const term of RESTRICTED_TERMS) {
      if (CASE_IDS.includes(term)) continue;
      const normalizedTerm = term.normalize("NFKC").toLocaleLowerCase();
      if (content.includes(normalizedTerm) || lowerPath.includes(normalizedTerm)) {
        record(path, `contains identity "${term}"`);
      }
    }
    for (const phrase of CONFIDENTIAL_PHRASES) {
      if (raw.includes(phrase)) record(path, `contains confidential phrase (${phrase.slice(0, 48)}…)`);
    }
    for (const id of CASE_IDS) {
      const escapedId = id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const patterns = [
        new RegExp(`/cases/${escapedId}(?:/|[?#"'\\s]|$)`, "i"),
        new RegExp(`case\\.html\\?id=${escapedId}(?:[&#"'\\s]|$)`, "i"),
        new RegExp(`(?:caseId|relatedCase|supportingCaseIds|entityId)["']?\\s*[:=]\\s*(?:["']${escapedId}["']|\\[["']${escapedId}["'])`, "i")
      ];
      if (patterns.some((pattern) => pattern.test(raw) || pattern.test(lowerPath))) {
        record(path, `contains case identifier "${id}"`);
      }
    }
    for (const pattern of STRUCTURAL_PATTERNS) {
      if (pattern.test(raw) || pattern.test(rel)) record(path, `structural leak ${pattern}`);
    }
    if (rel.endsWith(".map") && CASE_IDS.some((id) => content.includes(id))) {
      record(path, "source map references case id");
    }
  }
  return { files, matches, matchCount };
}

function runBuild(env) {
  const result = spawnSync(
    process.execPath,
    ["--env-file=.env.production", "scripts/build-production.mjs"],
    { cwd: ROOT, env, stdio: "inherit", timeout: 180000 }
  );
  const status = result.status ?? 1;
  console.log(`[artifact-qa] build exit code=${status}`);
  return status;
}

function verifyMode(mode) {
  const pageCount = countPages();
  const sitemap = readFileSync(join(DIST, "sitemap.xml"), "utf8");
  const llms = readFileSync(join(DIST, "llms.txt"), "utf8");
  const sitemapCount = [...sitemap.matchAll(/<loc>/g)].length;
  const scan = scanPublicBuild();
  const errors = [];
  for (const lang of ["ar", "en"]) {
    const casesPage = join(DIST, lang, "cases", "index.html");
    const html = readFileSync(casesPage, "utf8");
    const jsonLd = html.match(/<script type="application\/ld\+json" id="em-jsonld">([\s\S]*?)<\/script>/i)?.[1] || "";
    let faqCount = 0;
    try {
      faqCount = (JSON.parse(jsonLd)["@graph"] || []).filter((node) => node["@type"] === "FAQPage").length;
    } catch {
      errors.push(`${lang} cases page has invalid JSON-LD`);
    }
    const visibleFaqCount = [...html.matchAll(/<details\b(?=[^>]*class="[^"]*\babout-faq__item\b[^"]*")/gi)].length;
    const expectedFaqCount = mode.publicationApproved && !mode.anonymizeCases ? 1 : 0;
    if (faqCount !== expectedFaqCount || (!expectedFaqCount && visibleFaqCount !== 0)) {
      errors.push(`${lang} cases FAQ publication filter mismatch: visible=${visibleFaqCount}, schema=${faqCount}, expected schema=${expectedFaqCount}`);
    }
    if (expectedFaqCount && visibleFaqCount === 0) {
      errors.push(`${lang} approved cases FAQ is missing visible content`);
    }
  }

  if (pageCount !== mode.expectedPages) errors.push(`pages=${pageCount}, expected=${mode.expectedPages}`);
  if (sitemapCount !== mode.expectedSitemapUrls) errors.push(`sitemap URLs=${sitemapCount}, expected=${mode.expectedSitemapUrls}`);
  if (mode.publicationApproved && !mode.anonymizeCases) {
    for (const item of CASES) {
      const names = [item.publicName?.en, item.publicName?.ar].filter(Boolean);
      for (const name of names) {
        if (!scan.files.some((path) =>
          readFileSync(path).toString("utf8").includes(name)
        )) {
          errors.push(`approved case name missing: ${item.id}: ${name}`);
        }
      }
    }
    if (!llms.includes("/en/cases/")) errors.push("approved llms.txt is missing case routes");
  } else {
    if (scan.matches.length) errors.push(...scan.matches);
    if (existsSync(join(DIST, "assets", "images", "cases"))) errors.push("case image assets remain in dist");
    for (const lang of ["ar", "en"]) {
      for (const item of CASES) {
        if (existsSync(join(DIST, lang, "cases", item.id, "index.html"))) {
          errors.push(`restricted case HTML remains: /${lang}/cases/${item.id}`);
        }
      }
    }
    if (llms.includes("/cases/")) errors.push("restricted case routes remain in llms.txt");
  }

  console.log(
    `[artifact-qa] ${mode.name}: files=${scan.files.length}, pages=${pageCount}, sitemapURLs=${sitemapCount}, casesFAQ=${mode.publicationApproved && !mode.anonymizeCases ? "visible+schema" : "suppressed"}, restrictedMatches=${scan.matchCount}`
  );
  for (const error of errors) console.error(`[artifact-qa] FAIL ${mode.name}: ${error}`);
  return errors.length === 0;
}

let failures = 0;
let restoreStatus = 1;
try {
  for (const mode of MODES) {
    console.log(`\n[artifact-qa] Building ${mode.name}...`);
    const env = {
      ...process.env,
      EM_PUBLICATION_APPROVED: mode.publicationApproved ? "1" : "0",
      EM_ANONYMIZE_CASES: mode.anonymizeCases ? "1" : "0"
    };
    if (runBuild(env) !== 0 || !verifyMode(mode)) failures += 1;
  }
} finally {
  console.log("\n[artifact-qa] Restoring the approved production build...");
  restoreStatus = runBuild({
    ...process.env,
    EM_PUBLICATION_APPROVED: "1",
    EM_ANONYMIZE_CASES: "0"
  });
}

if (restoreStatus !== 0) failures += 1;
console.log(`[artifact-qa] restore exit code=${restoreStatus}`);
if (failures) {
  console.error(`[artifact-qa] FAIL (${failures} configuration/build checks failed)`);
  process.exit(1);
}
console.log("[artifact-qa] PASS — all modes scanned; approved build restored.");
