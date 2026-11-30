import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { strFromU8, unzipSync } from "fflate";

const root = resolve(import.meta.dirname, "..");
const packageJson = JSON.parse(await readFile(resolve(root, "package.json"), "utf8"));
const release = resolve(root, "release");
const publicZip = resolve(release, `${packageJson.name}-${packageJson.version}.zip`);
const judgeZip = resolve(release, `${packageJson.name}-${packageJson.version}-private-judge.zip`);
const run = (...args) => execFileSync(process.execPath, args, { cwd: root, env: process.env, stdio: "inherit" });

if (!process.env.JOB_COPILOT_APP_CHECK_DEBUG_TOKEN) {
  throw new Error("JOB_COPILOT_APP_CHECK_DEBUG_TOKEN is required to build the paired public and private judge release.");
}

run("scripts/build.mjs");
run("scripts/package.mjs");
run("scripts/build.mjs", "--judge");
run("scripts/package.mjs");

const publicFiles = unzipSync(new Uint8Array(await readFile(publicZip)));
const judgeFiles = unzipSync(new Uint8Array(await readFile(judgeZip)));
for (const name of ["panel.html", "panel.css", "background.js", "judge-demo.html", "judge-demo.js"]) {
  if (strFromU8(publicFiles[name]) !== strFromU8(judgeFiles[name])) {
    throw new Error(`${name} differs between public and private judge packages.`);
  }
}

run("scripts/build.mjs");
console.log("Built matching public and private judge packages from the same source. dist/ contains the public build.");
