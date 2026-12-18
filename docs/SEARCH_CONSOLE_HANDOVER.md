# Search Console handover

This is an implementation handover only. No Search Console property was accessed, verified, or submitted, and no indexing request was sent.

## Canonical site and locales

- Canonical host: https://www.elitemaisonmarketing.com
- Recommended Search Console property: Domain property `elitemaisonmarketing.com`; verify ownership through the organization's DNS administrator. A URL-prefix property for `https://www.elitemaisonmarketing.com/` is an alternative.
- English landing page: `https://www.elitemaisonmarketing.com/en`
- Arabic landing page: `https://www.elitemaisonmarketing.com/ar`
- `x-default` alternate: the English URL for each route.
- Current route inventory: 42 indexable canonical routes, 42 per language, 84 localized URLs.

## Sitemap and crawl policy

- Sitemap URL: `https://www.elitemaisonmarketing.com/sitemap.xml`
- The sitemap is generated from `src/lib/route-registry.js`; it lists indexable canonical URLs only and includes `lastmod` only for routes with an explicitly maintained date.
- Expansion routes carry the maintainer-set registry date `2026-12-17`; other routes omit `lastmod` because no reliable route-specific date is recorded. This is a declared content-maintenance date, not a filesystem timestamp. Keep it stable between builds and change it only when the page is materially updated.
- Case indexability gate in source: `publicationApproved=true`, `anonymizeCases=false`. Crawler access also requires `EM_RELEASE_APPROVED=1`; do not change either gate merely to increase crawlability.
- Restricted production builds filter case-bearing data before Vite bundles client or SSR code, omit case image assets, and remove case-route HTML. Use `npm run build` for all production builds; do not publish raw `vite build` output.
- Expected crawler mode from the current production environment: **open**. Verify the deployed `/robots.txt` before submitting the sitemap; a pre-release build may intentionally block crawling.
- Current policy source allows `OAI-SearchBot` for search discovery and disallows `GPTBot` for model training. Preserve this distinction.

## Manual indexing and inspection priorities

Submit the sitemap once after deployment, then inspect these representative bilingual URLs first. P1 is the homepage, primary service hubs, contact, regional landing pages, and a small set of distinctive supporting routes; the CSV labels remaining routes P2/P3 for follow-up. Priority labels are an operational review order, not a ranking claim or sitemap priority.

- `https://www.elitemaisonmarketing.com/ar` (Arabic home)
- `https://www.elitemaisonmarketing.com/en` (English home)
- `https://www.elitemaisonmarketing.com/ar/consulting` (Arabic consulting)
- `https://www.elitemaisonmarketing.com/en/consulting` (English consulting)
- `https://www.elitemaisonmarketing.com/ar/execution` (Arabic execution)
- `https://www.elitemaisonmarketing.com/en/execution` (English execution)
- `https://www.elitemaisonmarketing.com/ar/sectors` (Arabic sectors)
- `https://www.elitemaisonmarketing.com/en/sectors` (English sectors)
- `https://www.elitemaisonmarketing.com/ar/contact` (Arabic contact)
- `https://www.elitemaisonmarketing.com/en/contact` (English contact)
- `https://www.elitemaisonmarketing.com/ar/consulting/market-entry` (Arabic consulting-detail)
- `https://www.elitemaisonmarketing.com/en/consulting/market-entry` (English consulting-detail)
- `https://www.elitemaisonmarketing.com/ar/execution/performance-marketing` (Arabic execution-detail)
- `https://www.elitemaisonmarketing.com/en/execution/performance-marketing` (English execution-detail)
- `https://www.elitemaisonmarketing.com/ar/sectors/healthcare` (Arabic sector-detail)
- `https://www.elitemaisonmarketing.com/en/sectors/healthcare` (English sector-detail)
- `https://www.elitemaisonmarketing.com/ar/cases/patchouli` (Arabic case)
- `https://www.elitemaisonmarketing.com/en/cases/patchouli` (English case)
- `https://www.elitemaisonmarketing.com/ar/insights/gcc-market-entry-readiness` (Arabic insight)
- `https://www.elitemaisonmarketing.com/en/insights/gcc-market-entry-readiness` (English insight)
- `https://www.elitemaisonmarketing.com/ar/growth-marketing-consultancy-dubai` (Arabic geo)
- `https://www.elitemaisonmarketing.com/en/growth-marketing-consultancy-dubai` (English geo)
- `https://www.elitemaisonmarketing.com/ar/marketing-consultant-uae` (Arabic geo)
- `https://www.elitemaisonmarketing.com/en/marketing-consultant-uae` (English geo)
- `https://www.elitemaisonmarketing.com/ar/growth-consulting-saudi-arabia` (Arabic geo)
- `https://www.elitemaisonmarketing.com/en/growth-consulting-saudi-arabia` (English geo)

## Recommended setup after deployment

1. Verify the chosen property using the organization's approved DNS or HTML verification method.
2. Confirm that `https://www.elitemaisonmarketing.com/` is canonical and that the apex host redirects to it over HTTPS.
3. Check the deployed `/robots.txt`, then submit `https://www.elitemaisonmarketing.com/sitemap.xml` in Search Console.
4. Use URL Inspection's live test on representative Arabic and English URLs: home, each service hub, one consulting detail, one execution detail, one sector, each regional page, one case, and one insight.
5. Confirm the rendered page, canonical, robots directive, and reciprocal `hreflang` alternates. Monitor indexing reports and fix reported issues before requesting re-crawling.
6. Do not submit legacy `.html` aliases, unknown routes, `404` pages, or parameterized workflow URLs as canonical pages.

Indexing and ranking are controlled by search engines; sitemap submission does not guarantee inclusion or position.

## Analytics and privacy readiness

Optional GA4 support is available only when a valid `VITE_GA_MEASUREMENT_ID` is configured. No analytics script or event fires until explicit consent is granted; consent can be changed in the footer. The event allowlist is page views, WhatsApp/email/phone clicks, contact-form start, and successful inquiry submission. Parameters are limited to the canonical localized path, page title on page views, and a fixed form type on successful inquiries; names, email addresses, phone numbers, company names, and message contents are never sent. No external Analytics request was made during this audit.

## Generated files

- [URL inventory](./seo-url-inventory.csv): localized canonical/alternate/parent URLs, indexability, manual indexing priority, metadata, intent, relationships, and the basis for `lastmod`.
- [Bilingual keyword-to-route map](./bilingual-keyword-route-map.csv): route-specific topic themes and audience/geographic intent from the shared registry, with localized alternates, parent URLs, and review priority. These are editorial intent mappings, not keyword-volume or ranking claims.
- Regenerate both CSVs and this handover from source with `npm run seo:handover`.
