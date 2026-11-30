const form = document.querySelector<HTMLFormElement>("#demo-application");
const applicationStep = document.querySelector<HTMLElement>("#application-step");
const reviewStep = document.querySelector<HTMLElement>("#review-step");
const reviewHeading = document.querySelector<HTMLElement>("#review-step h2");
const statusElement = document.querySelector<HTMLElement>("#demo-status");
const continueButton = document.querySelector<HTMLButtonElement>("#continue");
const resumeInput = document.querySelector<HTMLInputElement>("#resume");
const authorizationInput = document.querySelector<HTMLSelectElement>("#authorization");

if (!form || !applicationStep || !reviewStep || !reviewHeading || !statusElement || !continueButton || !resumeInput || !authorizationInput) {
  throw new Error("The fictional judge form is incomplete.");
}

const demoForm = form;
const demoReviewStep = reviewStep;
const demoResumeInput = resumeInput;
const demoAuthorizationInput = authorizationInput;

type DemoRequest = {
  type?: unknown;
  operation?: unknown;
  entries?: unknown;
  answers?: unknown;
  bank?: unknown;
  fileName?: unknown;
  bytes?: unknown;
  label?: unknown;
};

const fields = () => Array.from(demoForm.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>("input, select, textarea"))
  .filter((element) => element.type !== "file")
  .map((element, index) => {
    const type = element instanceof HTMLSelectElement ? "select" : element instanceof HTMLTextAreaElement ? "textarea" : element.type;
    return {
      index,
      signature: `${index}|${element.tagName}|${element.id}|${element.name}|${type}`,
      label: element.labels?.[0]?.innerText.trim() || element.name || element.id,
      name: element.name,
      id: element.id,
      autocomplete: element.autocomplete,
      type,
      value: element.value.trim(),
      options: element instanceof HTMLSelectElement ? Array.from(element.options, (option) => option.value || option.text) : [],
      required: element.required
    };
  });

const keyFor = (value: string) => value.toLocaleLowerCase().replace(/\*/g, "").replace(/[^a-z0-9]+/g, " ").trim().slice(0, 300);
const visible = (element: HTMLElement) => !element.hidden && element.getClientRects().length > 0;
const isLocalProtectedQuestion = (element: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement) =>
  /veteran|disab|race|ethnic/i.test(element.labels?.[0]?.innerText || element.name || element.id);

function pageState() {
  const questions = Array.from(demoForm.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>("input, select, textarea"))
    .filter((element) => element.required || isLocalProtectedQuestion(element));
  const missingRequired = questions
    .filter((element) => element.type !== "file" && visible(element) && !element.value.trim())
    .map((element) => element.labels?.[0]?.innerText.trim() || element.name || element.id);
  if (visible(demoResumeInput) && !demoResumeInput.files?.length) missingRequired.push("Resume (DOCX)");
  const buttons = Array.from(demoForm.querySelectorAll<HTMLButtonElement>("button")).filter(visible).map((button) => button.innerText.trim());
  return {
    url: location.href,
    site: "generic",
    atReview: !demoReviewStep.hidden,
    hasSubmit: buttons.some((label) => /^submit application$/i.test(label)),
    missingRequired,
    buttons
  };
}

function setElementValue(element: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement, value: string) {
  const prototype = element instanceof HTMLSelectElement ? HTMLSelectElement.prototype
    : element instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(prototype, "value")?.set?.call(element, value);
  element.dispatchEvent(new Event("input", { bubbles: true }));
  element.dispatchEvent(new Event("change", { bubbles: true }));
}

function applyEntries(rawEntries: unknown) {
  const current = fields();
  const elements = Array.from(demoForm.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>("input, select, textarea"))
    .filter((element) => element.type !== "file");
  const entries = Array.isArray(rawEntries) ? rawEntries : [];
  let filled = 0;
  for (const raw of entries) {
    if (!raw || typeof raw !== "object") continue;
    const entry = raw as { index?: unknown; signature?: unknown; value?: unknown };
    if (!Number.isInteger(entry.index) || typeof entry.signature !== "string" || typeof entry.value !== "string") continue;
    const index = entry.index as number;
    const element = elements[index];
    if (!element || element.value.trim() || current[index]?.signature !== entry.signature) continue;
    let value = entry.value.trim().slice(0, 200);
    if (element instanceof HTMLSelectElement) {
      const option = Array.from(element.options).find((item) => keyFor(item.text || item.value) === keyFor(value));
      if (!option) continue;
      value = option.value;
    }
    setElementValue(element, value);
    filled += 1;
  }
  return { ok: true, filled, skipped: entries.length - filled };
}

function fillSavedAnswers(rawBank: unknown) {
  const bank = rawBank && typeof rawBank === "object" ? rawBank as Record<string, unknown> : {};
  let filled = 0;
  for (const element of Array.from(demoForm.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>("input, select, textarea"))) {
    if (element.type === "file" || element.value.trim()) continue;
    const answer = bank[keyFor(element.labels?.[0]?.innerText || element.name || element.id)];
    if (typeof answer !== "string") continue;
    let value = answer;
    if (element instanceof HTMLSelectElement) {
      const option = Array.from(element.options).find((item) => keyFor(item.text || item.value) === keyFor(answer));
      if (!option) continue;
      value = option.value;
    }
    setElementValue(element, value);
    filled += 1;
  }
  return { ok: true, filled };
}

function capturedAnswers() {
  return Array.from(demoForm.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>("input, select, textarea"))
    .filter((element) => element.type !== "file" && element.value.trim())
    .map((element) => ({
      question: element.labels?.[0]?.innerText.trim() || element.name || element.id,
      answer: element instanceof HTMLSelectElement ? element.selectedOptions[0]?.text || element.value : element.value
    }));
}

chrome.runtime.onMessage.addListener((rawMessage: unknown, _sender, sendResponse) => {
  const message = rawMessage as DemoRequest;
  if (message?.type !== "JUDGE_DEMO_OPERATION") return;
  try {
    const operation = String(message.operation);
    if (operation === "READ_CURRENT_JOB") {
      sendResponse({
        ok: true,
        snapshot: {
          url: location.href,
          pageTitle: document.title,
          metaTitle: "",
          h1: "Senior Business Transformation Architect",
          companyText: "Northstar Health",
          jsonLd: Array.from(document.querySelectorAll<HTMLScriptElement>("script[type='application/ld+json']"), (script) => script.textContent ?? ""),
          visibleText: document.querySelector("main")?.textContent ?? ""
        }
      });
    } else if (operation === "READ_TASK_PAGE_STATE") {
      sendResponse({ ok: true, fields: fields(), page: pageState() });
    } else if (operation === "SCAN_APPLICATION_FORM") {
      sendResponse({ ok: true, fields: fields() });
    } else if (operation === "APPLY_APPLICATION_FORM") {
      sendResponse(applyEntries(message.entries));
    } else if (operation === "FILL_KNOWN_CUSTOM_ANSWERS") {
      const answers = message.answers && typeof message.answers === "object" ? message.answers as Record<string, unknown> : {};
      if (!demoAuthorizationInput.value && typeof answers.workAuthorization === "string" && answers.workAuthorization) setElementValue(demoAuthorizationInput, "Yes");
      sendResponse({ ok: true, filled: demoAuthorizationInput.value ? 1 : 0 });
    } else if (operation === "FILL_SAVED_APPLICATION_ANSWERS") {
      sendResponse(fillSavedAnswers(message.bank));
    } else if (operation === "CAPTURE_PAGE_ANSWERS") {
      sendResponse({ ok: true, answers: capturedAnswers() });
    } else if (operation === "UPLOAD_APPLICATION_RESUME") {
      if (demoResumeInput.files?.length) {
        sendResponse({ ok: true, uploaded: false, reason: "A resume is already attached." });
      } else if (typeof message.fileName !== "string" || !Array.isArray(message.bytes)) {
        sendResponse({ ok: false, error: "The local resume copy was unavailable." });
      } else {
        const transfer = new DataTransfer();
        transfer.items.add(new File([new Uint8Array(message.bytes as number[])], message.fileName, {
          type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        }));
        demoResumeInput.files = transfer.files;
        demoResumeInput.dispatchEvent(new Event("change", { bubbles: true }));
        sendResponse({ ok: true, uploaded: true, reason: `${message.fileName} was added locally.` });
      }
    } else if (operation === "INSPECT_APPLICATION_PAGE") {
      sendResponse({ ok: true, state: pageState() });
    } else if (operation === "CLICK_APPLICATION_BUTTON") {
      const label = typeof message.label === "string" ? message.label.trim() : "";
      const button = Array.from(demoForm.querySelectorAll<HTMLButtonElement>("button"))
        .find((item) => !/submit/i.test(label) && visible(item) && item.innerText.trim().toLocaleLowerCase() === label.toLocaleLowerCase());
      button?.click();
      sendResponse({ ok: true, clicked: Boolean(button) });
    }
  } catch (error) {
    sendResponse({ ok: false, error: error instanceof Error ? error.message : "The fictional test page could not be used." });
  }
});

continueButton.addEventListener("click", () => {
  if (!form.reportValidity()) return;
  applicationStep.hidden = true;
  reviewStep.hidden = false;
  reviewHeading.focus();
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  statusElement.textContent = "Fictional demo only. Nothing was submitted.";
});
