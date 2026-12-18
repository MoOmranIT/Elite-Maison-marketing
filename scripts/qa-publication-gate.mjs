import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DIST = join(ROOT, "dist");
const { EM } = await import("../src/data/em.js");
const { getCanonicalRoutes, getIndexableRoutes, getRenderableRoutes, isIndexableRoute } =
  await import("../src/lib/route-registry.js");

const cases = getCanonicalRoutes().filter((route) => route.type === "case");
const expectedRoutes = getCanonicalRoutes().length - cases.length;
const originalPublicationApproved = EM.CONFIG.publicationApproved;
const originalAnonymizeCases = EM.CONFIG.anonymizeCases;
let failures = 0;

function assert(condition, label) {
  if (condition) return;
  failures += 1;
  console.error(`FAIL ${label}`);
}

for (const gate of [
  { publicationApproved: false, anonymizeCases: false },
  { publicationApproved: true, anonymizeCases: true }
]) {
  EM.CONFIG.publicationApproved = gate.publicationApproved;
  EM.CONFIG.anonymizeCases = gate.anonymizeCases;
  const indexableIds = new Set(getIndexableRoutes().map((route) => route.id));
  const renderableIds = new Set(getRenderableRoutes().map((route) => route.id));
  assert(getRenderableRoutes().length === expectedRoutes, `renderable-route-count-${JSON.stringify(gate)}`);
  for (const route of cases) {
    assert(!indexableIds.has(route.id), `case-excluded-from-index-${route.id}`);
    assert(!renderableIds.has(route.id), `case-excluded-from-prerender-${route.id}`);
    assert(!isIndexableRoute(route), `case-nonindexable-${route.id}`);
  }
}

EM.CONFIG.publicationApproved = originalPublicationApproved;
EM.CONFIG.anonymizeCases = originalAnonymizeCases;

const caseFixture = join(DIST, "en", "cases", "patchouli", "index.html");
if (!existsSync(caseFixture)) {
  console.error("[qa:publication] FAIL: build dist first; the stale case-page fixture is missing.");
  process.exit(1);
}

const childScript = `
import { createServer } from "node:http";
import { EM } from "./src/data/em.js";

EM.CONFIG.publicationApproved = false;
const probe = createServer();
await new Promise((resolve) => probe.listen(0, "127.0.0.1", resolve));
const port = probe.address().port;
await new Promise((resolve) => probe.close(resolve));
process.env.PORT = String(port);
const { server } = await import("./server.mjs");

for (const path of [
  "/en/cases/patchouli",
  "/ar/cases/patchouli",
  "/en/cases/patchouli/index.html",
  "/ar/cases/patchouli/index.html"
]) {
  const response = await fetch("http://127.0.0.1:" + port + path, { signal: AbortSignal.timeout(3000) });
  const body = await response.text();
  if (response.status !== 404 || /Le Patchouli Café|11 franchise branches/i.test(body)) {
    throw new Error(path + " returned " + response.status + " or exposed case content");
  }
}
console.log("[qa:publication] case routes and direct index.html aliases return 404 in both locales");
server.closeAllConnections();
await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
`;
const child = spawnSync(process.execPath, ["--input-type=module", "-e", childScript], {
  cwd: ROOT,
  encoding: "utf8",
  timeout: 10000
});
if (child.status !== 0) {
  failures += 1;
  console.error(child.stderr || child.stdout || "[qa:publication] server-gate child failed");
}

console.log(`[qa:publication] cases=${cases.length}, hidden in sitemap/render list, stale-page server gate checked`);
if (failures) process.exit(1);
console.log("[qa:publication] PASS");
