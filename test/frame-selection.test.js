import test from "node:test";
import assert from "node:assert/strict";
import { pickApplicationFrame, pickJobFrame } from "../dist-test/frame-selection.js";

const jobSnapshot = (url, pageTitle, h1, visibleText) => ({
  url,
  pageTitle,
  metaTitle: "",
  h1,
  companyText: "Steel Point Solutions",
  jsonLd: [],
  visibleText
});

test("embedded ATS job details beat a surrounding careers page", () => {
  const selected = pickJobFrame([
    { frameId: 0, snapshot: jobSnapshot("https://example.com/careers", "Careers", "Careers", "Join our team and explore opportunities.") },
    { frameId: 7, snapshot: jobSnapshot("https://job-boards.greenhouse.io/embed/job_app?token=1", "Senior Business Process Analyst", "Senior Business Process Analyst", "Role summary Responsibilities Requirements Qualifications Apply for this job") }
  ]);
  assert.equal(selected?.frameId, 7);
});

test("embedded ATS application beats an unrelated surrounding contact form", () => {
  const selected = pickApplicationFrame([
    {
      frameId: 0,
      fields: ["Name", "Email", "Phone", "Message"].map((label, index) => ({ index, signature: String(index), label, name: label, id: label, autocomplete: "", type: "text", value: "", options: [], required: label === "Name" })),
      page: { url: "https://example.com/careers", site: "generic", atReview: false, hasSubmit: false, missingRequired: ["Name"], buttons: ["Send"] }
    },
    {
      frameId: 7,
      fields: ["First Name", "Last Name", "Email", "Phone"].map((label, index) => ({ index, signature: String(index), label, name: label, id: label, autocomplete: "", type: "text", value: "", options: [], required: true })),
      page: { url: "https://job-boards.greenhouse.io/embed/job_app?token=1", site: "greenhouse", atReview: false, hasSubmit: true, missingRequired: ["First Name", "Last Name", "Email", "Phone", "Resume/CV"], buttons: ["Submit application"] }
    }
  ]);
  assert.equal(selected?.frameId, 7);
});

test("an unrelated generic contact form is not treated as a job application", () => {
  const selected = pickApplicationFrame([{
    frameId: 0,
    fields: ["Name", "Email", "Message"].map((label, index) => ({ index, signature: String(index), label, name: label, id: label, autocomplete: "", type: "text", value: "", options: [], required: label === "Name" })),
    page: { url: "https://example.com/careers", site: "generic", atReview: false, hasSubmit: false, missingRequired: ["Name"], buttons: ["Send"] }
  }]);
  assert.equal(selected, undefined);
});
