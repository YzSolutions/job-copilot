import test from "node:test";
import assert from "node:assert/strict";
import { cloudChoiceMessage, localOnlyUnavailableMessage, nanoUnavailableMessage, needsCloudChoice } from "../dist-test/nano.js";

test("unavailable Nano offers a separate cloud choice without implying fallback", () => {
  assert.equal(needsCloudChoice("unsupported"), true);
  assert.equal(needsCloudChoice("unavailable"), true);
  assert.equal(needsCloudChoice("available"), false);
  assert.match(cloudChoiceMessage, /Nothing was sent/);
  assert.match(cloudChoiceMessage, /separately/);
  assert.equal(nanoUnavailableMessage(true), cloudChoiceMessage);
  assert.equal(nanoUnavailableMessage(false), localOnlyUnavailableMessage);
  assert.match(localOnlyUnavailableMessage, /not included in this public build/);
});
