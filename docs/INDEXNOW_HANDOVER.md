# IndexNow handover

## Architecture and ownership verification

IndexNow submission is an explicit Node.js operation. It is not part of
dependency installation, builds, local development, QA, Preview deployment, or
server startup. The utility derives the current build inventory from its
generated sitemap and the publication-filtered route registry, then requires
each listed page to have a canonical, indexable prerendered document.

- Host: `www.elitemaisonmarketing.com`
- Key URL: `https://www.elitemaisonmarketing.com/f965b03c7e034760825d8b15ee12ab11.txt`
- Key file: `public/f965b03c7e034760825d8b15ee12ab11.txt`
- Endpoint: `https://api.indexnow.org/indexnow`
- Initial approved sitemap SHA-256:
  `4606A3FC82F6A8C9706E005391F223346089ABDE6AF3C473F5A2413397797E1E`

The public key file is plain text and intentionally public under the IndexNow
protocol. It is not in the sitemap or canonical inventory.

## Three distinct release states

The utility keeps these states separate:

1. **Current local build manifest:** computed in memory from the current `dist`
   sitemap and prerendered HTML. It contains canonical URLs and deterministic
   HTML fingerprints, not page copy. A build or dry-run does not persist it.
2. **Last verified production deployment manifest:** the `production` field in
   the persistent state file. It advances only after root, key, sitemap, HTTP
   status, and every live page's HTML fingerprint match the local release.
   The page fingerprint comparison prevents notifying an undeployed local
   release even when the live URLs happen to return HTTP 200.
3. **Last successfully notified URL state:** the
   `notifications.routes` field. It records each URL and fingerprint only after
   its containing batch receives HTTP 200 or 202. Removed URLs are retained as
   `removed` tombstones so a successful removal notification is not repeated.
   `pendingRemovals` records URLs proven public in an earlier verified
   deployment but absent from the current verified deployment.

The only persistent state file is outside the repository and deployment
artifacts:

- Windows default:
  `%LOCALAPPDATA%\EliteMaisonMarketing\IndexNow\state.json`
- macOS/Linux default:
  `$XDG_STATE_HOME/elite-maison-marketing/indexnow/state.json`, or
  `~/.local/state/elite-maison-marketing/indexnow/state.json` when
  `XDG_STATE_HOME` is unset.
- Override the directory with `EM_INDEXNOW_STATE_DIR` or
  `--state-dir=<absolute-path>`.
- Overrides must be outside the repository and `dist`; the utility rejects a
  state path inside either deployment source tree.

Because this state is outside the worktree and `dist`, future GoDaddy
deployments do not replace it. It remains on the operator's machine; it is not
automatically shared with another machine. Maintain an owner-controlled backup
of this file outside Git and deployment artifacts. It contains route URLs,
fingerprints, and notification timestamps, not page text or case data.

State writes use a temporary file and atomic rename. A lock file prevents
concurrent real operations. If a process crashes and leaves a `.lock`, first
confirm no IndexNow process is running before removing that stale lock.

Missing, invalid, or unsupported state fails closed. Restore a trusted backup
before continuing. If no backup exists, use a new empty state directory and,
only with owner approval, repeat the initial procedure; this may notify current
URLs again and cannot reconstruct historical removals that were not backed up.
Do not fabricate an old manifest or mark unverified URLs as already notified.
For example, preserve the damaged file for review and use a new external Windows
directory:

```powershell
$recoveryState = Join-Path $env:LOCALAPPDATA 'EliteMaisonMarketing\IndexNow-recovery'
npm run indexnow:submit -- --initial --confirm=PRODUCTION "--state-dir=$recoveryState"
```

The initial command still requires a fully verified deployed release and the
owner's explicit approval; this recovery procedure does not bypass either gate.

## Initial production activation

Build and inspect the initial inventory locally:

```powershell
npm run build
npm run qa:indexnow
npm run indexnow:dry-run
```

`npm run indexnow:dry-run` previews the initial 84 canonical URLs (42 Arabic,
42 English), performs no network requests, and writes no state. The initial
real command additionally requires the approved 84-page sitemap and its pinned
baseline hash. It cannot run against a changed or restricted local sitemap.

After an owner-approved deployment, run:

```powershell
npm run indexnow:submit -- --initial --confirm=PRODUCTION
```

Before any POST, the command verifies that production returns the direct root
301 to `/en`, the key URL returns the exact key as `text/plain`, the deployed
sitemap is byte-identical to local `dist/sitemap.xml`, and every sitemap URL
returns HTTP 200 with a fingerprint matching the local release. A failed or
incomplete verification writes neither production nor notification state and
sends no IndexNow request.

The root redirect is excluded. The four market-entry article routes remain
ordinary independent canonical URLs. No article removal notification is
prepared for the initial release.

## Later releases and incremental notifications

Preview the difference against the saved notification ledger:

```powershell
npm run indexnow:submit -- --changed --dry-run
```

The preview compares local fingerprints with the last successfully notified
state, including pending previously-public removals. It does not contact
production, send IndexNow requests, or write either persistent state. Treat it
as a local candidate list, not proof that the local release is deployed.

Only after a successful deployment, run:

```powershell
npm run indexnow:submit -- --changed --confirm=PRODUCTION
```

The command first verifies the live pages against the local build. Only after
that succeeds does it record the new production manifest and queue removals
that were present in the previous verified production manifest. It then
notifies added, changed, and pending removed URLs. Unchanged URLs are skipped.

After each accepted batch, the notification ledger is atomically saved for that
batch. If a later batch fails, accepted batches remain recorded and all failed
URLs remain eligible for retry. A crash after remote acceptance but before the
local atomic save can cause a duplicate notification on retry; it cannot mark
an unaccepted batch as successful. Acceptance is notification only, not proof
of crawling or indexing.

An explicit owner-approved submission may use:

```powershell
npm run indexnow:submit -- --urls=https://www.elitemaisonmarketing.com/en,https://www.elitemaisonmarketing.com/ar --confirm=PRODUCTION
```

Explicit URLs must belong to the current verified inventory or to trusted
previously verified state. They are recorded per accepted batch. The root,
external hosts, previews, localhost, query strings, fragments, trailing-slash
variants, and URLs without current or historical proof are rejected.

## Publication and response safety

Current payload URLs must come from the generated sitemap, match the route
registry, and have indexable prerendered pages. Historical removals can only
come from the persisted verified production manifest or accepted notification
state. The state and payload contain URL/fingerprint metadata only, never case
copy. Restricted builds therefore cannot introduce unpublished pages into the
current inventory.

The client uses the official JSON batch format and does not exceed the
protocol's 10,000-URL batch maximum. HTTP 200 and 202 are accepted; 400, 403,
and 422 are permanent errors; 429 and server errors receive bounded retries,
respecting `Retry-After` within the bounded execution window. Failed batches
do not advance their notification records.

Real requests require `--confirm=PRODUCTION`. QA uses mocked network responses.
IndexNow does not change `sitemap.xml`, its generation policy, or its
`lastmod` coverage.

## GoDaddy deployment limitations and Bing

The locally available GoDaddy configuration documents installation,
`npm run build`, and `npm start`; it does not establish a supported, reliable
post-deployment hook. The operator must explicitly run the notification
command after GoDaddy reports a successful deployment and release-specific
verification passes. No external automation or hosting capability is assumed.

Confirm the key URL returns HTTP 200, exact `text/plain` content, and the key
before activation. Bing Webmaster Tools remains owner-managed. This handover
does not access webmaster accounts or submit or resubmit the sitemap.

## Rollback

If deployment verification fails, do not submit and do not advance state. Roll
back using the approved GoDaddy process, then rebuild and verify the actual
production release before the next notification run. Keep the key file if
IndexNow remains in use. If a deployment was verified and a later rollback
occurs, the next dry-run will compare the rolled-back local release with both
the recorded deployment and notification states; inspect that delta before any
approved submission.
