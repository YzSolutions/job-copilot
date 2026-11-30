import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const demo = await readFile(new URL("../src/judge-demo.html", import.meta.url), "utf8");
const demoScript = await readFile(new URL("../src/judge-demo.ts", import.meta.url), "utf8");

test("fictional judge page covers the guided flow without external transmission", () => {
  assert.match(demo, /Northstar Health/);
  assert.match(demo, /type="file"[^>]+\.docx/);
  assert.match(demo, /Continue to Next Step/);
  assert.match(demo, /Veteran status/);
  assert.match(demo, /Disability status/);
  assert.match(demo, /Race or ethnicity/);
  assert.match(demo, /<h2 tabindex="-1">Review application<\/h2>/);
  assert.match(demo, /<script type="module" src="judge-demo\.js"><\/script>/);
  assert.doesNotMatch(demo, /<script>(?!\s*<\/script>)/);
  assert.match(demoScript, /event\.preventDefault\(\)/);
  assert.match(demoScript, /JUDGE_DEMO_OPERATION/);
  assert.match(demoScript, /READ_TASK_PAGE_STATE/);
  assert.match(demoScript, /UPLOAD_APPLICATION_RESUME/);
  assert.match(demoScript, /isLocalProtectedQuestion/);
  assert.match(demoScript, /CLICK_APPLICATION_BUTTON/);
  assert.doesNotMatch(demo, /https?:\/\/(?!schema\.org)/);
});
