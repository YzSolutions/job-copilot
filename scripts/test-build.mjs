import { rm } from "node:fs/promises";
import { resolve } from "node:path";
import { build } from "esbuild";

const root = resolve(import.meta.dirname, "..");
const outdir = resolve(root, "dist-test");
await rm(outdir, { recursive: true, force: true });
await build({
  entryPoints: [resolve(root, "src/prompts.ts"), resolve(root, "src/docx.ts"), resolve(root, "src/vault.ts"), resolve(root, "src/job.ts"), resolve(root, "src/autofill.ts"), resolve(root, "src/application-guide.ts"), resolve(root, "src/frame-selection.ts"), resolve(root, "src/nano.ts"), resolve(root, "src/app-check.ts"), resolve(root, "src/resume-store.ts")],
  outdir,
  format: "esm",
  platform: "node"
});

