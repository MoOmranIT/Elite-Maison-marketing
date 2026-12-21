#!/usr/bin/env node
import assert from "node:assert/strict";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  APPROVED_INITIAL_SITEMAP_SHA256,
  assertExternalStateFile,
  INDEXNOW_ENDPOINT,
  INDEXNOW_HOST,
  INDEXNOW_KEY,
  INDEXNOW_KEY_URL,
  INDEXNOW_ORIGIN,
  MAX_BATCH_SIZE,
  applyAcceptedBatch,
  assertCanonicalUrl,
  chunkUrls,
  compareNotificationState,
  contentFingerprint,
  createManifest,
  createPayload,
  deliverBatches,
  emptyState,
  expectedCanonicalUrls,
  getDefaultStateFile,
  readCurrentInventory,
  readState,
  reconcileProduction,
  run,
  submitBatch,
  verifyProduction,
  writeState
} from "./indexnow.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DIST = join(ROOT, "dist");
const check = (condition, label) => {
  assert.ok(condition, label);
  console.log(`PASS ${label}`);
};
const makeResponse = (status, headers = {}, body = "") => new Response(body, { status, headers });
const pageFile = (url, dist = DIST) => join(dist, new URL(url).pathname.slice(1), "index.html");

function productionFetch(inventory, { mismatchUrl, missingUrl } = {}) {
  const localSitemap = readFileSync(join(DIST, "sitemap.xml"), "utf8");
  let getRequests = 0;
  const fetchImpl = async (input, init = {}) => {
    const url = String(input);
    if (url === INDEXNOW_ENDPOINT) throw new Error("Unexpected submission request in production verification.");
    getRequests += 1;
    if (url === `${INDEXNOW_ORIGIN}/`) {
      return makeResponse(301, { location: `${INDEXNOW_ORIGIN}/en` });
    }
    if (url === INDEXNOW_KEY_URL) {
      return makeResponse(200, { "content-type": "text/plain; charset=utf-8" }, INDEXNOW_KEY);
    }
    if (url === `${INDEXNOW_ORIGIN}/sitemap.xml`) {
      return makeResponse(200, { "content-type": "application/xml" }, localSitemap);
    }
    if (missingUrl === url) return makeResponse(404);
    if (inventory.has(url)) {
      const html = url === mismatchUrl
        ? readFileSync(pageFile(url), "utf8").replace("</body>", "<p>Not deployed</p></body>")
        : readFileSync(pageFile(url), "utf8");
      return makeResponse(200, { "content-type": "text/html; charset=utf-8" }, html);
    }
    return makeResponse(404);
  };
  fetchImpl.getRequests = () => getRequests;
  return fetchImpl;
}

async function main() {
  const expected = expectedCanonicalUrls();
  const inventory = readCurrentInventory();
  check(expected.size === 84 && inventory.size === 84, "approved sitemap and route registry contain 84 canonical URLs");
  check([...inventory.keys()].filter((url) => new URL(url).pathname.startsWith("/ar")).length === 42, "inventory contains 42 Arabic URLs");
  check([...inventory.keys()].filter((url) => new URL(url).pathname.startsWith("/en")).length === 42, "inventory contains 42 English URLs");
  check(![...inventory.keys()].some((url) => new URL(url).pathname === "/"), "root redirect is excluded from canonical inventory");
  check(![...inventory.keys()].some((url) => url.endsWith(`${INDEXNOW_KEY}.txt`)), "verification file is excluded from canonical inventory");
  check(APPROVED_INITIAL_SITEMAP_SHA256 === "4606A3FC82F6A8C9706E005391F223346089ABDE6AF3C473F5A2413397797E1E", "initial activation pins the owner-approved sitemap hash");

  const keyFile = readFileSync(join(ROOT, "public", `${INDEXNOW_KEY}.txt`), "utf8");
  check(keyFile === INDEXNOW_KEY, "public ownership key has exact expected content");
  const urls = [...inventory.keys()];
  const [firstUrl, secondUrl, thirdUrl] = urls;
  const payload = createPayload([firstUrl, firstUrl]);
  check(
    payload.host === INDEXNOW_HOST &&
    payload.key === INDEXNOW_KEY &&
    payload.keyLocation === INDEXNOW_KEY_URL &&
    payload.urlList.length === 1,
    "payload uses official host/key/keyLocation format and deduplicates URLs"
  );
  check(INDEXNOW_ENDPOINT === "https://api.indexnow.org/indexnow", "official IndexNow endpoint configured");
  for (const invalid of [
    "https://example.com/en",
    "http://www.elitemaisonmarketing.com/en",
    "https://localhost/en",
    "https://preview.elitemaisonmarketing.com/en",
    "https://www.elitemaisonmarketing.com/en?x=1",
    "https://www.elitemaisonmarketing.com/en/",
    "https://www.elitemaisonmarketing.com/"
  ]) {
    assert.throws(() => assertCanonicalUrl(invalid, expected), /approved canonical page/);
  }
  check(true, "external, localhost, preview, query, slash, root, and non-canonical URLs are rejected");
  const manyUniqueUrls = Array.from({ length: MAX_BATCH_SIZE + 1 }, (_, index) =>
    `https://www.elitemaisonmarketing.com/en/test-${index}`
  );
  check(chunkUrls(manyUniqueUrls).length === 2, "large URL lists are split at the protocol batch maximum");

  const old = createManifest(new Map([
    [firstUrl, "a".repeat(64)],
    [secondUrl, "b".repeat(64)]
  ]));
  const current = createManifest(new Map([
    [firstUrl, "c".repeat(64)],
    [thirdUrl, "d".repeat(64)]
  ]));
  const previousState = emptyState();
  previousState.production = old;
  previousState.notifications.routes = [{
    url: firstUrl,
    fingerprint: "a".repeat(64),
    status: "active",
    notifiedAt: "2026-01-01T00:00:00.000Z"
  }];
  const reconciled = reconcileProduction(previousState, current, "2026-01-02T00:00:00.000Z");
  const delta = compareNotificationState(reconciled, current);
  check(
    delta.changed.includes(firstUrl) &&
    delta.added.includes(thirdUrl) &&
    delta.removed.includes(secondUrl) &&
    delta.unchanged.length === 0,
    "production/notified comparison detects changed, added, and previously public removed URLs"
  );
  applyAcceptedBatch(reconciled, [firstUrl, thirdUrl], current, "2026-01-02T01:00:00.000Z");
  applyAcceptedBatch(reconciled, [secondUrl], current, "2026-01-02T01:01:00.000Z");
  check(compareNotificationState(reconciled, current).unchanged.length === 2, "accepted active URLs are not repeatedly selected");
  check(compareNotificationState(reconciled, current).removed.length === 0, "accepted removed URL is recorded as a tombstone and not repeated");
  const restored = reconcileProduction(
    reconciled,
    createManifest(new Map([[firstUrl, "c".repeat(64)], [secondUrl, "b".repeat(64)], [thirdUrl, "d".repeat(64)]])),
    "2026-01-03T00:00:00.000Z"
  );
  check(compareNotificationState(restored, restored.production).added.includes(secondUrl), "a previously removed URL is re-notified if it returns");

  check(
    contentFingerprint("<script src='/assets/main-12345678.js'></script><p>A</p>") === contentFingerprint("<script src='/assets/main-abcdefgh.js'></script><p>A</p>"),
    "content fingerprints ignore generated script asset hashes"
  );
  check(contentFingerprint("<p>A</p>") !== contentFingerprint("<p>B</p>"), "content fingerprints detect meaningful page changes");
  const baselineSitemap = readFileSync(join(ROOT, "public", "sitemap.xml"), "utf8");
  const distSitemap = readFileSync(join(DIST, "sitemap.xml"), "utf8");
  check(baselineSitemap === distSitemap, "IndexNow QA confirms byte-identical sitemap without modification");

  const verifiedFetch = productionFetch(inventory);
  await verifyProduction(inventory, { fetchImpl: verifiedFetch });
  check(verifiedFetch.getRequests() === inventory.size + 3, "production gate verifies root, key, sitemap, and every live page body");
  await assert.rejects(
    verifyProduction(inventory, { fetchImpl: productionFetch(inventory, { mismatchUrl: firstUrl }) }),
    /does not match the local release fingerprint/
  );
  check(true, "production gate rejects a live URL that returns 200 with stale release content");
  await assert.rejects(
    verifyProduction(inventory, { fetchImpl: productionFetch(inventory, { missingUrl: firstUrl }) }),
    /HTTP 404/
  );
  check(true, "production gate rejects incomplete deployments with missing pages");

  const temporaryRoot = mkdtempSync(join(tmpdir(), "elite-maison-indexnow-"));
  try {
    assert.throws(() => assertExternalStateFile(join(ROOT, ".qa", "state.json")), /outside the repository/);
    check(true, "persistent state paths inside the repository are rejected");
    check(
      assertExternalStateFile(join(temporaryRoot, "safe", "state.json")) === join(temporaryRoot, "safe", "state.json"),
      "temporary state paths outside the repository are accepted"
    );
    check(
      getDefaultStateFile({ LOCALAPPDATA: "C:\\Users\\Owner\\AppData\\Local" }, "win32", "C:\\Users\\Owner") ===
        join("C:\\Users\\Owner\\AppData\\Local", "EliteMaisonMarketing", "IndexNow", "state.json"),
      "Windows default state path is persistent and outside the worktree"
    );
    const corruptStateFile = join(temporaryRoot, "corrupt", "state.json");
    mkdirSync(dirname(corruptStateFile), { recursive: true });
    writeFileSync(corruptStateFile, "{broken", "utf8");
    assert.throws(() => readState(corruptStateFile), /Cannot parse IndexNow state/);
    check(true, "corrupt persistent state fails closed instead of resetting silently");
    const dryRunStateFile = join(temporaryRoot, "dry-run", "state.json");
    let dryRunRequests = 0;
    const dryRunResult = await run({ initial: true, dryRun: true }, {
      stateFile: dryRunStateFile,
      readInventory: () => inventory,
      fetchImpl: async () => {
        dryRunRequests += 1;
        throw new Error("Dry run attempted network access.");
      }
    });
    check(dryRunResult.selected.length === 84 && dryRunRequests === 0, "initial dry-run previews exactly 84 URLs with zero outbound requests");
    check(!existsSync(dryRunStateFile), "dry-run does not create or advance persistent state");

    const initialStateFile = join(temporaryRoot, "initial", "state.json");
    const productionGet = productionFetch(inventory);
    let postCount = 0;
    const initialFetch = async (input, init = {}) => {
      if (String(input) === INDEXNOW_ENDPOINT) {
        postCount += 1;
        return makeResponse(202);
      }
      return productionGet(input, init);
    };
    const initialResult = await run({ initial: true, confirm: "PRODUCTION" }, {
      stateFile: initialStateFile,
      readInventory: () => inventory,
      fetchImpl: initialFetch,
      wait: async () => {}
    });
    const initialState = readState(initialStateFile);
    check(initialResult.selected.length === 84 && postCount === 1, "initial real-flow test submits one mocked 84-URL batch after exact production verification");
    check(initialState.production.routes.length === 84, "verified production deployment manifest is persisted separately");
    check(
      initialState.notifications.routes.length === 84 &&
      initialState.notifications.routes.every((route) => route.status === "active"),
      "successfully notified URL state records only accepted URLs"
    );

    const beforeDryRun = readFileSync(initialStateFile, "utf8");
    let changedDryRunRequests = 0;
    const changedDryRun = await run({ changed: true, dryRun: true }, {
      stateFile: initialStateFile,
      readInventory: () => inventory,
      fetchImpl: async () => {
        changedDryRunRequests += 1;
        throw new Error("Dry run attempted network access.");
      }
    });
    check(changedDryRun.selected.length === 0 && changedDryRunRequests === 0, "unchanged pages are not re-submitted in incremental dry-run");
    check(readFileSync(initialStateFile, "utf8") === beforeDryRun, "incremental dry-run does not advance either persistent baseline");

    const changedInventory = new Map(inventory);
    changedInventory.set(firstUrl, "f".repeat(64));
    let staleReleasePosts = 0;
    const staleProductionGet = productionFetch(inventory);
    const staleReleaseFetch = async (input, init = {}) => {
      if (String(input) === INDEXNOW_ENDPOINT) {
        staleReleasePosts += 1;
        return makeResponse(202);
      }
      return staleProductionGet(input, init);
    };
    await assert.rejects(run({ changed: true, confirm: "PRODUCTION" }, {
      stateFile: initialStateFile,
      readInventory: () => changedInventory,
      fetchImpl: staleReleaseFetch,
      wait: async () => {}
    }), /does not match the local release fingerprint/);
    check(staleReleasePosts === 0, "undeployed local content is rejected before any submission");
    check(readFileSync(initialStateFile, "utf8") === beforeDryRun, "failed release verification advances neither deployment nor notification state");

    const partialStateFile = join(temporaryRoot, "partial", "state.json");
    const partialCurrent = new Map([[firstUrl, "a".repeat(64)], [secondUrl, "b".repeat(64)]]);
    const partialManifest = createManifest(partialCurrent);
    const partialState = emptyState();
    partialState.production = partialManifest;
    writeState(partialStateFile, partialState);
    const partialPayloads = [
      createPayload([firstUrl], expected),
      createPayload([secondUrl], expected)
    ];
    let partialAttempts = 0;
    await assert.rejects(deliverBatches(partialPayloads, partialState, partialManifest, partialStateFile, {
      fetchImpl: async () => (++partialAttempts === 1 ? makeResponse(202) : makeResponse(400, {}, "permanent")),
      wait: async () => {}
    }), /HTTP 400/);
    const afterPartialFailure = readState(partialStateFile);
    check(afterPartialFailure.notifications.routes.length === 1, "partial batch failure persists only the accepted first batch");
    check(compareNotificationState(afterPartialFailure, partialManifest).added[0] === secondUrl, "failed batch remains eligible for retry");
    await deliverBatches([partialPayloads[1]], afterPartialFailure, partialManifest, partialStateFile, {
      fetchImpl: async () => makeResponse(202),
      wait: async () => {}
    });
    check(compareNotificationState(readState(partialStateFile), partialManifest).unchanged.length === 2, "retry records the remaining accepted batch without repeating the first");

    const restrictedDir = join(temporaryRoot, "restricted");
    const restrictedUrls = urls.filter((url) => !new URL(url).pathname.includes("/cases/"));
    for (const url of restrictedUrls) {
      const source = pageFile(url);
      const destination = pageFile(url, restrictedDir);
      mkdirSync(dirname(destination), { recursive: true });
      copyFileSync(source, destination);
    }
    writeFileSync(
      join(restrictedDir, "sitemap.xml"),
      `<urlset>${restrictedUrls.map((url) => `<url><loc>${url}</loc></url>`).join("")}</urlset>`,
      "utf8"
    );
    const restrictedInventory = readCurrentInventory({ distDir: restrictedDir });
    const restrictedManifest = createManifest(restrictedInventory);
    const restrictedPayload = createPayload([...restrictedInventory.keys()], new Set(restrictedInventory.keys()));
    check(restrictedInventory.size === 74, "restricted publication inventory contains 74 URLs");
    check(
      !JSON.stringify(restrictedManifest).includes("/cases/") &&
      !JSON.stringify(restrictedPayload).includes("/cases/"),
      "restricted case routes and content are excluded from manifests and payloads"
    );
  } finally {
    rmSync(temporaryRoot, { recursive: true, force: true });
  }

  const accepted200 = await submitBatch(payload, { fetchImpl: async (url, init) => {
    check(url === INDEXNOW_ENDPOINT && init.method === "POST", "submission uses official endpoint and POST");
    check(JSON.parse(init.body).urlList[0] === firstUrl, "submission body contains canonical URL list");
    return makeResponse(200);
  } });
  check(accepted200.accepted && accepted200.status === 200, "HTTP 200 is accepted");
  const accepted202 = await submitBatch(payload, { fetchImpl: async () => makeResponse(202) });
  check(accepted202.accepted && accepted202.status === 202, "HTTP 202 is accepted");

  for (const status of [400, 403, 422]) {
    let attempts = 0;
    await assert.rejects(submitBatch(payload, {
      fetchImpl: async () => {
        attempts += 1;
        return makeResponse(status, {}, "permanent");
      },
      wait: async () => {}
    }), new RegExp(`HTTP ${status}`));
    check(attempts === 1, `HTTP ${status} is permanent and is not retried`);
  }

  let serverAttempts = 0;
  const retried = await submitBatch(payload, {
    fetchImpl: async () => (++serverAttempts === 1 ? makeResponse(503) : makeResponse(202)),
    wait: async () => {}
  });
  check(retried.accepted && serverAttempts === 2, "transient server failure is retried and accepted");

  let retryAfterCalls = 0;
  let retryAfterDelay = -1;
  const throttled = await submitBatch(payload, {
    fetchImpl: async () => (++retryAfterCalls === 1 ? makeResponse(429, { "Retry-After": "0" }) : makeResponse(202)),
    wait: async (delay) => { retryAfterDelay = delay; }
  });
  check(throttled.accepted && retryAfterDelay === 0, "HTTP 429 honors Retry-After");

  console.log(`qa:indexnow: PASS (${inventory.size} approved URLs; temporary state and mocked network only)`);
}

main().catch((error) => {
  console.error(`qa:indexnow: FAIL — ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
