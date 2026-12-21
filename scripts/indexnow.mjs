#!/usr/bin/env node
import { createHash, randomUUID } from "node:crypto";
import {
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  renameSync,
  unlinkSync,
  writeFileSync
} from "node:fs";
import { homedir } from "node:os";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { getIndexableRoutes } from "../src/lib/route-registry.js";

export const INDEXNOW_HOST = "www.elitemaisonmarketing.com";
export const INDEXNOW_KEY = "f965b03c7e034760825d8b15ee12ab11";
export const INDEXNOW_KEY_URL = `https://${INDEXNOW_HOST}/${INDEXNOW_KEY}.txt`;
export const INDEXNOW_ENDPOINT = "https://api.indexnow.org/indexnow";
export const INDEXNOW_ORIGIN = `https://${INDEXNOW_HOST}`;
export const MAX_BATCH_SIZE = 10_000;
export const APPROVED_INITIAL_SITEMAP_SHA256 = "4606A3FC82F6A8C9706E005391F223346089ABDE6AF3C473F5A2413397797E1E";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DIST = join(ROOT, "dist");
const STATE_VERSION = 1;
const INITIAL_RELEASE = "598882bf76d7d79c8a6fe6ff0a57f2116edf4731";

function hash(value) {
  return createHash("sha256").update(value).digest("hex");
}

function pageUrl(routePath, lang) {
  return `${INDEXNOW_ORIGIN}/${lang}${routePath === "/" ? "" : routePath}`;
}

function pageFile(url, distDir = DIST) {
  const parsed = new URL(url);
  return join(distDir, parsed.pathname.slice(1), "index.html");
}

export function getDefaultStateFile(env = process.env, platform = process.platform, home = homedir()) {
  if (env.EM_INDEXNOW_STATE_DIR) {
    return join(resolve(env.EM_INDEXNOW_STATE_DIR), "state.json");
  }
  if (platform === "win32") {
    const localAppData = env.LOCALAPPDATA || join(home, "AppData", "Local");
    return join(localAppData, "EliteMaisonMarketing", "IndexNow", "state.json");
  }
  const stateHome = env.XDG_STATE_HOME || join(home, ".local", "state");
  return join(stateHome, "elite-maison-marketing", "indexnow", "state.json");
}

export function assertExternalStateFile(stateFile) {
  const target = resolve(stateFile);
  const fromRoot = relative(ROOT, target);
  if (
    !fromRoot ||
    (fromRoot !== ".." && !fromRoot.startsWith(`..${sep}`) && !isAbsolute(fromRoot))
  ) {
    throw new Error("IndexNow persistent state must be stored outside the repository and deployment directory.");
  }
  return target;
}

function isCanonicalHostUrl(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  return url.protocol === "https:" &&
    url.hostname === INDEXNOW_HOST &&
    !url.port &&
    !url.username &&
    !url.password &&
    !url.search &&
    !url.hash &&
    /^\/(?:ar|en)(?:\/[a-z0-9-]+)*$/.test(url.pathname) &&
    !url.pathname.endsWith("/") &&
    url.href === value;
}

export function expectedCanonicalUrls() {
  return new Set(getIndexableRoutes().flatMap((route) =>
    ["ar", "en"].map((lang) => pageUrl(route.path, lang))
  ));
}

export function assertCanonicalUrl(value, allowedUrls) {
  if (!isCanonicalHostUrl(value) || !allowedUrls.has(value)) {
    throw new Error(`URL is not an approved canonical page: ${value}`);
  }
  return value;
}

function validateRouteRecords(routes, label) {
  if (!Array.isArray(routes)) throw new Error(`${label} routes must be an array.`);
  const seen = new Set();
  for (const route of routes) {
    if (
      typeof route?.url !== "string" ||
      !isCanonicalHostUrl(route.url) ||
      typeof route?.fingerprint !== "string" ||
      !/^[a-f0-9]{64}$/.test(route.fingerprint) ||
      seen.has(route.url)
    ) {
      throw new Error(`${label} contains an invalid or duplicate published URL record.`);
    }
    seen.add(route.url);
  }
  return routes;
}

export function validateManifest(manifest) {
  if (
    manifest?.version !== STATE_VERSION ||
    manifest.host !== INDEXNOW_HOST ||
    typeof manifest.release !== "string" ||
    !manifest.release ||
    !Array.isArray(manifest.routes)
  ) {
    throw new Error("Production deployment manifest is invalid or belongs to a different host.");
  }
  validateRouteRecords(manifest.routes, "Production deployment manifest");
  return manifest;
}

export function validateState(state) {
  if (
    state?.version !== STATE_VERSION ||
    state.host !== INDEXNOW_HOST ||
    !(
      state.production === null ||
      state.production === undefined ||
      typeof state.production === "object"
    ) ||
    !state.notifications ||
    !Array.isArray(state.notifications.routes) ||
    !Array.isArray(state.notifications.pendingRemovals)
  ) {
    throw new Error("IndexNow state is corrupt or uses an unsupported version; restore a trusted backup.");
  }
  if (state.production) validateManifest(state.production);
  const seenNotifications = new Set();
  for (const route of state.notifications.routes) {
    if (
      !isCanonicalHostUrl(route?.url) ||
      !/^[a-f0-9]{64}$/.test(route?.fingerprint || "") ||
      !["active", "removed"].includes(route?.status) ||
      typeof route?.notifiedAt !== "string" ||
      seenNotifications.has(route.url)
    ) {
      throw new Error("IndexNow notification state is corrupt; restore a trusted backup.");
    }
    seenNotifications.add(route.url);
  }
  const seenRemovals = new Set();
  for (const route of state.notifications.pendingRemovals) {
    if (
      !isCanonicalHostUrl(route?.url) ||
      !/^[a-f0-9]{64}$/.test(route?.fingerprint || "") ||
      seenRemovals.has(route.url)
    ) {
      throw new Error("IndexNow pending-removal state is corrupt; restore a trusted backup.");
    }
    seenRemovals.add(route.url);
  }
  return state;
}

export function readState(stateFile) {
  if (!existsSync(stateFile)) return null;
  let state;
  try {
    state = JSON.parse(readFileSync(stateFile, "utf8"));
  } catch (error) {
    throw new Error(`Cannot parse IndexNow state at ${stateFile}: ${error instanceof Error ? error.message : String(error)}. Restore a trusted backup.`);
  }
  return validateState(state);
}

export function writeState(stateFile, state) {
  validateState(state);
  mkdirSync(dirname(stateFile), { recursive: true });
  const temporary = `${stateFile}.${process.pid}.${randomUUID()}.tmp`;
  try {
    writeFileSync(temporary, `${JSON.stringify(state, null, 2)}\n`, { encoding: "utf8", flag: "wx" });
    renameSync(temporary, stateFile);
  } catch (error) {
    if (existsSync(temporary)) unlinkSync(temporary);
    throw error;
  }
}

function acquireStateLock(stateFile) {
  mkdirSync(dirname(stateFile), { recursive: true });
  const lockFile = `${stateFile}.lock`;
  let descriptor;
  try {
    descriptor = openSync(lockFile, "wx");
    writeFileSync(descriptor, `${process.pid}\n`);
  } catch (error) {
    if (descriptor !== undefined) closeSync(descriptor);
    if (error?.code === "EEXIST") {
      throw new Error(`Another IndexNow operation holds ${lockFile}; verify it is not running before clearing a stale lock.`);
    }
    throw error;
  }
  return () => {
    closeSync(descriptor);
    unlinkSync(lockFile);
  };
}

export function contentFingerprint(html) {
  const stableHtml = html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<script\b(?=[^>]*\bsrc=)[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<link\b(?=[^>]*\bhref=["']\/assets\/)[^>]*>/gi, "")
    .replace(/\s(?:crossorigin|integrity)="[^"]*"/gi, "")
    .replace(/\s+/g, " ")
    .trim();
  return hash(stableHtml);
}

function publicPageHtml(url, distDir = DIST) {
  const file = pageFile(url, distDir);
  if (!existsSync(file)) throw new Error(`Canonical page output is missing: ${url}`);
  const html = readFileSync(file, "utf8");
  const escapedUrl = url.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (!new RegExp(`<link rel="canonical" href="${escapedUrl}"`).test(html)) {
    throw new Error(`Canonical page HTML has a mismatched canonical: ${url}`);
  }
  if (!/<meta name="robots" content="index, follow"/i.test(html)) {
    throw new Error(`Canonical page is not indexable in the current build: ${url}`);
  }
  return html;
}

export function readCurrentInventory({ distDir = DIST, sitemapPath = join(distDir, "sitemap.xml") } = {}) {
  if (!existsSync(sitemapPath)) throw new Error(`Generated sitemap is missing: ${sitemapPath}`);
  const sitemap = readFileSync(sitemapPath, "utf8");
  const entries = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
  if (!entries.length || new Set(entries).size !== entries.length) {
    throw new Error("Generated sitemap has no URLs or contains duplicate URLs.");
  }
  const eligible = expectedCanonicalUrls();
  const routes = new Map();
  for (const rawUrl of entries) {
    const url = assertCanonicalUrl(rawUrl, eligible);
    const html = publicPageHtml(url, distDir);
    routes.set(url, contentFingerprint(html));
  }
  return routes;
}

export function createManifest(routes, release) {
  const entries = [...routes.entries()].sort(([left], [right]) => left.localeCompare(right));
  const contentRelease = `sha256:${hash(JSON.stringify(entries))}`;
  return {
    version: STATE_VERSION,
    host: INDEXNOW_HOST,
    release: release || process.env.EM_RELEASE_COMMIT || contentRelease,
    routes: entries.map(([url, fingerprint]) => ({ url, fingerprint }))
  };
}

export function chunkUrls(urls, batchSize = MAX_BATCH_SIZE) {
  if (!Number.isInteger(batchSize) || batchSize < 1 || batchSize > MAX_BATCH_SIZE) {
    throw new Error(`batchSize must be between 1 and ${MAX_BATCH_SIZE}`);
  }
  const unique = [...new Set(urls)];
  const batches = [];
  for (let offset = 0; offset < unique.length; offset += batchSize) {
    batches.push(unique.slice(offset, offset + batchSize));
  }
  return batches;
}

export function createPayload(urlList, allowedUrls = expectedCanonicalUrls()) {
  const unique = [...new Set(urlList)];
  if (!unique.length || unique.length > MAX_BATCH_SIZE) {
    throw new Error(`IndexNow batches must contain between 1 and ${MAX_BATCH_SIZE} URLs.`);
  }
  const validated = unique.map((url) => assertCanonicalUrl(url, allowedUrls));
  return {
    host: INDEXNOW_HOST,
    key: INDEXNOW_KEY,
    keyLocation: INDEXNOW_KEY_URL,
    urlList: validated
  };
}

function retryDelay(response, attempt) {
  const retryAfter = response.headers.get("retry-after");
  if (retryAfter) {
    const seconds = Number(retryAfter);
    const dateDelay = Number.isFinite(seconds)
      ? seconds * 1000
      : Math.max(0, Date.parse(retryAfter) - Date.now());
    if (Number.isFinite(dateDelay) && dateDelay > 60_000) {
      throw new Error(`IndexNow Retry-After exceeds the 60-second retry window (${retryAfter}).`);
    }
    if (Number.isFinite(dateDelay)) return dateDelay;
  }
  return Math.min(1_000 * (2 ** attempt), 8_000);
}

export async function submitBatch(payload, {
  fetchImpl = fetch,
  wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds)),
  maxRetries = 3
} = {}) {
  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    const response = await fetchImpl(INDEXNOW_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify(payload),
      redirect: "manual"
    });
    if (response.status === 200 || response.status === 202) {
      return { accepted: true, status: response.status };
    }

    const transient = response.status === 429 || response.status >= 500;
    if (!transient || attempt === maxRetries) {
      const body = (await response.text()).slice(0, 500);
      throw new Error(`IndexNow submission failed with HTTP ${response.status}${body ? `: ${body}` : ""}`);
    }
    await wait(retryDelay(response, attempt));
  }
  throw new Error("IndexNow submission failed after bounded retries.");
}

function routeMap(manifest) {
  return new Map((manifest?.routes || []).map(({ url, fingerprint }) => [url, fingerprint]));
}

export function emptyState() {
  return {
    version: STATE_VERSION,
    host: INDEXNOW_HOST,
    production: null,
    notifications: {
      routes: [],
      pendingRemovals: []
    }
  };
}

export function reconcileProduction(state, currentManifest, verifiedAt = new Date().toISOString()) {
  const next = structuredClone(state);
  const currentRoutes = routeMap(currentManifest);
  const pendingRemovals = new Map(
    next.notifications.pendingRemovals.map((route) => [route.url, route.fingerprint])
  );
  const previouslyPublic = new Map(routeMap(next.production));
  for (const route of next.notifications.routes) {
    if (route.status === "active") previouslyPublic.set(route.url, route.fingerprint);
  }
  for (const [url, fingerprint] of previouslyPublic) {
    if (!currentRoutes.has(url)) pendingRemovals.set(url, fingerprint);
  }
  for (const url of currentRoutes.keys()) pendingRemovals.delete(url);

  next.production = { ...currentManifest, verifiedAt };
  next.notifications.pendingRemovals = [...pendingRemovals.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([url, fingerprint]) => ({ url, fingerprint }));
  return validateState(next);
}

export function compareNotificationState(state, currentManifest) {
  const current = routeMap(currentManifest);
  const notified = new Map(state.notifications.routes.map((route) => [route.url, route]));
  const added = [];
  const changed = [];
  const unchanged = [];
  for (const [url, fingerprint] of current) {
    const prior = notified.get(url);
    if (!prior || prior.status === "removed") added.push(url);
    else if (prior.fingerprint !== fingerprint) changed.push(url);
    else unchanged.push(url);
  }
  const removed = state.notifications.pendingRemovals
    .filter(({ url, fingerprint }) => {
      const prior = notified.get(url);
      return !prior || prior.status !== "removed" || prior.fingerprint !== fingerprint;
    })
    .map(({ url }) => url);
  return { added, changed, unchanged, removed };
}

export function applyAcceptedBatch(state, urls, currentManifest, notifiedAt = new Date().toISOString()) {
  const current = routeMap(currentManifest);
  const notifications = new Map(state.notifications.routes.map((route) => [route.url, route]));
  const removals = new Map(state.notifications.pendingRemovals.map((route) => [route.url, route]));
  for (const url of urls) {
    if (current.has(url)) {
      notifications.set(url, {
        url,
        fingerprint: current.get(url),
        status: "active",
        notifiedAt
      });
      removals.delete(url);
    } else {
      const removed = removals.get(url);
      if (!removed) throw new Error(`Accepted removed URL has no verified public-removal record: ${url}`);
      notifications.set(url, {
        url,
        fingerprint: removed.fingerprint,
        status: "removed",
        notifiedAt
      });
      removals.delete(url);
    }
  }
  state.notifications.routes = [...notifications.values()].sort((left, right) => left.url.localeCompare(right.url));
  state.notifications.pendingRemovals = [...removals.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([url, route]) => ({ url, fingerprint: route.fingerprint }));
  return validateState(state);
}

function allowedStateUrls(state, currentManifest) {
  return new Set([
    ...routeMap(currentManifest).keys(),
    ...routeMap(state?.production).keys(),
    ...(state?.notifications.routes || []).map(({ url }) => url),
    ...(state?.notifications.pendingRemovals || []).map(({ url }) => url)
  ]);
}

function initialSitemapMatches(distDir = DIST) {
  const generated = readFileSync(join(distDir, "sitemap.xml"), "utf8");
  const approved = readFileSync(join(ROOT, "public", "sitemap.xml"), "utf8");
  return generated === approved &&
    hash(generated).toUpperCase() === APPROVED_INITIAL_SITEMAP_SHA256;
}

async function fetchChecked(url, fetchImpl) {
  return fetchImpl(url, {
    redirect: "manual",
    headers: { "User-Agent": "EliteMaison-IndexNow/1.0" }
  });
}

export async function verifyProduction(currentRoutes, {
  fetchImpl = fetch,
  distDir = DIST
} = {}) {
  const root = await fetchChecked(`${INDEXNOW_ORIGIN}/`, fetchImpl);
  const rootLocation = root.headers.get("location");
  if (root.status !== 301 || rootLocation !== `${INDEXNOW_ORIGIN}/en`) {
    throw new Error(`Production root redirect is not ready (HTTP ${root.status}, Location=${rootLocation || "missing"}).`);
  }

  const key = await fetchChecked(INDEXNOW_KEY_URL, fetchImpl);
  const keyBody = await key.text();
  if (key.status !== 200 || !key.headers.get("content-type")?.startsWith("text/plain") || keyBody !== INDEXNOW_KEY) {
    throw new Error("Production IndexNow key file is missing, incorrect, or not served as exact plain text.");
  }

  const sitemapResponse = await fetchChecked(`${INDEXNOW_ORIGIN}/sitemap.xml`, fetchImpl);
  const localSitemap = readFileSync(join(distDir, "sitemap.xml"), "utf8");
  if (sitemapResponse.status !== 200 || (await sitemapResponse.text()) !== localSitemap) {
    throw new Error("Deployed sitemap does not exactly match the locally verified production sitemap.");
  }

  const urls = [...currentRoutes.keys()];
  const concurrency = 8;
  for (let offset = 0; offset < urls.length; offset += concurrency) {
    const batch = urls.slice(offset, offset + concurrency);
    const responses = await Promise.all(batch.map(async (url) => {
      const response = await fetchChecked(url, fetchImpl);
      if (response.status !== 200) {
        throw new Error(`Production canonical URL is not ready: ${url} (HTTP ${response.status}).`);
      }
      const html = await response.text();
      const deployedFingerprint = contentFingerprint(html);
      if (deployedFingerprint !== currentRoutes.get(url)) {
        throw new Error(`Production page does not match the local release fingerprint: ${url}.`);
      }
      return url;
    }));
    if (responses.length !== batch.length) {
      throw new Error("Production verification did not complete every canonical URL.");
    }
  }
}

function optionsMode(options) {
  const modes = Number(Boolean(options.initial)) +
    Number(Boolean(options.changed)) +
    Number(Boolean(options.urls?.length));
  if (modes !== 1) {
    throw new Error("Choose exactly one of --initial, --changed, or --urls=<canonical-url,...>.");
  }
  return options.initial ? "initial" : options.changed ? "changed" : "urls";
}

function selectedForMode(mode, options, state, currentManifest) {
  if (mode === "initial") return [...routeMap(currentManifest).keys()];
  if (mode === "changed") {
    const comparison = compareNotificationState(state, currentManifest);
    console.log(`Release comparison: added=${comparison.added.length}, changed=${comparison.changed.length}, unchanged=${comparison.unchanged.length}, removed=${comparison.removed.length}`);
    return [...comparison.added, ...comparison.changed, ...comparison.removed];
  }
  const allowed = allowedStateUrls(state, currentManifest);
  return options.urls.map((url) => assertCanonicalUrl(url, allowed));
}

function logBatches(selected, currentManifest, state, batchSize) {
  const allowed = allowedStateUrls(state, currentManifest);
  const batches = chunkUrls(selected, batchSize);
  const payloads = batches.map((urls) => createPayload(urls, allowed));
  for (const [index, payload] of payloads.entries()) {
    console.log(`Batch ${index + 1}/${payloads.length}: ${JSON.stringify(payload)}`);
  }
  return payloads;
}

export async function deliverBatches(payloads, state, currentManifest, stateFile, {
  fetchImpl = fetch,
  wait,
  maxRetries
} = {}) {
  for (const payload of payloads) {
    const result = await submitBatch(payload, { fetchImpl, wait, maxRetries });
    applyAcceptedBatch(state, payload.urlList, currentManifest);
    writeState(stateFile, state);
    console.log(`IndexNow accepted batch (${result.status}); accepted URL state saved. Acceptance is not proof of indexing.`);
  }
}

export async function run(options, dependencies = {}) {
  const mode = optionsMode(options);
  const stateFile = assertExternalStateFile(dependencies.stateFile ||
    (options.stateDir ? join(resolve(options.stateDir), "state.json") : getDefaultStateFile()));
  const readInventory = dependencies.readInventory || readCurrentInventory;
  const currentRoutes = readInventory();
  const currentManifest = createManifest(currentRoutes);
  const dryRun = Boolean(options.dryRun);

  if (dryRun) {
    const state = readState(stateFile);
    if (mode === "initial" && state) {
      throw new Error("Initial activation requires empty state; use --changed to resume or inspect the existing notification ledger.");
    }
    if (mode !== "initial" && mode !== "urls" && !state?.production) {
      throw new Error(`No verified production state at ${stateFile}; initialize only after production verification.`);
    }
    if (mode === "urls" && !state && !options.urls.every((url) => currentRoutes.has(url))) {
      throw new Error("Explicit dry-run may use only current canonical URLs until verified state exists.");
    }
    const projectedState = mode === "initial"
      ? emptyState()
      : reconcileProduction(state || emptyState(), currentManifest);
    const selected = selectedForMode(mode, options, projectedState, currentManifest);
    if (mode === "initial" && currentRoutes.size !== 84) {
      throw new Error(`Initial activation must target exactly 84 approved URLs; found ${currentRoutes.size}.`);
    }
    const payloads = logBatches(selected, currentManifest, projectedState, dependencies.batchSize || MAX_BATCH_SIZE);
    console.log(`Dry run complete; ${payloads.length} batch(es) previewed. No network request or state write was made.`);
    return { submitted: false, selected, stateFile };
  }

  if (options.confirm !== "PRODUCTION") {
    throw new Error("Real submissions require the explicit --confirm=PRODUCTION option.");
  }

  const releaseLock = acquireStateLock(stateFile);
  try {
    let state = readState(stateFile);
    if (mode === "initial") {
      if (state) throw new Error(`Initial activation requires an empty state store: ${stateFile}`);
      if (currentRoutes.size !== 84 || !initialSitemapMatches()) {
        throw new Error("Initial activation requires the approved 84-page release and byte-identical baseline sitemap.");
      }
      await (dependencies.verifyProduction || verifyProduction)(currentRoutes, {
        fetchImpl: dependencies.fetchImpl || fetch,
        distDir: dependencies.distDir || DIST
      });
      state = emptyState();
      state.production = { ...currentManifest, verifiedAt: new Date().toISOString() };
      writeState(stateFile, state);
    } else {
      if (!state?.production) {
        throw new Error(`No verified production state at ${stateFile}; use approved initial activation only after deployment verification.`);
      }
      await (dependencies.verifyProduction || verifyProduction)(currentRoutes, {
        fetchImpl: dependencies.fetchImpl || fetch,
        distDir: dependencies.distDir || DIST
      });
      state = reconcileProduction(state, currentManifest);
      writeState(stateFile, state);
    }

    const selected = selectedForMode(mode, options, state, currentManifest);
    if (!selected.length) {
      console.log("No URLs require notification.");
      return { submitted: false, selected, stateFile };
    }
    const payloads = logBatches(selected, currentManifest, state, dependencies.batchSize || MAX_BATCH_SIZE);
    await deliverBatches(payloads, state, currentManifest, stateFile, {
      fetchImpl: dependencies.fetchImpl || fetch,
      wait: dependencies.wait,
      maxRetries: dependencies.maxRetries
    });
    return { submitted: true, selected, stateFile };
  } finally {
    releaseLock();
  }
}

export function argsFrom(argv) {
  const options = { urls: [] };
  for (const arg of argv) {
    if (arg === "--dry-run") options.dryRun = true;
    else if (arg === "--initial" || arg === "--sitemap-wide") options.initial = true;
    else if (arg === "--changed") options.changed = true;
    else if (arg === "--confirm=PRODUCTION") options.confirm = "PRODUCTION";
    else if (arg.startsWith("--state-dir=")) options.stateDir = arg.slice("--state-dir=".length);
    else if (arg.startsWith("--urls=")) options.urls.push(...arg.slice("--urls=".length).split(",").filter(Boolean));
    else throw new Error(`Unknown IndexNow argument: ${arg}`);
  }
  return options;
}

const invokedPath = process.argv[1] ? resolve(process.argv[1]) : "";
if (invokedPath && import.meta.url === pathToFileURL(invokedPath).href) {
  try {
    await run(argsFrom(process.argv.slice(2)));
  } catch (error) {
    console.error(`[indexnow] ERROR: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  }
}
