import type { CandidateVault } from "./vault.js";

export type ApplicationField = {
  index: number;
  signature: string;
  label: string;
  name: string;
  id: string;
  autocomplete: string;
  type: string;
  value: string;
  options: string[];
  required: boolean;
};

export type AutofillEntry = {
  index: number;
  signature: string;
  label: string;
  value: string;
  replaceExisting?: boolean;
};

const blockedQuestion = /password|passcode|signature|certif|attest|veteran|disab|gender|\bsex\b|race|ethnic|pronoun|birth|\bdob\b|social.?security|\bssn\b|taxpayer|bank account|routing number|credit card|marital|religion|national origin|eeo|equal employment/i;

export function normalizeApplicationFields(value: unknown): ApplicationField[] {
  return Array.isArray(value) ? value.filter((field): field is ApplicationField =>
    field && typeof field === "object"
    && Number.isInteger(field.index)
    && ["signature", "label", "name", "id", "autocomplete", "type", "value"].every((key) => typeof field[key] === "string")
    && Array.isArray(field.options) && field.options.every((option: unknown) => typeof option === "string")
  ).slice(0, 200).map((field) => ({
    ...field,
    signature: field.signature.slice(0, 700),
    label: field.label.slice(0, 200),
    name: field.name.slice(0, 200),
    id: field.id.slice(0, 200),
    autocomplete: field.autocomplete.slice(0, 100),
    type: field.type.slice(0, 50),
    value: field.value.slice(0, 200),
    options: field.options.slice(0, 100).map((option) => option.slice(0, 200)),
    required: field.required === true
  })) : [];
}

export function buildAutofillPlan(fields: ApplicationField[], vault: CandidateVault, description = ""): AutofillEntry[] {
  const amount = (s: string) => Number(s.replace(/[$,k\s]/gi, "")) * (/k$/i.test(s) ? 1000 : 1);
  const ranges = [...description.matchAll(/\b(?:base pay|(?:base |annual )?salary|compensation)(?: range)?(?: for this (?:position|role))?(?: is| of)?[:\s]*\$([\d,]+k?)\s*(?:[-–—]|to)\s*\$?([\d,]+k?)\b/gi)];
  const cap = ranges.length === 1 && !/\b(?:CAD|AUD|NZD|Canadian dollars|Australian dollars)\b/i.test(description) ? amount(ranges[0][2]) : 0;
  const seek = vault.desiredSalary.trim();
  const salary = cap >= 10000 && amount(ranges[0][1]) <= cap && /^\$?[\d,]+k?$/i.test(seek) && amount(seek) > cap ? String(cap) : seek;
  const usCitizen = /^(?:u\.?s\.?a?\.?|united states)(?: of america)?\s+citizen$/i.test(vault.workAuthorization.trim());
  const names = vault.fullName.split(/\s+/).filter(Boolean);
  const firstName = names[0] ?? "";
  const middleName = names.slice(1, -1).join(" ");
  const lastName = names.length > 1 ? names.at(-1) ?? "" : "";
  const country = /^(?:u\.?s\.?a?|united states(?: of america)?)$/i.test(vault.country) ? "United States" : vault.country;
  const values: Array<[RegExp, string]> = [
    [/linkedin/, vault.linkedInUrl],
    [/(^|\b)(first|given)[ _-]*name(\b|$)/, firstName],
    [/(^|\b)middle[ _-]*name(\b|$)/, middleName],
    [/(^|\b)(last|family|sur)[ _-]*name(\b|$)/, lastName],
    [/e-?mail/, vault.email],
    [/(^|\b)country(\b|$)/, country],
    [/phone|mobile|telephone|\btel\b/, vault.phone],
    [/street|address.?line.?1|address1/, vault.streetAddress],
    [/(^|\b)city(\b|$)|address.?level.?2/, vault.city],
    [/(^|\b)state(\b|$)|province|address.?level.?1/, vault.state],
    [/postal|zip/, vault.postalCode],
    [/work.?auth|authorized to work|legally authorized/, vault.workAuthorization],
    [/sponsor/, vault.sponsorship],
    [/clearance/, vault.clearance],
    [/salary|compensation|pay expectation/, salary],
    [/start date|available.*start|availability date/, vault.availableStartDate],
    [/relocat/, vault.willingToRelocate],
    [/travel/, vault.travelPreference]
  ];
  const autocompleteValues: Record<string, string> = {
    name: vault.fullName,
    "given-name": firstName,
    "additional-name": middleName,
    "family-name": lastName,
    email: vault.email,
    tel: vault.phone,
    "street-address": vault.streetAddress,
    "address-line1": vault.streetAddress,
    "address-level2": vault.city,
    "address-level1": vault.state,
    "postal-code": vault.postalCode,
    country,
    "country-name": country
  };

  return fields.flatMap((field) => {
    const combined = `${field.autocomplete} ${field.label} ${field.name} ${field.id}`.toLocaleLowerCase();
    if (/citizenship|country of nationality/i.test(field.label)) {
      if (!usCitizen || field.value || /dual|other|multiple|renounc|additional/i.test(field.label)) return [];
      const choice = field.options.find(s => /^(?:I am a )?(?:U\.?S\.?A?\.? Citizen(?:\s*\/\s*Permanent Resident)?|United States(?: of America)?|USA)$/i.test(s.trim()));
      const value = choice || (!field.options.length && /^(?:country of )?citizenship$/i.test(field.label.trim()) ? "United States" : "");
      return value ? [{index: field.index, signature: field.signature, label: field.label, value}] : [];
    }
    if (/referr|referral|reference|emergency contact/.test(combined)) return [];
    const countryField = /(^|\b)country(\b|$)/.test(combined);
    const repairWrongCountry = countryField && Boolean(vault.phone)
      && field.value.replace(/\D/g, "") === vault.phone.replace(/\D/g, "");
    if ((field.value && !repairWrongCountry) || blockedQuestion.test(`${field.label} ${field.name} ${field.id}`)) return [];
    const exactName = [field.label, field.name, field.id]
      .map((item) => item.trim().toLocaleLowerCase().replace(/[_-]+/g, " "))
      .some((item) => ["name", "full name", "fullname", "candidate name", "applicant name"].includes(item));
    const yesNo = field.options.some((option) => /^yes$/i.test(option)) && field.options.some((option) => /^no$/i.test(option));
    const savedChoice = yesNo && /authorized to work|legally authorized/i.test(combined) ? (vault.workAuthorization ? "Yes" : "")
      : yesNo && /sponsor/i.test(combined) ? vault.sponsorship
      : yesNo && /relocat/i.test(combined) ? vault.willingToRelocate
      : yesNo && /willing.*travel|able.*travel/i.test(combined) ? (/^no$/i.test(vault.travelPreference) ? "No" : vault.travelPreference ? "Yes" : "")
      : "";
    const value = savedChoice
      || autocompleteValues[field.autocomplete.toLocaleLowerCase()]
      || (exactName ? vault.fullName : "")
      || (/^address\s*\*?$/i.test(field.label.trim()) ? vault.streetAddress : "")
      || values.find(([pattern]) => pattern.test(combined))?.[1]
      || "";
    return value ? [{ index: field.index, signature: field.signature, label: field.label, value, ...(repairWrongCountry ? { replaceExisting: true } : {}) }] : [];
  }).slice(0, 50);
}
