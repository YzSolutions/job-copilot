import test from "node:test";
import assert from "node:assert/strict";
import { normalizeStoredResumeFile } from "../dist-test/resume-store.js";

test("offline resume copies keep the complete binary file", () => {
  const bytes = new Uint8Array([80, 75, 3, 4]);
  const stored = normalizeStoredResumeFile({ id: "resume-1", fileName: "Resume.docx", bytes });
  assert.equal(stored?.fileName, "Resume.docx");
  assert.deepEqual(stored?.bytes, bytes);
});

test("offline resume storage rejects missing or empty files", () => {
  assert.equal(normalizeStoredResumeFile({ id: "resume-1", fileName: "Resume.docx", bytes: new Uint8Array() }), undefined);
  assert.equal(normalizeStoredResumeFile({ id: "", fileName: "Resume.docx", bytes: new Uint8Array([1]) }), undefined);
});
