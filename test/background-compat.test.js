import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const background = await readFile(new URL("../src/background.ts", import.meta.url), "utf8");

test("application controller recognizes common ATS hosts", () => {
  for (const host of ["ashbyhq.com", "breezy.hr", "greenhouse.io", "icims.com", "indeed.com", "jobvite.com", "lever.co", "rippling.com", "smartrecruiters.com", "taleo.net", "workable.com", "myworkdayjobs.com"]) {
    assert.match(background, new RegExp(host.replaceAll(".", "\\.")));
  }
});

test("application controller treats starred fields as required and keeps selected protected answers local", () => {
  assert.match(background, /\| \/\\\*\/\.test\(label\)/);
  const capture = background.slice(background.indexOf("function collectAnsweredApplicationFields"), background.indexOf("function clickApplicationButton"));
  assert.match(capture, /gender/);
  assert.doesNotMatch(capture, /veteran\|disab|race\|ethnic/);
  assert.doesNotMatch(capture, /if \(!required\) continue/);
  assert.match(background, /if \(!required && !localProtectedQuestion\.test\(label\)\) continue/);
  assert.match(background, /missingRequired: \[\.\.\.new Set/);
});

test("application controller reads all frames and acts only in the selected application frame", () => {
  assert.match(background, /allFrames: true/);
  assert.match(background, /frameIds: \[frame\.frameId\]/);
  assert.match(background, /pickJobFrame/);
  assert.match(background, /pickApplicationFrame/);
});

test("application controller selects custom dropdown options and ignores invisible CAPTCHA anchors", () => {
  assert.match(background, /getAttribute\("role"\) === "combobox"/);
  assert.match(background, /querySelectorAll<HTMLElement>\("\[role='option'\]"\)/);
  assert.match(background, /size=invisible/);
  assert.match(background, /bounds\.width >= 150 && bounds\.height >= 40/);
});

test("resume upload never falls back to a remaining cover-letter field", () => {
  const upload = background.slice(background.indexOf("function uploadApplicationResume"), background.indexOf("function inspectApplicationPage"));
  assert.match(upload, /resume\|curriculum\|\\bcv\\b/);
  assert.doesNotMatch(upload, /inputs\.length === 1/);
  assert.match(upload, /is already attached/);
});
