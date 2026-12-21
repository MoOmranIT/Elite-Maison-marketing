# Production Release

## Current Release State

- **LIVE** on `https://www.elitemaisonmarketing.com` (GoDaddy Node.js Hosting, GitHub `main`, Node.js 22).
- Local engineering QA is complete. Human publication approval: **2026-09-18**. Production release and crawler indexing approval: **2026-09-19**.
- Verified production baseline: commit `598882bf76d7d79c8a6fe6ff0a57f2116edf4731`; 84 canonical localized URLs (42 Arabic, 42 English), with 54 `lastmod` entries and 30 intentionally omitted.
- This refinement preserves the existing sitemap byte-for-byte; do not modify or resubmit it to Google Search Console or Bing Webmaster Tools.
- The 54 populated / 30 omitted `lastmod` coverage is frozen for this release only by owner instruction, not a recommendation to retain outdated dates; maintain dates accurately in future approved content releases.
- Production builds load `.env.production` with **`EM_RELEASE_APPROVED=1`**, so `npm run build` generates an open `dist/robots.txt` (`Allow: /`, sitemap directive, OAI-SearchBot allowed, GPTBot disallowed) when `EM.CONFIG.publicationApproved` is true and `anonymizeCases` is false.
- GoDaddy runs `npm install`, `npm run build`, and `npm start` from the connected repository; `server.mjs` serves the verified `dist/` artifact.

## Before Deploy Or Re-Release

- Run `npm ci` with Node `>=22.18`.
- Run `npm run typecheck`.
- Run `npm run qa:copy` and `npm run qa:copy-contract`.
- Run `npm run qa:inquiry`.
- Run `npm run build` and confirm `84/84` canonical pages and production `robots.txt`.
- Run the applicable `qa:copy`, `qa:copy-contract`, `qa:i18n`, `qa:inquiry`, `qa:publication`, `qa:publication-artifacts`, `qa:seo`, `qa:hosting`, `qa:nojs`, `qa:harden`, `qa:typeset`, `qa:indexnow`, and `qa:release` checks.
- Run `npm run check:release` and `npm audit --omit=optional --audit-level=moderate`.

`npm run qa:release` is the aggregate technical gate and includes Node hosting QA.

## Required Configuration

- `VITE_FORMSUBMIT_URL`: public FormSubmit AJAX endpoint. Do not send live form traffic as part of this refinement; the owner may verify the recipient separately when authorized.
- `EM_RELEASE_APPROVED=1` in `.env.production` (committed) for open crawler policy in build output. No secrets belong in the frontend bundle.

## Hosting Redirects

The active production layer is the dependency-free `server.mjs`. See `HOSTING_REDIRECTS.md` for the route contract.

Production host: `https://www.elitemaisonmarketing.com`.
The bare `/` URL returns a permanent server-side 301 to `/en`; `/ar` and `/en` remain separate canonical pages.

## Publication Approval And Crawler Activation

Human publication approval and indexing activation are **granted**. Do not modify `publicationApproved` or `anonymizeCases` as an automation shortcut.

## Build And Deploy

1. Commit verified changes and push to `main`.
2. GoDaddy builds from GitHub and runs `npm run build` / `npm start`.
3. Confirm build logs show `84/84 canonical pages` and `robots.txt: production (crawling open)`.
4. Spot-check live routes and confirm the preserved sitemap; do not send live form traffic or resubmit the sitemap for this release.

## Post Deploy

- Check the root 301 and preserved query string, both localized homepages, all four independent market-entry article routes, legacy aliases, and unknown routes (real 404).
- Check HTTP status, canonical, hreflang, robots, and console/network errors.
- Confirm direct email, phone, and WhatsApp links.
- Confirm the deployed sitemap is byte-identical to `public/sitemap.xml`; do not resubmit it.
- Confirm homepage H1s, the stable `#org` structured-data identifier, and the IndexNow key URL's plain-text response.
- Run the initial IndexNow dry-run; submit the 84 canonical URLs only after successful production verification and separate owner approval.

## Search And Indexing

Production `dist/robots.txt` allows general crawlers and OAI-SearchBot; GPTBot is disallowed. Google Search Console and Bing Webmaster Tools are already configured; this refinement does not require another sitemap submission. IndexNow is a separate, explicit post-deployment workflow in [docs/INDEXNOW_HANDOVER.md](docs/INDEXNOW_HANDOVER.md). Do not invoke real notifications without owner approval.
