#!/usr/bin/env node
/**
 * Sync the Openfund chart and brand into Open Bot.
 *
 * Open Bot shows exactly the chart Openfund ships (openfi.cloud, Open Trade):
 * the Vela workspace bundle with the Openfund indicators (Open Algo V5,
 * Price Action Concepts, Smart Money Concepts) compiled in, the PineTS worker,
 * the Openfund bridge and Open Oracle adapter, the Openfund mark and the two
 * brand faces (Ubuntu, Dastkhat). Nothing is rebuilt or edited here: files are
 * copied byte for byte from an Openfund checkout and pinned in
 * apps/web/public/assets/openfund/PROVENANCE.json.
 *
 *   OPENFUND_DIR=../openfund node scripts/sync-openfund.mjs   copy + pin
 *   node scripts/sync-openfund.mjs --check                    verify pins (CI)
 */
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const assets = join(root, "apps/web/public/assets");
const provenancePath = join(assets, "openfund/PROVENANCE.json");

/* [source in the Openfund repo, destination under apps/web/public/assets] */
const FILES = [
  ["apps/web-react/public/assets/vela-workspace.global.min.js", "vela-workspace.global.min.js"],
  ["apps/web-react/public/assets/openfund-pine-worker.min.js", "openfund-pine-worker.min.js"],
  ["packages/openfund-gains-adapter/src/gains-adapter.js", "openfund/gains-adapter.js"],
  ["packages/openfund-charts/src/vela-bridge.js", "openfund/vela-bridge.js"],
  ["brand/logos/mark-mint.svg", "mark-mint.svg"],
  ["apps/web-react/public/assets/ubuntu-400.woff2", "ubuntu-400.woff2"],
  ["apps/web-react/public/assets/ubuntu-700.woff2", "ubuntu-700.woff2"],
  ["apps/web-react/public/assets/Ubuntu-LICENSE.txt", "Ubuntu-LICENSE.txt"],
  ["apps/web-react/public/assets/fonts/dastkhat", "fonts/dastkhat"],
  ["apps/web-react/public/assets/notices/Vela-Apache-2.0.txt", "notices/Vela-Apache-2.0.txt"],
  ["apps/web-react/public/assets/notices/Vela-NOTICE.txt", "notices/Vela-NOTICE.txt"],
  ["apps/web-react/public/assets/notices/PineTS-AGPL-3.0.txt", "notices/PineTS-AGPL-3.0.txt"],
  ["apps/web-react/public/assets/notices/Vela-PineTS-AGPL-3.0.txt", "notices/Vela-PineTS-AGPL-3.0.txt"]
];
/* The Pine sources compiled into the bundle, kept readable at the repo root. */
const INDICATORS = ["Open algo v5.pine", "pac v1.pine", "smc-v1.pine", "Overlayslibrary.pine", "sdk.pine", "LICENSE", "README.md"];

const sha256 = (path) => createHash("sha256").update(readFileSync(path)).digest("hex");

function listFiles(path) {
  if (!statSync(path).isDirectory()) return [path];
  return readdirSync(path).flatMap((name) => listFiles(join(path, name)));
}

function pinned() {
  const out = {};
  const targets = [...FILES.map(([, to]) => join(assets, to)), ...INDICATORS.map((name) => join(root, "indicators", name))];
  for (const target of targets) {
    for (const file of listFiles(target)) out[relative(root, file)] = sha256(file);
  }
  return Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)));
}

if (process.argv.includes("--check")) {
  const recorded = JSON.parse(readFileSync(provenancePath, "utf8"));
  const actual = pinned();
  const problems = [];
  for (const [file, hash] of Object.entries(recorded.files)) {
    if (!actual[file]) problems.push(`missing: ${file}`);
    else if (actual[file] !== hash) problems.push(`changed: ${file}`);
  }
  for (const file of Object.keys(actual)) if (!recorded.files[file]) problems.push(`not pinned: ${file}`);
  if (problems.length) {
    console.error(`Openfund assets differ from PROVENANCE.json (re-run the sync):\n  ${problems.join("\n  ")}`);
    process.exit(1);
  }
  console.log(`Openfund assets match ${recorded.repository}@${recorded.commit.slice(0, 12)} (${Object.keys(actual).length} files)`);
  process.exit(0);
}

const openfund = resolve(process.env.OPENFUND_DIR ?? join(root, "../openfund"));
if (!existsSync(join(openfund, "packages/openfund-charts/src/vela-bridge.js"))) {
  console.error(`No Openfund checkout at ${openfund}. Set OPENFUND_DIR (built: the bundles live in apps/web-react/public/assets).`);
  process.exit(1);
}
for (const [from, to] of FILES) {
  const source = join(openfund, from);
  if (!existsSync(source)) {
    console.error(`missing in Openfund checkout: ${from}`);
    process.exit(1);
  }
  mkdirSync(dirname(join(assets, to)), { recursive: true });
  cpSync(source, join(assets, to), { recursive: true });
}
mkdirSync(join(root, "indicators"), { recursive: true });
for (const name of INDICATORS) cpSync(join(openfund, "indicators", name), join(root, "indicators", name));

const git = (...args) => execFileSync("git", ["-C", openfund, ...args], { encoding: "utf8" }).trim();
let commit = "unknown";
let dirty = false;
try {
  commit = git("rev-parse", "HEAD");
  dirty = git("status", "--porcelain", "--", ...FILES.map(([from]) => from), "indicators").length > 0;
} catch {
  /* not a git checkout: the hashes still pin the bytes */
}
const provenance = {
  repository: "github.com/algomanlife/openfund",
  commit,
  dirty,
  syncedAt: new Date().toISOString().slice(0, 10),
  files: pinned()
};
writeFileSync(provenancePath, `${JSON.stringify(provenance, null, 2)}\n`);
console.log(`Synced ${Object.keys(provenance.files).length} files from Openfund ${commit.slice(0, 12)}${dirty ? " (dirty)" : ""}`);
