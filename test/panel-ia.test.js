import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const panel = await readFile(new URL("../src/panel.html", import.meta.url), "utf8");
const panelCode = await readFile(new URL("../src/panel.ts", import.meta.url), "utf8");

test("primary workflow follows the user's application task", () => {
  const review = panel.indexOf(">Review this page<");
  const improve = panel.indexOf(">Review resume suggestions<");
  const select = panel.indexOf(">Select and upload a resume<");
  const fill = panel.indexOf(">Fill the application<");
  assert.ok(review > -1 && improve > review && select > improve && fill > select);
  assert.match(panel, /id="upload-application-resume"/);
  assert.match(panel, /Selecting a resume does not upload it/);
  assert.match(panel, /id="workflow-progress" max="5" value="1"/);
  assert.match(panel, /Step 1 of 5 · Review job/);
  for (const step of ["Job", "Improve", "Resume", "Fill", "Review"]) assert.match(panel, new RegExp(`>${step}<`));
  assert.match(panel, /Final Submit is always yours/);
});

test("one-time setup is separate from the apply flow", () => {
  assert.match(panel, /data-tab="profile">My details/);
  assert.match(panel, /Remembered answers/);
  assert.doesNotMatch(panel, /Application history|Record reviewed job as applied|Tracked applications/);
  assert.doesNotMatch(panel, /Review one page before filling|Continue application to review/);
  assert.match(panel, /Open fictional test page/);
  assert.match(panelCode, /const resumeId = initialResumeId/);
  assert.doesNotMatch(panelCode, /chooseBestApplicationResume/);
  assert.match(panelCode, /withTimeout\(model\.initializeDeviceModel\(\), 15_000\)/);
  assert.match(panelCode, /withTimeout\(nanoModel\.generateContent/);
  assert.match(panelCode, /UPLOAD_APPLICATION_RESUME/);
  assert.doesNotMatch(panelCode, /knownPrivateValues = Object\.values\(candidateVault\)/);
});

test("resume selection and upload are separate human actions", () => {
  const uploadHandler = panelCode.slice(panelCode.indexOf('uploadResumeButton.addEventListener'), panelCode.indexOf('guidedApplicationButton.addEventListener'));
  const guidedFlow = panelCode.slice(panelCode.indexOf('async function runGuidedApplication'), panelCode.indexOf('readJobButton.addEventListener'));
  assert.match(uploadHandler, /UPLOAD_APPLICATION_RESUME/);
  assert.doesNotMatch(guidedFlow, /UPLOAD_APPLICATION_RESUME/);
});

test("offline and online AI modes are explicit", () => {
  assert.match(panel, /name="ai-mode" value="online" checked[^>]*> Cloud first/);
  assert.match(panel, /name="ai-mode" value="offline"[^>]*> Local only/);
  assert.match(panel, /Prepare improved wording/);
  assert.match(panel, /Confirm changes and create resume/);
  assert.match(panel, /Veteran status, disability, and race or ethnicity answers remain on this device and are never sent to AI/);
});

test("resume rewriting falls back from protected cloud Gemini to local Nano", () => {
  assert.match(panelCode, /async function rewriteResumeWithNano/);
  assert.match(panelCode, /mode: InferenceMode\.ONLY_ON_DEVICE/);
  assert.match(panelCode, /await rewriteResumeWithCloud\(request, resumeId\)[\s\S]+catch \{[\s\S]+await rewriteResumeWithNano\(request, resumeId, "Cloud Gemini was unavailable\."\)/);
  assert.match(panelCode, /consentDialog\.returnValue === "approve"/);
  assert.match(panelCode, /setAiMode\(storedMode === "offline" \? "offline" : "online"\)/);
});

test("workflow progress advances through the human application journey", () => {
  assert.match(panel, /id="use-original-resume"[^>]*>Use original resume/);
  assert.match(panelCode, /setWorkflowProgress\(2, true\)/);
  assert.match(panelCode, /setWorkflowProgress\(3, true\)/);
  assert.match(panelCode, /setWorkflowProgress\(4, true\)/);
  assert.match(panelCode, /setWorkflowProgress\(5, true\)/);
  assert.match(panelCode, /cloudButton\.disabled = !ai \|\| !contentReady/);
  assert.match(panelCode, /workflowProgressStorageKey/);
});
