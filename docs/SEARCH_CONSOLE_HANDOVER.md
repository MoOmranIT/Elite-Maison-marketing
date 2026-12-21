# Search Console handover

Google Search Console and Bing Webmaster Tools are already configured for the production site. This refinement did not access either account, submit indexing requests, or resubmit the sitemap.

## Canonical site and locales

- Canonical host: https://www.elitemaisonmarketing.com
- English landing page: `https://www.elitemaisonmarketing.com/en`
- Arabic landing page: `https://www.elitemaisonmarketing.com/ar`
- `x-default` alternate: the English URL for each route.
- Current route inventory: 42 canonical route paths, 42 per language, 84 approved localized URLs (74 in either restricted-publication mode).
- Root behavior: one permanent server-side 301 to `/en`; `/ar` and `/en` remain canonical.

## Sitemap and crawl policy

- Sitemap URL: `https://www.elitemaisonmarketing.com/sitemap.xml`
- The sitemap is generated from `src/lib/route-registry.js`; it lists indexable canonical URLs only and includes `lastmod` only for routes with an explicitly maintained date.
- Expansion routes carry the maintainer-set registry date `2026-12-17`; other routes omit `lastmod` because no reliable route-specific date is recorded. This is a declared content-maintenance date, not a filesystem timestamp.
- By explicit owner instruction, this release preserves the existing 54 populated and 30 omitted `lastmod` entries and leaves the approved sitemap byte-identical to production. This is a release-specific freeze, not a recommendation to keep stale dates indefinitely; maintain dates accurately in a future approved content release. No sitemap modification or resubmission is required now.
- Case indexability gate in source: `publicationApproved=true`, `anonymizeCases=false`. Crawler access also requires `EM_RELEASE_APPROVED=1`; do not change either gate merely to increase crawlability.
- Restricted production builds filter case-bearing data before Vite bundles client or SSR code, omit case image assets, and remove case-route HTML. Use `npm run build` for all production builds; do not publish raw `vite build` output.
- Expected crawler mode from the current production environment: **open**. Verify the deployed `/robots.txt` after deployment and preserve the approved production crawl policy; this release does not require sitemap resubmission.
- Current policy source allows `OAI-SearchBot` for search discovery and disallows `GPTBot` for model training. Preserve this distinction.

## Brand and structured data

- Public text uses the configured brand `Elite Maison Marketing`. The existing logo lockup artwork is intentionally retained.
- JSON-LD references the stable organization entity `https://www.elitemaisonmarketing.com/#org` and uses Organization plus page-specific Service entities. No `ProfessionalService` or `LocalBusiness` type is emitted because no verified business address or physical office details were supplied.
- Service areas are localized to the page and the supplied business scope; Saudi Arabia is represented as an area served, not as a physical office.
- FAQPage data is generated from the same localized FAQ entries rendered visibly on each eligible page. FAQ markup does not guarantee Google rich results.
- Optional `sameAs` links remain unset because no verified official URLs were found. The owner must provide the company's LinkedIn company-profile URL and Google Business Profile URL before either is rendered.

## Manual indexing and inspection priorities

Do not resubmit the unchanged sitemap for this release. After deployment, inspect these representative bilingual URLs first. P1 is the homepage, primary service hubs, contact, regional landing pages, and a small set of distinctive supporting routes; the CSV labels remaining routes P2/P3 for follow-up. Priority labels are an operational review order, not a ranking claim or sitemap priority.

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

1. After deployment, verify the root 301, `/ar`, `/en`, robots policy, and the sitemap's byte identity; do not resubmit the existing sitemap.
2. Use URL Inspection's live test on representative Arabic and English URLs: home, each service hub, one consulting detail, one execution detail, one sector, each regional page, one case, and one insight.
3. Confirm the rendered page, canonical, robots directive, and reciprocal `hreflang` alternates. Monitor indexing reports and address reported issues through the normal owner-approved process.
4. Do not submit legacy `.html` aliases, unknown routes, `404` pages, the root redirect, or parameterized workflow URLs as canonical pages.

Indexing and ranking are controlled by search engines; URL inspection does not guarantee inclusion or position.

## Analytics and privacy readiness

Optional GA4 support is available only when a valid `VITE_GA_MEASUREMENT_ID` is configured. No analytics script or event fires until explicit consent is granted; consent can be changed in the footer. The event allowlist is page views, WhatsApp/email/phone clicks, contact-form start, and successful inquiry submission. Parameters are limited to the canonical localized path, page title on page views, and a fixed form type on successful inquiries; names, email addresses, phone numbers, company names, and message contents are never sent. No external Analytics request was made during this audit.

## Generated files

- [URL inventory](./seo-url-inventory.csv): localized canonical/alternate/parent URLs, indexability, manual indexing priority, metadata, intent, relationships, and the basis for `lastmod`.
- [Bilingual keyword-to-route map](./bilingual-keyword-route-map.csv): route-specific topic themes and audience/geographic intent from the shared registry, with localized alternates, parent URLs, and review priority. These are editorial intent mappings, not keyword-volume or ranking claims.
- Regenerate both CSVs and this handover from source with `npm run seo:handover`.
