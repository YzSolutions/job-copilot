import test from "node:test";
import assert from "node:assert/strict";
import { buildAutofillPlan, normalizeApplicationFields } from "../dist-test/autofill.js";
import { normalizeCandidateVault } from "../dist-test/vault.js";

const field = (index, label, value = "", autocomplete = "") => ({
  index,
  signature: `${index}|INPUT|field-${index}||text`,
  label,
  name: "",
  id: `field-${index}`,
  autocomplete,
  type: "text",
  value,
  options: [],
  required: false
});

const yesNoField = (index, label) => ({ ...field(index, label), type: "select", options: ["", "Yes", "No"] });

test("Blue Acorn citizenship and salary use confirmed facts and the advertised maximum", () => {
  const vault = normalizeCandidateVault({workAuthorization:"USA citizen",desiredSalary:"230000"});
  const fields = [{...field(0,"What's your citizenship / employment eligibility?"),options:["No answer","I am a U.S. Citizen/Permanent Resident"]},field(1,"Desired salary")];
  const desc = "The base salary range for this position is $165,000-$200,000 annually.";
  assert.deepEqual(buildAutofillPlan(fields,vault,desc).map(e=>e.value),[fields[0].options[1],"200000"]);
  assert.deepEqual(buildAutofillPlan(fields,{...vault,workAuthorization:"Authorized to work",desiredSalary:"180000"},desc).map(e=>e.value),["180000"]);
  assert.equal(buildAutofillPlan(fields,vault,"Contract value: $165,000-$200,000")[1].value,"230000");
});

test("plain Address belongs to applicant; a referrer's last name does not", () => {
  const vault = normalizeCandidateVault({ fullName: "Example Candidate", streetAddress: "123 Example St" });
  const plan = buildAutofillPlan([field(0, "Who referred you? Enter their first and last name."), field(1, "Address")], vault);
  assert.deepEqual(plan.map(x => [x.index, x.value]), [[1, "123 Example St"]]);
});

test("autofill uses local contact details without overwriting answers", () => {
  const vault = normalizeCandidateVault({ fullName: "Avery Robin Lane", email: "avery@example.com", phone: "2025550147", country: "United States" });
  const plan = buildAutofillPlan([
    field(0, "First name", "", "given-name"),
    field(1, "Last name", "", "family-name"),
    field(2, "Email", "already@example.com", "email"),
    field(3, "Phone", "", "tel"),
    field(4, "Middle name", "", "additional-name"),
    field(5, "Country", "", "country-name")
  ], vault);
  assert.deepEqual(plan.map(({ label, value }) => ({ label, value })), [
    { label: "First name", value: "Avery" },
    { label: "Last name", value: "Lane" },
    { label: "Phone", value: "2025550147" },
    { label: "Middle name", value: "Robin" },
    { label: "Country", value: "United States" }
  ]);
});

test("country wins over a telephone hint on country pickers", () => {
  const vault = normalizeCandidateVault({ phone: "2025550147", country: "USA" });
  const country = { ...field(0, "Country", "", "tel-country-code"), id: "country", type: "tel" };
  assert.deepEqual(buildAutofillPlan([country], vault).map(({ label, value }) => ({ label, value })), [
    { label: "Country", value: "United States" }
  ]);
});

test("autofill repairs only a country value that exactly matches the saved phone", () => {
  const vault = normalizeCandidateVault({ phone: "2025550147", country: "United States" });
  const wrongCountry = { ...field(0, "Phone", "202-555-0147", "off"), id: "country", type: "text" };
  const realAnswer = { ...field(1, "Country", "Canada", "off"), id: "country-2", type: "text" };
  assert.deepEqual(buildAutofillPlan([wrongCountry, realAnswer], vault), [{
    index: 0,
    signature: wrongCountry.signature,
    label: "Phone",
    value: "United States",
    replaceExisting: true
  }]);
});

test("autofill excludes sensitive and ambiguous fields", () => {
  const vault = normalizeCandidateVault({ fullName: "Avery Lane", state: "MD" });
  const plan = buildAutofillPlan([
    field(0, "Veteran status"),
    field(1, "Disability status"),
    field(2, "Company name"),
    field(3, "State"),
    field(4, "Electronic signature"),
    field(5, "Bank account number")
  ], vault);
  assert.deepEqual(plan.map(({ label }) => label), ["State"]);
});

test("autofill answers saved yes or no application questions", () => {
  const vault = normalizeCandidateVault({ workAuthorization: "U.S. citizen", sponsorship: "No", willingToRelocate: "Yes" });
  const plan = buildAutofillPlan([
    yesNoField(0, "Are you legally authorized to work in the United States?"),
    yesNoField(1, "Will you now or later require sponsorship?"),
    yesNoField(2, "Are you willing to relocate?")
  ], vault);
  assert.deepEqual(plan.map(({ label, value }) => ({ label, value })), [
    { label: "Are you legally authorized to work in the United States?", value: "Yes" },
    { label: "Will you now or later require sponsorship?", value: "No" },
    { label: "Are you willing to relocate?", value: "Yes" }
  ]);
});

test("application field input is normalized and capped", () => {
  const fields = normalizeApplicationFields([field(0, "Email"), { unsafe: true }, ...Array.from({ length: 250 }, (_, index) => field(index + 1, "Phone"))]);
  assert.equal(fields.length, 200);
  assert.equal(fields[0].label, "Email");
  assert.equal(fields[0].required, false);
});
