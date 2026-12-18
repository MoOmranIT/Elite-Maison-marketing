import { spawn } from "node:child_process";

const technicalChecks = [
  ["typecheck", ["run", "typecheck"]],
  ["copy integrity", ["run", "qa:copy"]],
  ["inquiry contract", ["run", "qa:inquiry"]],
  ["production build", ["run", "build"]],
  ["SEO audit", ["run", "qa:seo"]],
  ["browser/accessibility QA", ["run", "qa"]],
  ["Node hosting HTTP QA", ["run", "qa:hosting"]],
  ["dependency audit", ["audit", "--omit=optional", "--audit-level=moderate"]]
];

function spawnNpm(args) {
  if (process.platform === "win32") {
    return spawn("cmd.exe", ["/d", "/s", "/c", "npm", ...args], {
      stdio: "inherit",
      shell: false,
      env: process.env,
      cwd: process.cwd()
    });
  }
  return spawn("npm", args, {
    stdio: "inherit",
    shell: false,
    env: process.env,
    cwd: process.cwd()
  });
}

function run(args) {
  return new Promise((resolve) => {
    const child = spawnNpm(args);
    child.on("error", (err) => {
      console.error(`[qa:release] spawn error: ${err.message}`);
      resolve(1);
    });
    child.on("close", (code) => resolve(code ?? 1));
  });
}

let technicalFailure = false;
for (const [label, args] of technicalChecks) {
  const code = await run(args);
  console.log(`[qa:release] ${label}: ${code === 0 ? "PASS" : "FAIL"}`);
  if (code !== 0) technicalFailure = true;
}

console.log("[qa:release] governance: check:release sees the approved production environment");
const governanceCode = await run(["run", "check:release"]);

if (governanceCode === 0) {
  console.log("[qa:release] governance: PASS (release gate satisfied)");
} else if (governanceCode === 2) {
  console.log("[qa:release] governance: OPEN (EM_RELEASE_APPROVED not set in this environment)");
} else {
  console.log(`[qa:release] governance: FAIL (unexpected check:release failure — exit ${governanceCode})`);
  technicalFailure = true;
}

if (technicalFailure) {
  console.error("\n[qa:release] FAIL — one or more checks failed.");
  process.exitCode = 1;
} else {
  console.log("\n[qa:release] PASS — all technical checks passed.");
}