import "./lib/register-alias.mjs";

import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const { EM } = await import("../src/data/em.js");
const { getIndexableRoutes } = await import("../src/lib/route-registry.js");
const { buildSeo, siteUrl } = await import("@/lib/seo.ts");
const { withLang } = await import("@/lib/i18n-path.ts");

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DOCS = join(ROOT, "docs");
const ORIGIN = siteUrl();
const LANGS = ["ar", "en"];
const PRIMARY_INDEXING_IDS = new Set([
  "home", "consulting", "execution", "sectors", "contact",
  "geo-dubai", "geo-uae", "geo-saudi-arabia",
  "consulting-expansion", "execution-performance", "sector-healthcare",
  "insight-gcc-market-entry-readiness", "case-patchouli"
]);
const routes = getIndexableRoutes();

function indexingPriority(route) {
  if (PRIMARY_INDEXING_IDS.has(route.id)) return "P1";
  if (["consulting-detail", "execution-detail", "sector-detail", "geo"].includes(route.type)) return "P2";
  return "P3";
}

function csvCell(value) {
  return `"${String(value ?? "").replaceAll('"', '""')}"`;
}

function csv(headers, rows) {
  return [
    headers.map(csvCell).join(","),
    ...rows.map((row) => headers.map((header) => csvCell(row[header])).join(","))
  ].join("\n") + "\n";
}

const inventoryRows = [];
const keywordRows = [];
for (const route of routes) {
  for (const lang of LANGS) {
    const seo = buildSeo(route.path, lang);
    const intent = route.intent?.[lang] || {};
    const url = `${ORIGIN}${seo.canonicalPath}`;
    const alternateLang = lang === "ar" ? "en" : "ar";
    const alternateUrl = `${ORIGIN}${withLang(route.path, alternateLang)}`;
    const parentUrl = route.parentPath === null || route.parentPath === undefined
      ? ""
      : `${ORIGIN}${withLang(route.parentPath, lang)}`;
    const relatedServices = (route.relatedServices || []).join("; ");
    const relatedSectors = (route.relatedSectors || []).join("; ");
    const supportingCases = (route.supportingCaseIds || []).join("; ");
    const supportingInsights = (route.supportingInsightIds || []).join("; ");

    inventoryRows.push({
      route_id: route.id,
      route_type: route.type,
      language: lang,
      canonical_url: url,
      alternate_url: alternateUrl,
      parent_url: parentUrl,
      indexable: String(!seo.noindex),
      indexing_priority: indexingPriority(route),
      lastmod: route.lastmod || "",
      lastmod_rationale: route.lastmod
        ? `Maintainer-set route registry date (${route.lastmod}); not a file timestamp.`
        : "Omitted because no trustworthy page-specific modification date is recorded.",
      title: seo.title,
      description: seo.description,
      primary_intent: intent.primary || "",
      topic: intent.topic || seo.title,
      secondary_intent: intent.secondary || "",
      geography: intent.geography || "",
      audience: intent.audience || "",
      related_services: relatedServices,
      related_sectors: relatedSectors,
      supporting_cases: supportingCases,
      supporting_insights: supportingInsights
    });

    keywordRows.push({
      language: lang,
      route_id: route.id,
      route_type: route.type,
      canonical_url: url,
      alternate_url: alternateUrl,
      parent_url: parentUrl,
      indexing_priority: indexingPriority(route),
      primary_intent: intent.primary || "",
      topic_or_query_theme: intent.topic || seo.title,
      secondary_themes: intent.secondary || "",
      geography: intent.geography || "",
      audience: intent.audience || "",
      differentiation: intent.distinction || "",
      seo_title: seo.title,
      supporting_cases: supportingCases,
      supporting_insights: supportingInsights
    });
  }
}

const inventoryHeaders = [
  "route_id", "route_type", "language", "canonical_url", "alternate_url", "parent_url",
  "indexable", "indexing_priority", "lastmod", "lastmod_rationale",
  "title", "description", "primary_intent", "topic", "secondary_intent", "geography",
  "audience", "related_services", "related_sectors", "supporting_cases", "supporting_insights"
];
const keywordHeaders = [
  "language", "route_id", "route_type", "canonical_url", "alternate_url", "parent_url",
  "indexing_priority", "primary_intent",
  "topic_or_query_theme", "secondary_themes", "geography", "audience", "differentiation",
  "seo_title", "supporting_cases", "supporting_insights"
];

const inventoryPath = join(DOCS, "seo-url-inventory.csv");
const keywordPath = join(DOCS, "bilingual-keyword-route-map.csv");
writeFileSync(inventoryPath, csv(inventoryHeaders, inventoryRows), "utf8");
writeFileSync(keywordPath, csv(keywordHeaders, keywordRows), "utf8");

const localeCount = routes.length;
const publicationApproved = EM.CONFIG.publicationApproved !== false && !EM.CONFIG.anonymizeCases;
const releaseApproved = process.env.EM_RELEASE_APPROVED === "1" && publicationApproved;
const priorityRoutes = routes
  .filter((route) => PRIMARY_INDEXING_IDS.has(route.id))
  .flatMap((route) => LANGS.map((lang) => `- \`${ORIGIN}${withLang(route.path, lang)}\` (${lang === "ar" ? "Arabic" : "English"} ${route.type})`))
  .join("\n");
const handover = `# Search Console handover

This is an implementation handover only. No Search Console property was accessed, verified, or submitted, and no indexing request was sent.

## Canonical site and locales

- Canonical host: ${ORIGIN}
- Recommended Search Console property: Domain property \`elitemaisonmarketing.com\`; verify ownership through the organization's DNS administrator. A URL-prefix property for \`https://www.elitemaisonmarketing.com/\` is an alternative.
- English landing page: \`${ORIGIN}/en\`
- Arabic landing page: \`${ORIGIN}/ar\`
- \`x-default\` alternate: the English URL for each route.
- Current route inventory: ${routes.length} indexable canonical routes, ${localeCount} per language, ${localeCount * LANGS.length} localized URLs.

## Sitemap and crawl policy

- Sitemap URL: \`${ORIGIN}/sitemap.xml\`
- The sitemap is generated from \`src/lib/route-registry.js\`; it lists indexable canonical URLs only and includes \`lastmod\` only for routes with an explicitly maintained date.
- Expansion routes carry the maintainer-set registry date \`2026-12-17\`; other routes omit \`lastmod\` because no reliable route-specific date is recorded. This is a declared content-maintenance date, not a filesystem timestamp. Keep it stable between builds and change it only when the page is materially updated.
- Case indexability gate in source: \`publicationApproved=${EM.CONFIG.publicationApproved}\`, \`anonymizeCases=${EM.CONFIG.anonymizeCases}\`. Crawler access also requires \`EM_RELEASE_APPROVED=1\`; do not change either gate merely to increase crawlability.
- Restricted production builds filter case-bearing data before Vite bundles client or SSR code, omit case image assets, and remove case-route HTML. Use \`npm run build\` for all production builds; do not publish raw \`vite build\` output.
- Expected crawler mode from the current production environment: **${releaseApproved ? "open" : "closed until release approval"}**. Verify the deployed \`/robots.txt\` before submitting the sitemap; a pre-release build may intentionally block crawling.
- Current policy source allows \`OAI-SearchBot\` for search discovery and disallows \`GPTBot\` for model training. Preserve this distinction.

## Manual indexing and inspection priorities

Submit the sitemap once after deployment, then inspect these representative bilingual URLs first. P1 is the homepage, primary service hubs, contact, regional landing pages, and a small set of distinctive supporting routes; the CSV labels remaining routes P2/P3 for follow-up. Priority labels are an operational review order, not a ranking claim or sitemap priority.

${priorityRoutes}

## Recommended setup after deployment

1. Verify the chosen property using the organization's approved DNS or HTML verification method.
2. Confirm that \`https://www.elitemaisonmarketing.com/\` is canonical and that the apex host redirects to it over HTTPS.
3. Check the deployed \`/robots.txt\`, then submit \`https://www.elitemaisonmarketing.com/sitemap.xml\` in Search Console.
4. Use URL Inspection's live test on representative Arabic and English URLs: home, each service hub, one consulting detail, one execution detail, one sector, each regional page, one case, and one insight.
5. Confirm the rendered page, canonical, robots directive, and reciprocal \`hreflang\` alternates. Monitor indexing reports and fix reported issues before requesting re-crawling.
6. Do not submit legacy \`.html\` aliases, unknown routes, \`404\` pages, or parameterized workflow URLs as canonical pages.

Indexing and ranking are controlled by search engines; sitemap submission does not guarantee inclusion or position.

## Analytics and privacy readiness

Optional GA4 support is available only when a valid \`VITE_GA_MEASUREMENT_ID\` is configured. No analytics script or event fires until explicit consent is granted; consent can be changed in the footer. The event allowlist is page views, WhatsApp/email/phone clicks, contact-form start, and successful inquiry submission. Parameters are limited to the canonical localized path, page title on page views, and a fixed form type on successful inquiries; names, email addresses, phone numbers, company names, and message contents are never sent. No external Analytics request was made during this audit.

## Generated files

- [URL inventory](./seo-url-inventory.csv): localized canonical/alternate/parent URLs, indexability, manual indexing priority, metadata, intent, relationships, and the basis for \`lastmod\`.
- [Bilingual keyword-to-route map](./bilingual-keyword-route-map.csv): route-specific topic themes and audience/geographic intent from the shared registry, with localized alternates, parent URLs, and review priority. These are editorial intent mappings, not keyword-volume or ranking claims.
- Regenerate both CSVs and this handover from source with \`npm run seo:handover\`.
`;

writeFileSync(join(DOCS, "SEARCH_CONSOLE_HANDOVER.md"), handover, "utf8");
console.log(`[seo:handover] wrote ${inventoryRows.length} inventory rows and ${keywordRows.length} keyword-map rows`);
