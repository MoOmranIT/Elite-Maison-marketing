import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { INSIGHTS_EN, INSIGHTS_EN_INDEX } from "../../src/data/insights-en.js";
import { INSIGHTS_AR, INSIGHTS_AR_INDEX } from "../../src/data/insights-ar.js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const BUILD_DIR = join(ROOT, ".build-publication");

function collectStrings(value, output = []) {
  if (typeof value === "string") {
    output.push(value);
  } else if (Array.isArray(value)) {
    for (const item of value) collectStrings(item, output);
  } else if (value && typeof value === "object") {
    for (const item of Object.values(value)) collectStrings(item, output);
  }
  return output;
}

function collectCaseCopyText(value, output = [], key = "") {
  if (typeof value === "string") {
    const excludedKey =
      ["href", "src", "srcSet", "srcset", "label", "mediaFrame", "eyebrow", "context"].includes(key) ||
      key.endsWith("Label");
    if (!excludedKey && !value.includes("/assets/images/cases/") && value.trim().length >= 12) {
      output.push(value.trim());
    }
  } else if (Array.isArray(value)) {
    for (const item of value) collectCaseCopyText(item, output, key);
  } else if (value && typeof value === "object") {
    for (const [childKey, child] of Object.entries(value)) {
      if (["serviceItems", "linkGroups", "services"].includes(childKey)) continue;
      collectCaseCopyText(child, output, childKey);
    }
  }
  return output;
}

function caseSensitiveTerms(em) {
  const terms = new Set();
  const add = (value) => {
    if (typeof value === "string" && value.trim().length >= 4) terms.add(value.trim());
  };
  const caseRecords = em.CASES || [];

  for (const item of caseRecords) {
    add(item.id);
    add(item.publicName?.en);
    add(item.publicName?.ar);
    for (const key of ["challenge", "strategy", "execution", "result", "proof", "seo", "metric", "beats"]) {
      for (const text of collectStrings(item[key])) add(text);
    }
  }

  const dedicatedCaseCopy = [
    em.COPY?.casesFeatured,
    em.COPY?.casesEnStudy,
    em.COPY?.home?.ledgerRowsEn,
    em.COPY?.home?.ledgerRowsAr
  ];
  for (const value of dedicatedCaseCopy) {
    for (const text of collectCaseCopyText(value)) add(text);
  }

  const nameTerms = [...terms].filter((term) =>
    caseRecords.some((item) =>
      term === item.id || term === item.publicName?.en || term === item.publicName?.ar
    )
  );
  const normalizedNames = nameTerms.map((term) => term.toLocaleLowerCase());
  for (const text of collectStrings(em)) {
    const normalized = text.toLocaleLowerCase();
    if (normalizedNames.some((name) => name && normalized.includes(name))) add(text);
  }

  return [...terms].sort((a, b) => b.length - a.length);
}

export function restrictedCaseTerms(em) {
  return caseSensitiveTerms(em);
}

/** Names, slugs and legacy image paths used for artifact leak scans (not generic sector copy). */
export function publicationIdentityTerms(em) {
  const terms = new Set();
  for (const item of em.CASES || []) {
    if (item.id) terms.add(item.id);
    if (item.publicName?.en) terms.add(item.publicName.en);
    if (item.publicName?.ar) terms.add(item.publicName.ar);
    for (const text of collectStrings(item.publicName)) terms.add(text);
  }
  return [...terms].filter((term) => typeof term === "string" && term.trim().length >= 4);
}

/**
 * Case-linked narrative lines (proof, results, headlines) long enough to be distinctive.
 * Used alongside identity terms so artifact scans cannot pass via narrowed name matching alone.
 */
export function publicationConfidentialPhrases(em) {
  const identities = publicationIdentityTerms(em).map((term) =>
    term.normalize("NFKC").toLocaleLowerCase()
  );
  const phrases = new Set();
  const add = (value) => {
    if (typeof value !== "string") return;
    const trimmed = value.trim();
    if (trimmed.length < 18) return;
    const normalized = trimmed.normalize("NFKC").toLocaleLowerCase();
    if (identities.some((id) => id.length >= 4 && normalized.includes(id))) phrases.add(trimmed);
  };
  for (const item of em.CASES || []) {
    for (const key of ["challenge", "strategy", "execution", "result", "proof", "seo", "metric", "beats", "intro"]) {
      for (const text of collectStrings(item[key])) add(text);
    }
    for (const text of collectCaseCopyText(item)) add(text);
  }
  return [...phrases].sort((a, b) => b.length - a.length);
}

export const RESTRICTED_PUBLICATION_DATA_MODULES = [
  "em.js",
  "geo-pages.js",
  "insights-en.js",
  "insights-ar.js",
  "cases-en-study.js",
  "cases-ar-study.js",
  "cases-en-image-data.js"
];

function removeRestrictedText(value, terms) {
  if (typeof value === "string") {
    const text = value.normalize("NFKC").toLocaleLowerCase();
    return terms.some((term) => text.includes(term.normalize("NFKC").toLocaleLowerCase())) ? "" : value;
  }
  if (Array.isArray(value)) return value.map((item) => removeRestrictedText(item, terms));
  if (!value || typeof value !== "object") return value;

  const result = {};
  for (const [key, child] of Object.entries(value)) {
    if (["caseId", "relatedCase", "supportingCaseIds"].includes(key)) continue;
    result[key] = removeRestrictedText(child, terms);
  }
  return result;
}

export function filterPublicationContent(em, geoPages, { publicationApproved, anonymizeCases }) {
  const terms = caseSensitiveTerms(em);
  const publicEM = JSON.parse(JSON.stringify(em));
  const publicGeoPages = JSON.parse(JSON.stringify(geoPages));

  publicEM.CONFIG.publicationApproved = publicationApproved;
  publicEM.CONFIG.anonymizeCases = anonymizeCases;
  publicEM.CASES = [];
  publicEM.CASE_LINKS = {};
  publicEM.CASE_SEQUENCE = [];
  publicEM.CASES_FAQ = [];
  publicEM.COPY.home.credStripEn = (publicEM.COPY.home.credStripEn || []).filter((text) =>
    removeRestrictedText(text, terms) !== ""
  );
  publicEM.COPY.home.credStripAr = (publicEM.COPY.home.credStripAr || []).filter((text) =>
    removeRestrictedText(text, terms) !== ""
  );
  publicEM.COPY.home.ledgerRowsEn = {};
  publicEM.COPY.home.ledgerRowsAr = {};
  publicEM.COPY.casesFeatured = {};
  publicEM.COPY.casesEnStudy = {};

  for (const key of Object.keys(publicEM.PAGES || {})) {
    if (key.startsWith("case:")) delete publicEM.PAGES[key];
  }

  publicEM.CHALLENGES = (publicEM.CHALLENGES || []).map(({ caseId, ...challenge }) => challenge);
  publicEM.CONSULTING_FAQ = (publicEM.CONSULTING_FAQ || []).filter((item) =>
    !terms.some((term) => collectStrings(item).some((text) =>
      text.normalize("NFKC").toLocaleLowerCase().includes(term.normalize("NFKC").toLocaleLowerCase())
    ))
  );
  publicEM.CONSULTING_EN_DETAIL = removeRestrictedText(publicEM.CONSULTING_EN_DETAIL, terms);
  publicEM.CONSULTING_AR_DETAIL = removeRestrictedText(publicEM.CONSULTING_AR_DETAIL, terms);
  publicEM.EXECUTION_EN_DETAIL = removeRestrictedText(publicEM.EXECUTION_EN_DETAIL, terms);
  publicEM.EXECUTION_AR_DETAIL = removeRestrictedText(publicEM.EXECUTION_AR_DETAIL, terms);
  publicEM.SECTORS_EN_DETAIL = removeRestrictedText(publicEM.SECTORS_EN_DETAIL, terms);
  publicEM.SECTORS_AR_DETAIL = removeRestrictedText(publicEM.SECTORS_AR_DETAIL, terms);
  publicEM.INSIGHTS = removeRestrictedText(publicEM.INSIGHTS, terms);
  publicEM.INSIGHTS_EN = removeRestrictedText(publicEM.INSIGHTS_EN, terms);
  publicEM.COPY = removeRestrictedText(publicEM.COPY, terms);

  for (const page of publicGeoPages) {
    for (const lang of ["en", "ar"]) {
      if (page.intent?.[lang]) page.intent[lang].cases = [];
    }
  }
  return {
    em: removeRestrictedText(publicEM, terms),
    geoPages: removeRestrictedText(publicGeoPages, terms),
    terms
  };
}

function writeEsModule(path, exports) {
  const body = Object.entries(exports)
    .map(([name, value]) => `export const ${name} = ${JSON.stringify(value)};\n`)
    .join("");
  writeFileSync(path, body, "utf8");
}

function writeRestrictedCompanionModules(dataDir, terms) {
  writeEsModule(join(dataDir, "insights-en.js"), {
    INSIGHTS_EN_INDEX: removeRestrictedText(INSIGHTS_EN_INDEX, terms),
    INSIGHTS_EN: removeRestrictedText(INSIGHTS_EN, terms)
  });
  writeEsModule(join(dataDir, "insights-ar.js"), {
    INSIGHTS_AR_INDEX: removeRestrictedText(INSIGHTS_AR_INDEX, terms),
    INSIGHTS_AR: removeRestrictedText(INSIGHTS_AR, terms)
  });
  writeFileSync(
    join(dataDir, "cases-en-study.js"),
    "export const EN_CASE_STUDY_IDS = [];\nexport const CASES_EN_STUDY = {};\n",
    "utf8"
  );
  writeFileSync(join(dataDir, "cases-ar-study.js"), "export const CASES_AR_STUDY = {};\n", "utf8");
  writeFileSync(join(dataDir, "cases-en-image-data.js"), "export const EN_CASE_STUDY_IMAGES = {};\n", "utf8");
}

function copyTreeWithoutCaseAssets(source, target, root) {
  mkdirSync(target, { recursive: true });
  for (const entry of readdirSync(source, { withFileTypes: true })) {
    const sourcePath = join(source, entry.name);
    const targetPath = join(target, entry.name);
    const relativePath = relative(root, sourcePath).replace(/\\/g, "/");
    if (
      relativePath === "sitemap.xml" ||
      relativePath === "robots.txt" ||
      relativePath === "llms.txt" ||
      relativePath.startsWith("assets/images/cases/")
    ) continue;

    if (entry.isDirectory()) {
      copyTreeWithoutCaseAssets(sourcePath, targetPath, root);
    } else {
      mkdirSync(dirname(targetPath), { recursive: true });
      writeFileSync(targetPath, readFileSync(sourcePath));
    }
  }
}

export function createRestrictedPublicationBuild(em, geoPages, publicDir, publicationApproved, anonymizeCases) {
  rmSync(BUILD_DIR, { recursive: true, force: true });
  const dataDir = join(BUILD_DIR, "data");
  const stagedPublicDir = join(BUILD_DIR, "public");
  mkdirSync(dataDir, { recursive: true });

  const filtered = filterPublicationContent(em, geoPages, { publicationApproved, anonymizeCases });
  writeFileSync(join(dataDir, "em.js"), `export const EM = ${JSON.stringify(filtered.em)};\n`, "utf8");
  writeFileSync(join(dataDir, "geo-pages.js"), `export const GEO_PAGES = ${JSON.stringify(filtered.geoPages)};\n`, "utf8");
  writeRestrictedCompanionModules(dataDir, filtered.terms);
  copyTreeWithoutCaseAssets(publicDir, stagedPublicDir, publicDir);

  return {
    buildDir: BUILD_DIR,
    dataDir,
    publicDir: stagedPublicDir,
    restrictedTerms: filtered.terms
  };
}

export function cleanupRestrictedPublicationBuild() {
  rmSync(BUILD_DIR, { recursive: true, force: true });
}
