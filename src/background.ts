import { extractCurrentJob, type JobPageSnapshot } from "./job.js";
import type { ApplicationField, AutofillEntry } from "./autofill.js";
import { normalizeApplicationAnswerBank, type ApplicationPageState } from "./application-guide.js";
import { createTailoredDocx, tailoredResumeFileName } from "./docx.js";
import { pickApplicationFrame, pickJobFrame, type ApplicationFrameSnapshot } from "./frame-selection.js";
import { normalizeCurrentJob } from "./job.js";
import { normalizeApprovedResumePatch } from "./prompts.js";
import { loadResumeFile } from "./resume-store.js";
import { normalizeCandidateVault } from "./vault.js";

chrome.action.onClicked.addListener((tab) => {
  if (tab.windowId !== undefined) chrome.sidePanel.open({ windowId: tab.windowId });
});

function collectPageSnapshot(): JobPageSnapshot {
  const text = (selector: string) => document.querySelector<HTMLElement>(selector)?.innerText ?? "";
  const visibleRoot = document.querySelector<HTMLElement>("main, article, [role='main']") ?? document.body;
  return {
    url: location.href,
    pageTitle: document.title,
    metaTitle: document.querySelector<HTMLMetaElement>("meta[property='og:title']")?.content ?? "",
    h1: text("h1"),
    companyText: text("[data-company-name], .company-name, [class*='companyName'], [class*='company-name'], [itemprop='hiringOrganization']"),
    jsonLd: Array.from(document.querySelectorAll<HTMLScriptElement>("script[type='application/ld+json']"), (script) => script.textContent ?? ""),
    visibleText: (visibleRoot?.innerText ?? "").split(/\n\s*Apply for this job\b/i)[0]
  };
}

function collectApplicationFields(): ApplicationField[] {
  const fieldContainer = "[data-automation-id='formField'], .application-question, .application-field, .form-group, .field, fieldset, [role='group']";
  const elements = Array.from(document.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>("input, select, textarea"))
    .filter((element) => !element.disabled && element.getClientRects().length > 0)
    .filter((element) => element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement || ["text", "email", "tel", "url", "date", "number"].includes(element.type));
  return elements.map((element, index) => {
    const container = element.closest<HTMLElement>(fieldContainer);
    const label = element.labels?.[0]?.innerText.trim()
      || element.getAttribute("aria-label")?.trim()
      || element.getAttribute("placeholder")?.trim()
      || container?.querySelector<HTMLElement>("legend, label, [data-automation-id='formLabel']")?.innerText.trim()
      || element.name
      || element.id
      || `Field ${index + 1}`;
    const required = element.required || element.getAttribute("aria-required") === "true"
      || container?.getAttribute("aria-required") === "true" || /\*/.test(label);
    const type = element instanceof HTMLSelectElement ? "select" : element instanceof HTMLTextAreaElement ? "textarea" : element.type;
    return {
      index,
      signature: `${index}|${element.tagName}|${element.id}|${element.name}|${type}`,
      label: label.replace(/\*/g, "").trim().slice(0, 200),
      name: element.name.slice(0, 200),
      id: element.id.slice(0, 200),
      autocomplete: element.autocomplete.slice(0, 100),
      type,
      value: element instanceof HTMLSelectElement && /^[-\s]*no answer[-\s]*$/i.test(element.selectedOptions[0]?.text ?? "") ? "" : element.value.trim().slice(0, 200),
      options: element instanceof HTMLSelectElement
        ? Array.from(element.options, (option) => option.text || option.value).slice(0, 100)
        : [],
      required
    };
  });
}

async function applyApplicationEntries(entries: AutofillEntry[]): Promise<{ filled: number; skipped: number }> {
  const elements = Array.from(document.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>("input, select, textarea"))
    .filter((element) => !element.disabled && element.getClientRects().length > 0)
    .filter((element) => element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement || ["text", "email", "tel", "url", "date", "number"].includes(element.type));
  let filled = 0;
  for (const entry of entries.slice(0, 50)) {
    const element = elements[entry.index];
    if (!element || (element.value.trim() && entry.replaceExisting !== true && !(element instanceof HTMLSelectElement && /^[-\s]*no answer[-\s]*$/i.test(element.selectedOptions[0]?.text ?? "")))) continue;
    const type = element instanceof HTMLSelectElement ? "select" : element instanceof HTMLTextAreaElement ? "textarea" : element.type;
    if (`${entry.index}|${element.tagName}|${element.id}|${element.name}|${type}` !== entry.signature) continue;
    let value = String(entry.value).trim().slice(0, 200);
    const isCustomCombo = !(element instanceof HTMLSelectElement)
      && (element.getAttribute("role") === "combobox" || element.hasAttribute("aria-controls") || element.hasAttribute("aria-autocomplete"));
    if (isCustomCombo) {
      element.focus();
      element.click();
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(element, value);
      element.dispatchEvent(new InputEvent("input", { bubbles: true, data: value, inputType: "insertText" }));
      await new Promise((resolve) => setTimeout(resolve, 120));
      const normalized = value.toLocaleLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
      const options = Array.from(document.querySelectorAll<HTMLElement>("[role='option']"))
        .filter((option) => option.getClientRects().length > 0);
      const option = options.find((item) => (item.textContent ?? "").toLocaleLowerCase().replace(/[^a-z0-9]+/g, " ").trim() === normalized)
        ?? options.find((item) => (item.textContent ?? "").toLocaleLowerCase().replace(/[^a-z0-9]+/g, " ").trim().startsWith(`${normalized} `));
      if (!option) {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(element, "");
        element.dispatchEvent(new InputEvent("input", { bubbles: true, data: null, inputType: "deleteContentBackward" }));
        element.blur();
        continue;
      }
      option.click();
      element.dispatchEvent(new Event("change", { bubbles: true }));
      element.blur();
      filled += 1;
      continue;
    }
    if (element instanceof HTMLSelectElement) {
      const option = Array.from(element.options).find((item) =>
        item.value.toLocaleLowerCase() === value.toLocaleLowerCase()
        || item.text.toLocaleLowerCase() === value.toLocaleLowerCase()
      );
      if (!option) continue;
      value = option.value;
    }
    const prototype = element instanceof HTMLSelectElement
      ? HTMLSelectElement.prototype
      : element instanceof HTMLTextAreaElement
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype;
    element.focus();
    Object.getOwnPropertyDescriptor(prototype, "value")?.set?.call(element, value);
    element.dispatchEvent(new InputEvent("input", { bubbles: true, data: value, inputType: "insertText" }));
    element.dispatchEvent(new Event("change", { bubbles: true }));
    element.blur();
    filled += 1;
  }
  return { filled, skipped: entries.length - filled };
}

async function uploadApplicationResume(fileName: string, bytes: number[]): Promise<{ uploaded: boolean; reason: string }> {
  const resumeMarker = Array.from(document.querySelectorAll<HTMLElement>("[id*='resume' i], [name*='resume' i], [data-automation-id*='resume' i], label, legend"))
    .find((element) => /resume|curriculum|\bcv\b/i.test(`${element.id} ${element.getAttribute("name") ?? ""} ${element.textContent ?? ""}`));
  const resumeArea = resumeMarker?.closest<HTMLElement>("fieldset, .application-question, .application-field, .form-group, .field, [role='group']")
    ?? resumeMarker?.parentElement;
  if ((resumeArea?.innerText || "").toLocaleLowerCase().includes(fileName.toLocaleLowerCase())) {
    return { uploaded: true, reason: `${fileName} is already attached.` };
  }
  const inputs = Array.from(document.querySelectorAll<HTMLInputElement>("input[type='file']"))
    .filter((element) => !element.disabled);
  const describes = (element: HTMLInputElement) => `${element.name} ${element.id} ${element.accept} ${element.labels?.[0]?.innerText ?? ""}`;
  const input = inputs.find((element) => !/cover[\s_-]*letter/i.test(describes(element)) && /resume|curriculum|\bcv\b/i.test(describes(element)));
  if (!input) return { uploaded: false, reason: "No empty resume upload field is visible on this page." };
  if (input.files?.length) return input.files[0].name === fileName
    ? { uploaded: true, reason: `${fileName} is already attached.` }
    : { uploaded: false, reason: "A different file is present. Check the resume on the job site." };
  const transfer = new DataTransfer();
  transfer.items.add(new File([new Uint8Array(bytes)], fileName, {
    type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  }));
  input.files = transfer.files;
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new Event("change", { bubbles: true }));
  await new Promise(resolve => setTimeout(resolve, 1000));
  return input.isConnected && input.files?.[0]?.name === fileName
    ? { uploaded: true, reason: `${fileName} is selected in the site's resume field.` }
    : { uploaded: false, reason: "The site did not keep the file in its resume field. Check the attachment on the job site." };
}

function inspectApplicationPage(): ApplicationPageState {
  const visible = (element: Element) => element instanceof HTMLElement && !element.hidden && element.getClientRects().length > 0;
  const text = (element: Element) => (element.textContent ?? "").replace(/\s+/g, " ").trim();
  const localProtectedQuestion = /veteran|disab|race|ethnic/i;
  const fieldContainer = "[data-automation-id='formField'], .application-question, .application-field, .form-group, .field, fieldset, [role='group']";
  const labelFor = (element: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement) => {
    const container = element.closest<HTMLElement>(fieldContainer);
    return element.labels?.[0]?.innerText.trim()
      || element.getAttribute("aria-label")?.trim()
      || element.getAttribute("placeholder")?.trim()
      || container?.querySelector<HTMLElement>("legend, label, [data-automation-id='formLabel']")?.innerText.trim()
      || element.name || element.id || "Required question";
  };
  const controls = Array.from(document.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>("input, select, textarea"))
    .filter((element) => visible(element) && !element.disabled && element.type !== "hidden");
  const missingRequired: string[] = [];
  const seenRadio = new Set<string>();
  for (const element of controls) {
    const container = element.closest<HTMLElement>(fieldContainer);
    const label = labelFor(element);
    const required = element.required || element.getAttribute("aria-required") === "true"
      || container?.getAttribute("aria-required") === "true" || /\*/.test(label);
    if (!required && !localProtectedQuestion.test(label)) continue;
    if (element instanceof HTMLInputElement && ["checkbox", "radio"].includes(element.type)) {
      const key = element.name || element.id;
      if (seenRadio.has(key)) continue;
      seenRadio.add(key);
      const group = element.name ? controls.filter((item) => item instanceof HTMLInputElement && item.name === element.name) as HTMLInputElement[] : [element];
      if (!group.some((item) => item.checked)) missingRequired.push(label.replace(/\*/g, "").trim());
    } else if (element instanceof HTMLInputElement && element.type === "file") {
      if (!element.files?.length) missingRequired.push(label.replace(/\*/g, "").trim());
    } else if (!element.value.trim() || (element instanceof HTMLSelectElement && /^[-\s]*no answer[-\s]*$/i.test(element.selectedOptions[0]?.text ?? ""))) {
      missingRequired.push(label.replace(/\*/g, "").trim());
    }
  }
  for (const button of Array.from(document.querySelectorAll<HTMLElement>("button[aria-required='true'], [role='button'][aria-required='true']")).filter(visible)) {
    if (/select|choose/i.test(text(button))) missingRequired.push(button.getAttribute("aria-label") || text(button) || "Required question");
  }
  for (const button of Array.from(document.querySelectorAll<HTMLElement>("button, [role='button']")).filter(visible)) {
    if (!/^(select|select one|choose|choose an option|please select)(\.\.\.)?$/i.test(text(button))) continue;
    const container = button.closest<HTMLElement>(fieldContainer);
    const label = container?.querySelector<HTMLElement>("legend, label, [data-automation-id='formLabel']")?.innerText.trim();
    if (label?.includes("*") || container?.querySelector("[aria-required='true']") || localProtectedQuestion.test(label || "")) {
      missingRequired.push((label || "Required question").replace(/\*/g, "").trim());
    }
  }
  if (controls.some((element) => element instanceof HTMLInputElement && element.type === "password")) missingRequired.push("Sign in is required");
  const visibleHumanVerification = Array.from(document.querySelectorAll<HTMLElement>("iframe[src*='recaptcha'], iframe[src*='hcaptcha'], .g-recaptcha, .h-captcha")).some((element) => {
    if (!visible(element)) return false;
    const source = element instanceof HTMLIFrameElement ? element.src : "";
    // A completed widget stays visible. Check only presence of its local
    // response; never copy, store, or send the verification response.
    const widget = element.closest(".g-recaptcha, .h-captcha") ?? element.closest("form");
    const responses = widget?.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("[name='g-recaptcha-response'], [name='h-captcha-response']");
    if (responses?.length === 1 && responses[0].value.trim()) return false;
    if (/[?&]size=invisible(?:&|$)/i.test(source)) return false;
    const bounds = element.getBoundingClientRect();
    return bounds.width >= 150 && bounds.height >= 40;
  });
  if (visibleHumanVerification) missingRequired.push("Complete the human verification");
  const buttons = Array.from(document.querySelectorAll<HTMLButtonElement | HTMLInputElement>("button, input[type='button'], input[type='submit']"))
    .filter((element) => visible(element) && !element.disabled)
    .map((element) => (element instanceof HTMLInputElement ? element.value : text(element)).trim())
    .filter(Boolean);
  const headings = Array.from(document.querySelectorAll("h1, h2, h3, [role='heading']")).filter(visible).map(text);
  const hostname = location.hostname.toLocaleLowerCase();
  const site = hostname.includes("ashbyhq.com") ? "ashby"
    : hostname.includes("breezy.hr") ? "breezy"
    : hostname.includes("greenhouse.io") ? "greenhouse"
    : hostname.includes("icims.com") ? "icims"
    : hostname.includes("indeed.com") ? "indeed"
    : hostname.includes("jobvite.com") ? "jobvite"
    : hostname.includes("lever.co") ? "lever"
    : hostname.includes("rippling.com") ? "rippling"
    : hostname.includes("smartrecruiters.com") ? "smartrecruiters"
    : hostname.includes("taleo.net") ? "taleo"
    : hostname.includes("workable.com") ? "workable"
    : hostname.includes("myworkdayjobs.com") || hostname.includes("workday.com") ? "workday"
    : "generic";
  return {
    url: location.href,
    site,
    atReview: headings.some((heading) => /^(review application|application review)$/i.test(heading)),
    hasSubmit: buttons.some((label) => /^(submit|submit application)$/i.test(label))
      || Array.from(document.querySelectorAll<HTMLAnchorElement>("a[href]")).some(link => visible(link) && /^submit application$/i.test(link.innerText.trim())),
    missingRequired: [...new Set(missingRequired.filter(Boolean))],
    buttons
  };
}

function collectAnsweredApplicationFields(): Array<{ question: string; answer: string }> {
  const visible = (element: Element) => element instanceof HTMLElement && !element.hidden && element.getClientRects().length > 0;
  const text = (element: Element) => (element.textContent ?? "").replace(/\s+/g, " ").trim();
  const fieldContainer = "[data-automation-id='formField'], .application-question, .application-field, .form-group, .field, fieldset, [role='group']";
  const blocked = /password|passcode|captcha|human verification|resume|upload|signature|certif|attest|acknowledg|terms and conditions|gender|\bsex\b|pronoun|birth|\bdob\b|marital|religion|national origin|eeo|equal employment|social security|\bssn\b|taxpayer|bank account|routing number|credit card/i;
  const answers = new Map<string, { question: string; answer: string }>();
  const remember = (question: string, answer: string) => {
    const cleanQuestion = question.replace(/\*/g, "").trim().slice(0, 300);
    const cleanAnswer = answer.trim().slice(0, 500);
    const key = cleanQuestion.toLocaleLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    if (key && cleanAnswer && !blocked.test(cleanQuestion)) answers.set(key, { question: cleanQuestion, answer: cleanAnswer });
  };
  const controls = Array.from(document.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>("input, select, textarea"))
    .filter((element) => visible(element) && !element.disabled && !["hidden", "password", "file", "checkbox"].includes(element.type));
  const handledRadioGroups = new Set<string>();
  for (const element of controls) {
    const container = element.closest<HTMLElement>(fieldContainer);
    const question = container?.querySelector<HTMLElement>("legend, [data-automation-id='formLabel']")?.innerText.trim()
      || element.labels?.[0]?.innerText.trim()
      || element.getAttribute("aria-label")?.trim()
      || element.getAttribute("placeholder")?.trim()
      || element.name || element.id;
    if (element instanceof HTMLInputElement && element.type === "radio") {
      const groupKey = element.name || element.id;
      if (handledRadioGroups.has(groupKey)) continue;
      handledRadioGroups.add(groupKey);
      const selected = element.name
        ? controls.find((item) => item instanceof HTMLInputElement && item.type === "radio" && item.name === element.name && item.checked) as HTMLInputElement | undefined
        : element.checked ? element : undefined;
      if (selected) remember(question, selected.labels?.[0]?.innerText || selected.value);
    } else if (element.value.trim() && !(element instanceof HTMLSelectElement && /^[-\s]*no answer[-\s]*$/i.test(element.selectedOptions[0]?.text ?? ""))) {
      remember(question, element instanceof HTMLSelectElement ? element.selectedOptions[0]?.text || element.value : element.value);
    }
  }
  const customSelects = Array.from(document.querySelectorAll<HTMLElement>("[data-automation-id='formField'] button, .application-question button, .application-field button, .form-group button, .field button, fieldset button, [role='group'] [role='button']")).filter(visible);
  for (const button of customSelects) {
    const container = button.closest<HTMLElement>(fieldContainer);
    const label = container?.querySelector<HTMLElement>("legend, label, [data-automation-id='formLabel']")?.innerText.trim() || button.getAttribute("aria-label") || "";
    const answer = text(button);
    if (answer && !/^(select|select one|choose|choose an option|please select)(\.\.\.)?$/i.test(answer)) remember(label, answer);
  }
  return [...answers.values()].slice(0, 50);
}

function clickApplicationButton(label: string): { clicked: boolean } {
  if (/submit/i.test(label)) return { clicked: false };
  const button = Array.from(document.querySelectorAll<HTMLButtonElement | HTMLInputElement>("button, input[type='button'], input[type='submit']"))
    .find((element) => !element.disabled && element.getClientRects().length > 0
      && (element instanceof HTMLInputElement ? element.value : element.textContent ?? "").replace(/\s+/g, " ").trim().toLocaleLowerCase() === label.trim().toLocaleLowerCase());
  button?.click();
  return { clicked: Boolean(button) };
}

async function applyKnownCustomAnswers(answers: { workAuthorization: string; sponsorship: string; willingToRelocate: string; travelPreference: string }): Promise<{ filled: number }> {
  const visible = (element: Element) => element instanceof HTMLElement && !element.hidden && element.getClientRects().length > 0;
  const text = (element: Element) => (element.textContent ?? "").replace(/\s+/g, " ").trim();
  const fieldContainer = "[data-automation-id='formField'], .application-question, .application-field, .form-group, .field, fieldset, [role='group']";
  const blocked = /veteran|disab|gender|\bsex\b|race|ethnic|pronoun|birth|\bdob\b|marital|religion|national origin|eeo|equal employment/i;
  let filled = 0;
  const buttons = Array.from(document.querySelectorAll<HTMLElement>("button, [role='button']")).filter((button) =>
    visible(button) && /^(select|select one|choose|choose an option|please select)(\.\.\.)?$/i.test(text(button))
  );
  for (const button of buttons) {
    const container = button.closest<HTMLElement>(fieldContainer);
    const label = container?.querySelector<HTMLElement>("legend, label, [data-automation-id='formLabel']")?.innerText.trim() || button.getAttribute("aria-label") || "";
    if (!label || blocked.test(label)) continue;
    const answer = /authorized to work|legally authorized/i.test(label) ? (answers.workAuthorization ? "Yes" : "")
      : /sponsor/i.test(label) ? answers.sponsorship
      : /relocat/i.test(label) ? answers.willingToRelocate
      : /willing.*travel|able.*travel/i.test(label) ? (/^no$/i.test(answers.travelPreference) ? "No" : answers.travelPreference ? "Yes" : "")
      : "";
    if (!answer) continue;
    button.click();
    await new Promise((resolve) => setTimeout(resolve, 80));
    const option = Array.from(document.querySelectorAll<HTMLElement>("[role='option'], [role='menuitem'], li"))
      .find((item) => visible(item) && text(item).toLocaleLowerCase() === answer.toLocaleLowerCase());
    if (option) {
      option.click();
      filled += 1;
      await new Promise((resolve) => setTimeout(resolve, 80));
    } else {
      button.click();
    }
  }
  return { filled };
}

async function applySavedApplicationAnswers(bank: Record<string, string>): Promise<{ filled: number }> {
  const visible = (element: Element) => element instanceof HTMLElement && !element.hidden && element.getClientRects().length > 0;
  const text = (element: Element) => (element.textContent ?? "").replace(/\s+/g, " ").trim();
  const fieldContainer = "[data-automation-id='formField'], .application-question, .application-field, .form-group, .field, fieldset, [role='group']";
  const keyFor = (value: string) => value.toLocaleLowerCase().replace(/\*/g, "").replace(/[^a-z0-9]+/g, " ").trim().slice(0, 300);
  const questionFor = (element: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement) => {
    const container = element.closest<HTMLElement>(fieldContainer);
    return container?.querySelector<HTMLElement>("legend, [data-automation-id='formLabel']")?.innerText.trim()
      || element.labels?.[0]?.innerText.trim()
      || element.getAttribute("aria-label")?.trim()
      || element.getAttribute("placeholder")?.trim()
      || element.name || element.id;
  };
  let filled = 0;
  const controls = Array.from(document.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>("input, select, textarea"))
    .filter((element) => visible(element) && !element.disabled && !["hidden", "password", "file"].includes(element.type));
  const handledRadioGroups = new Set<string>();
  for (const element of controls) {
    const answer = bank[keyFor(questionFor(element))];
    if (!answer) continue;
    if (element instanceof HTMLInputElement && ["radio", "checkbox"].includes(element.type)) {
      const groupKey = element.name || element.id;
      if (handledRadioGroups.has(groupKey)) continue;
      handledRadioGroups.add(groupKey);
      const group = element.name ? controls.filter((item) => item instanceof HTMLInputElement && item.name === element.name) as HTMLInputElement[] : [element];
      const choice = group.find((item) => keyFor(item.labels?.[0]?.innerText || item.value) === keyFor(answer));
      if (choice && !choice.checked) {
        choice.click();
        filled += 1;
      }
      continue;
    }
    if (element.value.trim()) continue;
    let value = answer;
    if (element instanceof HTMLSelectElement) {
      const option = Array.from(element.options).find((item) => keyFor(item.text || item.value) === keyFor(answer));
      if (!option) continue;
      value = option.value;
    }
    const prototype = element instanceof HTMLSelectElement ? HTMLSelectElement.prototype
      : element instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(prototype, "value")?.set?.call(element, value);
    element.dispatchEvent(new Event("input", { bubbles: true }));
    element.dispatchEvent(new Event("change", { bubbles: true }));
    filled += 1;
  }

  const buttons = Array.from(document.querySelectorAll<HTMLElement>("button, [role='button']")).filter((button) =>
    visible(button) && /^(select|select one|choose|choose an option|please select)(\.\.\.)?$/i.test(text(button))
  );
  for (const button of buttons) {
    const container = button.closest<HTMLElement>(fieldContainer);
    const question = container?.querySelector<HTMLElement>("legend, label, [data-automation-id='formLabel']")?.innerText.trim() || button.getAttribute("aria-label") || "";
    const answer = bank[keyFor(question)];
    if (!answer) continue;
    button.click();
    await new Promise((resolve) => setTimeout(resolve, 80));
    const option = Array.from(document.querySelectorAll<HTMLElement>("[role='option'], [role='menuitem'], li"))
      .find((item) => visible(item) && keyFor(text(item)) === keyFor(answer));
    if (option) {
      option.click();
      filled += 1;
      await new Promise((resolve) => setTimeout(resolve, 80));
    } else {
      button.click();
    }
  }
  return { filled };
}

async function prepareApplicationResume(resumeId: string) {
  const source = resumeId ? await loadResumeFile(resumeId) : undefined;
  if (!source) throw new Error("The selected local resume could not be read. Import it again.");
  const stored = await chrome.storage.local.get(["approvedResumePatch", "currentJob", "localResumes"]);
  const patch = normalizeApprovedResumePatch(stored.approvedResumePatch);
  const job = normalizeCurrentJob(stored.currentJob);
  const resume = Array.isArray(stored.localResumes)
    ? stored.localResumes.find((item) => item && typeof item === "object" && (item as { id?: unknown }).id === resumeId) as { label?: unknown } | undefined
    : undefined;
  const useTailored = patch?.resumeId === resumeId && patch.jobSourceUrl === job.sourceUrl && typeof resume?.label === "string";
  return {
    bytes: useTailored ? createTailoredDocx(source.bytes, source.fileName, patch.originalText, patch.proposedText) : source.bytes,
    fileName: useTailored ? tailoredResumeFileName(resume.label as string, job.company, job.title) : source.fileName
  };
}

async function runJudgeDemoOperation(operation: string, payload: Record<string, unknown> = {}) {
  return chrome.runtime.sendMessage({ type: "JUDGE_DEMO_OPERATION", operation, ...payload }) as Promise<Record<string, unknown>>;
}

async function readApplicationFrame(tabId: number): Promise<ApplicationFrameSnapshot> {
  const [fieldResults, pageResults] = await Promise.all([
    chrome.scripting.executeScript({ target: { tabId, allFrames: true }, func: collectApplicationFields }),
    chrome.scripting.executeScript({ target: { tabId, allFrames: true }, func: inspectApplicationPage })
  ]);
  const fieldsByFrame = new Map(fieldResults.map((item) => [item.frameId, item.result ?? []]));
  const pagesByFrame = new Map(pageResults.flatMap((item) => item.result ? [[item.frameId, item.result] as const] : []));
  const frameIds = new Set([...fieldsByFrame.keys(), ...pagesByFrame.keys()]);
  const frames = [...frameIds].flatMap((frameId) => {
    const page = pagesByFrame.get(frameId);
    return page ? [{ frameId, fields: fieldsByFrame.get(frameId) ?? [], page }] : [];
  });
  const frame = pickApplicationFrame(frames);
  if (!frame) throw new Error("No supported application form was found. Open the application itself, then try again.");
  return frame;
}

chrome.runtime.onMessage.addListener((message: unknown, _sender, sendResponse) => {
  if (!message || typeof message !== "object") return;
  const request = message as { type?: unknown; entries?: unknown; resumeId?: unknown; label?: unknown };
  if (!["READ_CURRENT_JOB", "READ_TASK_PAGE_STATE", "SCAN_APPLICATION_FORM", "APPLY_APPLICATION_FORM", "FILL_KNOWN_CUSTOM_ANSWERS", "FILL_SAVED_APPLICATION_ANSWERS", "CAPTURE_PAGE_ANSWERS", "UPLOAD_APPLICATION_RESUME", "INSPECT_APPLICATION_PAGE", "CLICK_APPLICATION_BUTTON"].includes(String(request.type))) return;
  void (async () => {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      const demoUrl = chrome.runtime.getURL("judge-demo.html");
      if (!tab.id || (!tab.url?.startsWith("https://") && tab.url !== demoUrl)) throw new Error("Open a secure job posting or the fictional test page first.");
      if (tab.url === demoUrl) {
        if (request.type === "READ_CURRENT_JOB") {
          const response = await runJudgeDemoOperation(request.type);
          sendResponse(response.ok ? { ok: true, job: extractCurrentJob(response.snapshot as JobPageSnapshot) } : response);
        } else if (request.type === "FILL_KNOWN_CUSTOM_ANSWERS") {
          const vault = normalizeCandidateVault((await chrome.storage.local.get("candidateVault")).candidateVault);
          sendResponse(await runJudgeDemoOperation(request.type, { answers: {
            workAuthorization: vault.workAuthorization,
            sponsorship: vault.sponsorship,
            willingToRelocate: vault.willingToRelocate,
            travelPreference: vault.travelPreference
          } }));
        } else if (request.type === "FILL_SAVED_APPLICATION_ANSWERS") {
          const bank = normalizeApplicationAnswerBank((await chrome.storage.local.get("applicationAnswerBank")).applicationAnswerBank);
          sendResponse(await runJudgeDemoOperation(request.type, { bank }));
        } else if (request.type === "UPLOAD_APPLICATION_RESUME") {
          const resumeId = typeof request.resumeId === "string" ? request.resumeId : "";
          const { fileName, bytes } = await prepareApplicationResume(resumeId);
          sendResponse(await runJudgeDemoOperation(request.type, { fileName, bytes: Array.from(bytes) }));
        } else {
          sendResponse(await runJudgeDemoOperation(String(request.type), {
            entries: request.entries,
            label: request.label
          }));
        }
        return;
      }
      if (request.type === "READ_CURRENT_JOB") {
        const injections = await chrome.scripting.executeScript({ target: { tabId: tab.id, allFrames: true }, func: collectPageSnapshot });
        const frame = pickJobFrame(injections.flatMap((item) => item.result ? [{ frameId: item.frameId, snapshot: item.result }] : []));
        if (!frame) throw new Error("No readable job description was found on this page.");
        sendResponse({ ok: true, job: extractCurrentJob(frame.snapshot) });
      } else if (request.type === "READ_TASK_PAGE_STATE") {
        const frame = await readApplicationFrame(tab.id);
        sendResponse({ ok: true, fields: frame.fields, page: frame.page });
      } else if (request.type === "SCAN_APPLICATION_FORM") {
        const frame = await readApplicationFrame(tab.id);
        sendResponse({ ok: true, fields: frame.fields });
      } else if (request.type === "APPLY_APPLICATION_FORM") {
        const entries = Array.isArray(request.entries) ? request.entries.filter((entry): entry is AutofillEntry =>
          entry && typeof entry === "object"
          && Number.isInteger((entry as AutofillEntry).index)
          && typeof (entry as AutofillEntry).signature === "string"
          && typeof (entry as AutofillEntry).label === "string"
          && typeof (entry as AutofillEntry).value === "string"
          && ((entry as AutofillEntry).replaceExisting === undefined || typeof (entry as AutofillEntry).replaceExisting === "boolean")
        ).slice(0, 50) : [];
        const frame = await readApplicationFrame(tab.id);
        const [injection] = await chrome.scripting.executeScript({ target: { tabId: tab.id, frameIds: [frame.frameId] }, func: applyApplicationEntries, args: [entries] });
        sendResponse({ ok: true, ...injection.result });
      } else if (request.type === "FILL_KNOWN_CUSTOM_ANSWERS") {
        const vault = normalizeCandidateVault((await chrome.storage.local.get("candidateVault")).candidateVault);
        const answers = {
          workAuthorization: vault.workAuthorization,
          sponsorship: vault.sponsorship,
          willingToRelocate: vault.willingToRelocate,
          travelPreference: vault.travelPreference
        };
        const frame = await readApplicationFrame(tab.id);
        const [injection] = await chrome.scripting.executeScript({ target: { tabId: tab.id, frameIds: [frame.frameId] }, func: applyKnownCustomAnswers, args: [answers] });
        sendResponse({ ok: true, ...injection.result });
      } else if (request.type === "FILL_SAVED_APPLICATION_ANSWERS") {
        const bank = normalizeApplicationAnswerBank((await chrome.storage.local.get("applicationAnswerBank")).applicationAnswerBank);
        const frame = await readApplicationFrame(tab.id);
        const [injection] = await chrome.scripting.executeScript({ target: { tabId: tab.id, frameIds: [frame.frameId] }, func: applySavedApplicationAnswers, args: [bank] });
        sendResponse({ ok: true, ...injection.result });
      } else if (request.type === "CAPTURE_PAGE_ANSWERS") {
        const frame = await readApplicationFrame(tab.id);
        const [injection] = await chrome.scripting.executeScript({ target: { tabId: tab.id, frameIds: [frame.frameId] }, func: collectAnsweredApplicationFields });
        sendResponse({ ok: true, answers: injection.result });
      } else if (request.type === "UPLOAD_APPLICATION_RESUME") {
        const resumeId = typeof request.resumeId === "string" ? request.resumeId : "";
        const { fileName, bytes } = await prepareApplicationResume(resumeId);
        const frame = await readApplicationFrame(tab.id);
        const [injection] = await chrome.scripting.executeScript({ target: { tabId: tab.id, frameIds: [frame.frameId] }, func: uploadApplicationResume, args: [fileName, Array.from(bytes)] });
        sendResponse({ ok: true, ...injection.result });
      } else if (request.type === "INSPECT_APPLICATION_PAGE") {
        const frame = await readApplicationFrame(tab.id);
        sendResponse({ ok: true, state: frame.page });
      } else {
        const label = typeof request.label === "string" ? request.label.slice(0, 100) : "";
        const frame = await readApplicationFrame(tab.id);
        const [injection] = await chrome.scripting.executeScript({ target: { tabId: tab.id, frameIds: [frame.frameId] }, func: clickApplicationButton, args: [label] });
        sendResponse({ ok: true, ...injection.result });
      }
    } catch (error) {
      sendResponse({ ok: false, error: error instanceof Error ? error.message : "The active page could not be used." });
    }
  })();
  return true;
});

