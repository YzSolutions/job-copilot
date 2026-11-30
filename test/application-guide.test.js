import test from "node:test";
import assert from "node:assert/strict";
import { applicationQuestionKey, applicationTaskFingerprint, buildApplicationTaskPrompt, buildApplicationTaskState, humanApplicationTaskDecision, isApplicationQuestionResolved, nextApplicationAction, nextApplicationTaskRepeat, normalizeApplicationAnswerBank, normalizeCapturedApplicationAnswers, parseApplicationTaskDecision, rememberApplicationAnswer } from "../dist-test/application-guide.js";

const page = (overrides = {}) => ({ url: "", site: "generic", atReview: false, hasSubmit: false, missingRequired: [], buttons: [], ...overrides });

test("employer questions precede CAPTCHA and final review", () => {
  const captcha = "Complete the human verification";
  const state = {page: page({hasSubmit:true,missingRequired:[captcha,"Previously employed here?"]})};
  assert.equal(parseApplicationTaskDecision(JSON.stringify({action:"ask-human",question:captcha,reason:"Required"}),state).question,"Previously employed here?");
  assert.equal(humanApplicationTaskDecision(state,"Offline").question,"Previously employed here?");
  assert.throws(()=>parseApplicationTaskDecision('{"action":"review","reason":"Submit visible"}',state));
  state.page.missingRequired=[captcha];
  assert.equal(humanApplicationTaskDecision(state,"Offline").question,captcha);
  state.page.missingRequired=[];
  assert.equal(humanApplicationTaskDecision(state,"Offline").kind,"review");
});

test("guided application stops for required answers", () => {
  assert.deepEqual(nextApplicationAction(page({ missingRequired: ["Desired salary"], buttons: ["Continue"] })), {
    kind: "needs-input", questions: ["Desired salary"]
  });
});

test("guided application advances with safe navigation", () => {
  assert.deepEqual(nextApplicationAction(page({ buttons: ["Back", "Continue to Next Step"] })), {
    kind: "advance", buttonLabel: "Continue to Next Step"
  });
  assert.deepEqual(humanApplicationTaskDecision({ page: page({ buttons: ["Back", "Continue to Next Step"] }) }, "AI unavailable"), {
    kind: "advance", buttonLabel: "Continue to Next Step", reason: "AI unavailable"
  });
});

test("guided application never clicks submit", () => {
  assert.deepEqual(nextApplicationAction(page({ hasSubmit: true, buttons: ["Submit"] })), { kind: "review" });
});

test("application answers are stored under an exact normalized question", () => {
  const question = "Will you now or later require sponsorship? *";
  const bank = rememberApplicationAnswer({}, question, "No");
  assert.deepEqual(bank, { [applicationQuestionKey(question)]: "No" });
  assert.deepEqual(normalizeApplicationAnswerBank({ ...bank, unsafe: 12, "": "Yes" }), bank);
  assert.deepEqual(normalizeApplicationAnswerBank({ "social security number": "000-00-0000" }), {});
  assert.deepEqual(normalizeApplicationAnswerBank({
    "veteran status": "Prefer not to answer",
    "disability status": "No",
    "race or ethnicity": "Prefer not to answer",
    gender: "Male"
  }), {
    "veteran status": "Prefer not to answer",
    "disability status": "No",
    "race or ethnicity": "Prefer not to answer"
  });
});

test("page answers are normalized while secrets and attestations stay excluded", () => {
  assert.deepEqual(normalizeCapturedApplicationAnswers([
    { question: "Desired salary?", answer: "170000" },
    { question: "Password", answer: "secret" },
    { question: "Veteran status", answer: "Prefer not to answer" },
    { question: "Disability status", answer: "No" },
    { question: "Race or ethnicity", answer: "Prefer not to answer" },
    { question: "I certify this application", answer: "Yes" },
    { question: "Social Security Number", answer: "000-00-0000" }
  ]), [
    { question: "Desired salary?", answer: "170000" },
    { question: "Veteran status", answer: "Prefer not to answer" },
    { question: "Disability status", answer: "No" },
    { question: "Race or ethnicity", answer: "Prefer not to answer" }
  ]);
});

test("guided application resumes as soon as the current human question is answered", () => {
  assert.equal(isApplicationQuestionResolved("Desired salary?", page({ missingRequired: ["Desired salary?", "Travel?"] })), false);
  assert.equal(isApplicationQuestionResolved("Desired salary?", page({ missingRequired: ["Travel?"] })), true);
});

test("task state combines the reviewed job, visible form, page status, and local resume choices", () => {
  const state = buildApplicationTaskState(
    { title: "Business Architect", company: "Example", description: "Map processes.", sourceUrl: "https://example.com/job" },
    [{ index: 0, signature: "0|INPUT|email|email|email", label: "Email", name: "email", id: "email", autocomplete: "email", type: "email", value: "", options: [], required: true }],
    { url: "https://example.myworkdayjobs.com/apply", site: "workday", atReview: false, hasSubmit: false, missingRequired: [" Email "], buttons: ["Continue"] },
    [{ id: "business", label: "Business Architect", ready: true }, { id: "missing", label: "Missing file", ready: false }],
    "business"
  );
  assert.equal(state.job.title, "Business Architect");
  assert.equal(state.fields[0].label, "Email");
  assert.deepEqual(state.page.missingRequired, ["Email"]);
  assert.equal(state.page.site, "workday");
  assert.equal(state.selectedResumeId, "business");
  assert.equal(buildApplicationTaskState({}, [], {}, state.resumes, "missing").selectedResumeId, "");
  assert.equal(buildApplicationTaskState({}, [], { site: "icims" }, [], "").page.site, "icims");
});

test("task prompt gives AI page structure without field values, resume text, or job description", () => {
  const state = buildApplicationTaskState(
    { title: "Business Architect", company: "Example", description: "PRIVATE JOB DESCRIPTION", sourceUrl: "https://example.com/job" },
    [
      { index: 0, signature: "0|INPUT|phone|phone|tel", label: "Phone", name: "phone", id: "phone", autocomplete: "tel", type: "tel", value: "2025550147", options: [], required: true },
      { index: 1, signature: "1|SELECT|race|race|select", label: "Race or ethnicity", name: "race", id: "race", autocomplete: "", type: "select", value: "Prefer not to answer", options: ["", "Prefer not to answer"], required: false }
    ],
    { ...page({ buttons: ["Continue"] }), url: "https://example.com/apply?private-token=secret" },
    [{ id: "business-private-id", label: "Business Architect", ready: true }],
    "business-private-id"
  );
  const prompt = buildApplicationTaskPrompt(state);
  assert.match(prompt, /Business Architect/);
  assert.match(prompt, /"filled":true/);
  assert.match(prompt, /Race or ethnicity/);
  assert.doesNotMatch(prompt, /2025550147|Prefer not to answer|PRIVATE JOB DESCRIPTION|business-private-id|private-token/);
});

test("AI task decisions are bound to the visible safe action", () => {
  const state = buildApplicationTaskState({}, [], page({ buttons: ["Back", "Save and Continue"] }), [], "");
  assert.deepEqual(parseApplicationTaskDecision(JSON.stringify({
    action: "advance", buttonLabel: "Save and Continue", question: "", reason: "The required fields are complete."
  }), state), { kind: "advance", buttonLabel: "Save and Continue", reason: "The required fields are complete." });
  assert.throws(() => parseApplicationTaskDecision(JSON.stringify({
    action: "advance", buttonLabel: "Submit", question: "", reason: "Finish."
  }), state), /not safe/);
});

test("AI task decisions send recognized questions to the human", () => {
  const state = buildApplicationTaskState({}, [], page({ missingRequired: ["Desired salary"], buttons: ["Continue"] }), [], "");
  assert.deepEqual(parseApplicationTaskDecision(JSON.stringify({
    action: "ask-human", buttonLabel: "", question: "Desired salary", reason: "No saved answer is available."
  }), state), { kind: "human", question: "Desired salary", reason: "No saved answer is available." });
  assert.deepEqual(humanApplicationTaskDecision(state, "AI unavailable"), {
    kind: "human", question: "Desired salary", reason: "AI unavailable"
  });
});

test("Nano can explicitly escalate an ambiguous task to cloud Gemini", () => {
  const state = buildApplicationTaskState({}, [], page(), [], "");
  assert.deepEqual(parseApplicationTaskDecision(JSON.stringify({
    action: "escalate-cloud", buttonLabel: "", question: "", reason: "The page controls are ambiguous."
  }), state), { kind: "cloud", reason: "The page controls are ambiguous." });
});

test("execution fingerprints detect page progress without retaining field values", () => {
  const empty = buildApplicationTaskState({}, [
    { index: 0, signature: "0|INPUT|email|email|email", label: "Email", name: "email", id: "email", autocomplete: "email", type: "email", value: "", options: [], required: true }
  ], { ...page({ missingRequired: ["Email"], buttons: ["Continue"] }), url: "https://example.com/apply" }, [], "");
  const filled = buildApplicationTaskState({}, [
    { ...empty.fields[0], value: "private@example.com" }
  ], { ...page({ buttons: ["Continue"] }), url: "https://example.com/apply" }, [], "");
  assert.notEqual(applicationTaskFingerprint(empty), applicationTaskFingerprint(filled));
  assert.doesNotMatch(applicationTaskFingerprint(filled), /private@example.com/);
  let repeat = nextApplicationTaskRepeat(undefined, empty);
  repeat = nextApplicationTaskRepeat(repeat, empty);
  assert.equal(nextApplicationTaskRepeat(repeat, empty).count, 3);
  assert.equal(nextApplicationTaskRepeat(repeat, filled).count, 1);
});
