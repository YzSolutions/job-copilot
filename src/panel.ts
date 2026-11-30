import { initializeApp } from "firebase/app";
import {
  getAI,
  getGenerativeModel,
  GoogleAIBackend,
  InferenceMode,
  InferenceSource
} from "firebase/ai";
import {
  CustomProvider,
  initializeAppCheck,
} from "firebase/app-check";
import { cloudFixture, fictionalJob, fictionalResumes } from "./fixtures.js";
import {
  buildCloudPrompt,
  buildLocalPrompt,
  buildLocalTailoringPlanPrompt,
  cloudRequestContainsKnownPrivateValue,
  matchSchema,
  normalizeApprovedResumePatch,
  normalizeCloudTailoringRequest,
  parseLocalTailoringPlan,
  parseMatchResult,
  parseResumePatch,
  patchSchema,
  pickBestMatch,
  tailoringPlanSchema,
  type CloudTailoringRequest,
  type ApprovedResumePatch,
  type LocalTailoringPlan,
  type MatchResult,
  type ResumePatch
} from "./prompts.js";
import {
  firebaseConfig,
  hasFirebaseConfig
} from "./firebase-config.js";
import { exchangeAppCheckDebugToken } from "./app-check.js";
import { createTailoredDocx, mergeResumes, parseDocxBytes, tailoredResumeFileName } from "./docx.js";
import { loadResumeFile, saveResumeFile } from "./resume-store.js";
import { nanoUnavailableMessage, needsCloudChoice } from "./nano.js";
import type { Resume } from "./prompts.js";
import {
  completedVaultFields,
  emptyCandidateVault,
  missingCandidateVaultFields,
  normalizeCandidateVault,
  type CandidateVault
} from "./vault.js";
import {
  currentJobPrompt,
  emptyCurrentJob,
  normalizeCurrentJob,
  type CurrentJob
} from "./job.js";
import {
  buildAutofillPlan
} from "./autofill.js";
import {
  applicationQuestionKey,
  applicationTaskFingerprint,
  applicationTaskDecisionSchema,
  buildApplicationTaskPrompt,
  buildApplicationTaskState,
  humanApplicationTaskDecision,
  isApplicationQuestionResolved,
  nextApplicationTaskRepeat,
  normalizeApplicationAnswerBank,
  normalizeCapturedApplicationAnswers,
  parseApplicationTaskDecision,
  rememberApplicationAnswer,
  type ApplicationTaskDecision,
  type ApplicationTaskState
} from "./application-guide.js";

declare const __APP_CHECK_DEBUG__: boolean | string;
declare global {
  interface Window {
    LanguageModel?: {
      availability: (options?: {
        expectedInputs?: Array<{ type: "text"; languages: string[] }>;
        expectedOutputs?: Array<{ type: "text"; languages: string[] }>;
      }) => Promise<string>;
    };
  }
}

const localButton = document.querySelector<HTMLButtonElement>("#run-local")!;
const cloudButton = document.querySelector<HTMLButtonElement>("#run-cloud")!;
const consentDialog = document.querySelector<HTMLDialogElement>("#cloud-consent")!;
const consentPreview = document.querySelector<HTMLElement>("#consent-preview")!;
const result = document.querySelector<HTMLElement>("#result")!;
const badge = document.querySelector<HTMLElement>("#source-badge")!;
const setupMessage = document.querySelector<HTMLElement>("#setup-message")!;
const nanoStatus = document.querySelector<HTMLElement>("#nano-status")!;
const routeMessage = document.querySelector<HTMLElement>("#route-message")!;
const cloudFallbackButton = document.querySelector<HTMLButtonElement>("#cloud-fallback")!;
const resumeFiles = document.querySelector<HTMLInputElement>("#resume-files")!;
const resumeStatus = document.querySelector<HTMLElement>("#resume-status")!;
const localDescription = document.querySelector<HTMLElement>("#local-description")!;
const vaultForm = document.querySelector<HTMLFormElement>("#candidate-vault")!;
const vaultStatus = document.querySelector<HTMLElement>("#vault-status")!;
const readJobButton = document.querySelector<HTMLButtonElement>("#read-job")!;
const currentJobForm = document.querySelector<HTMLFormElement>("#current-job")!;
const jobStatus = document.querySelector<HTMLElement>("#job-status")!;
const cloudForm = document.querySelector<HTMLFormElement>("#cloud-tailoring")!;
const cloudDemoButton = document.querySelector<HTMLButtonElement>("#load-cloud-demo")!;
const cloudStatus = document.querySelector<HTMLElement>("#cloud-status")!;
const tailoringJobRequirements = document.querySelector<HTMLTextAreaElement>("#tailor-job-requirements")!;
const tailoringResumeSection = document.querySelector<HTMLTextAreaElement>("#tailor-resume-section")!;
const tailoringEvidence = document.querySelector<HTMLTextAreaElement>("#tailor-evidence")!;
const candidateInsights = document.querySelector<HTMLElement>("#candidate-insights")!;
const candidateProfile = document.querySelector<HTMLElement>("#candidate-profile")!;
const resumeRecommendation = document.querySelector<HTMLElement>("#resume-recommendation")!;
const autofillStatus = document.querySelector<HTMLElement>("#autofill-status")!;
const applicationResume = document.querySelector<HTMLSelectElement>("#application-resume")!;
const uploadResumeButton = document.querySelector<HTMLButtonElement>("#upload-application-resume")!;
const resumeUploadStatus = document.querySelector<HTMLElement>("#resume-upload-status")!;
const guidedApplicationButton = document.querySelector<HTMLButtonElement>("#run-guided-application")!;
const downloadResumeButton = document.querySelector<HTMLButtonElement>("#download-resume")!;
const exportStatus = document.querySelector<HTMLElement>("#export-status")!;
const buildInfo = document.querySelector<HTMLElement>("#build-info")!;
const savedAnswersStatus = document.querySelector<HTMLElement>("#saved-answers-status")!;
const cloudTools = document.querySelector<HTMLElement>("#cloud-tools")!;
const improvementModeNote = document.querySelector<HTMLElement>("#improvement-mode-note")!;
const useOriginalResumeButton = document.querySelector<HTMLButtonElement>("#use-original-resume")!;
const openJudgeDemoButton = document.querySelector<HTMLButtonElement>("#open-judge-demo")!;
const workflowProgress = document.querySelector<HTMLProgressElement>("#workflow-progress")!;
const progressStatus = document.querySelector<HTMLElement>("#progress-status")!;
const progressNext = document.querySelector<HTMLElement>("#progress-next")!;
const progressSteps = Array.from(document.querySelectorAll<HTMLElement>("[data-progress-step]"));
const tabButtons = Array.from(document.querySelectorAll<HTMLButtonElement>("[data-tab]"));
const tabPanels = Array.from(document.querySelectorAll<HTMLElement>("[data-panel]"));
const aiModeInputs = Array.from(document.querySelectorAll<HTMLInputElement>("input[name='ai-mode']"));

let ai: ReturnType<typeof getAI> | undefined;
let localResumes: Resume[] = [];
let currentJob: CurrentJob = emptyCurrentJob;
let candidateVault: CandidateVault = emptyCandidateVault;
let pendingCloudRequest: CloudTailoringRequest | undefined;
let pendingCloudResumeId: string | undefined;
let applicationReadyResumeIds = new Set<string>();
let selectedApplicationResumeId = "";
let localTailoringPlan: (LocalTailoringPlan & { resumeId: string; jobSourceUrl: string }) | undefined;
let proposedResumePatch: ApprovedResumePatch | undefined;
let approvedResumePatch: ApprovedResumePatch | undefined;
let jobIsDraft = false;
type WorkflowStep = 1 | 2 | 3 | 4 | 5;
let currentWorkflowStep: WorkflowStep = 1;
const privateJudgeBuild = typeof __APP_CHECK_DEBUG__ === "string" && Boolean(__APP_CHECK_DEBUG__);
const resumeStorageKey = "localResumes";
const vaultStorageKey = "candidateVault";
const jobStorageKey = "currentJob";
const tailoringPlanStorageKey = "localTailoringPlan";
const approvedPatchStorageKey = "approvedResumePatch";
const answerBankStorageKey = "applicationAnswerBank";
const aiModeStorageKey = "aiMode";
const selectedResumeStorageKey = "selectedApplicationResume";
const workflowProgressStorageKey = "workflowProgress";
const retiredStorageKeys = ["trackedApplications"];

const workflowStages: Record<WorkflowStep, { label: string; next: string; target: string }> = {
  1: { label: "Review job", next: "Next: read the open job page", target: "step-review" },
  2: { label: "Improve resume", next: "Next: review suggestions or use the original", target: "improvement-section" },
  3: { label: "Select and upload", next: "Next: select and upload the resume", target: "step-resume" },
  4: { label: "Fill and answer", next: "Next: fill the form and answer new questions", target: "step-fill" },
  5: { label: "Review and submit", next: "Next: review every answer and submit yourself", target: "step-review-submit" }
};

function renderWorkflowProgress(step: WorkflowStep) {
  currentWorkflowStep = step;
  workflowProgress.value = step;
  workflowProgress.textContent = `Step ${step} of 5`;
  progressStatus.textContent = `Step ${step} of 5 · ${workflowStages[step].label}`;
  progressNext.textContent = workflowStages[step].next;
  for (const item of progressSteps) {
    const itemStep = Number(item.dataset.progressStep);
    item.dataset.state = itemStep < step ? "completed" : itemStep === step ? "current" : "upcoming";
    if (itemStep === step) item.setAttribute("aria-current", "step");
    else item.removeAttribute("aria-current");
  }
}

async function setWorkflowProgress(step: WorkflowStep, scroll = false) {
  renderWorkflowProgress(step);
  if (currentJob.sourceUrl) {
    await chrome.storage.local.set({ [workflowProgressStorageKey]: { jobSourceUrl: currentJob.sourceUrl, step } });
  }
  if (scroll) document.getElementById(workflowStages[step].target)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function loadWorkflowProgress() {
  const stored = (await chrome.storage.local.get(workflowProgressStorageKey))[workflowProgressStorageKey];
  const source = stored && typeof stored === "object" ? stored as Record<string, unknown> : {};
  const step = source.jobSourceUrl === currentJob.sourceUrl && [1, 2, 3, 4, 5].includes(Number(source.step))
    ? Number(source.step) as WorkflowStep
    : currentJob.description ? 2 : 1;
  renderWorkflowProgress(step);
}

function setState(source: "ON_DEVICE" | "IN_CLOUD" | "UNAVAILABLE" | "ERROR", message: string) {
  badge.textContent = source.replace("_", " ");
  badge.dataset.source = source;
  result.textContent = message;
}

function selectTab(name: string) {
  for (const button of tabButtons) {
    const selected = button.dataset.tab === name;
    button.setAttribute("aria-selected", String(selected));
    button.tabIndex = selected ? 0 : -1;
  }
  for (const panel of tabPanels) panel.hidden = panel.dataset.panel !== name;
}

function setAiMode(mode: "offline" | "online") {
  for (const input of aiModeInputs) input.checked = input.value === mode;
  cloudTools.hidden = false;
  improvementModeNote.textContent = mode === "online"
    ? "Job CoPilot recommends a resume locally. After approval, cloud Gemini prepares the wording first and Nano automatically takes over if cloud AI is unavailable."
    : "Job CoPilot recommends and rewrites on this device with Nano. You can skip changes and use the original.";
  refreshImprovementControls();
}

function refreshImprovementControls() {
  const contentReady = Boolean(
    currentJob.description && !jobIsDraft
    && tailoringJobRequirements.value.trim()
    && tailoringResumeSection.value.trim()
    && tailoringEvidence.value.trim()
  );
  cloudButton.disabled = !ai || !contentReady;
  useOriginalResumeButton.disabled = !currentJob.description || jobIsDraft || !applicationReadyResumeIds.size;
}

let applicationRunning = false;
function refreshApplicationControls() {
  const ready = Boolean(currentJob.description && !jobIsDraft && applicationReadyResumeIds.has(applicationResume.value));
  guidedApplicationButton.disabled = applicationRunning || !ready;
  uploadResumeButton.disabled = !ready;
  if (applicationRunning) {
    refreshImprovementControls();
    return;
  }
  if (ready) autofillStatus.textContent = "Ready to fill the visible application form.";
  else if (!currentJob.description || jobIsDraft) autofillStatus.textContent = "Review this page first.";
  else if (!applicationReadyResumeIds.size) autofillStatus.textContent = "Re-import a resume in My details before starting.";
  else autofillStatus.textContent = "Choose the resume to use for this job.";
  refreshImprovementControls();
}

function initializeFirebase() {
  if (!hasFirebaseConfig) {
    setupMessage.hidden = false;
    localButton.disabled = true;
    cloudButton.disabled = true;
    return;
  }

  const app = initializeApp(firebaseConfig);
  if (privateJudgeBuild) {
    initializeAppCheck(app, {
      provider: new CustomProvider({
        getToken: () => exchangeAppCheckDebugToken(firebaseConfig, __APP_CHECK_DEBUG__ as string)
      }),
      isTokenAutoRefreshEnabled: true
    });
    setupMessage.hidden = false;
    setupMessage.textContent = "Private judge build: cloud AI is protected by a registered App Check debug token.";
  } else {
    setupMessage.hidden = false;
    setupMessage.textContent = "Public build: Nano handles resume work on-device. Cloud Gemini is used only by the protected private judge build.";
    cloudStatus.textContent = "Cloud Gemini is unavailable in this public build. Resume rewriting will automatically use Nano.";
  }
  ai = getAI(app, { backend: new GoogleAIBackend() });
}

function showBuildInfo() {
  const manifest = chrome.runtime.getManifest();
  buildInfo.textContent = `Job CoPilot ${manifest.version} • ${privateJudgeBuild ? "Private Judge" : "Public"}`;
}

async function requestActivePageAccess(): Promise<boolean> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab.url === chrome.runtime.getURL("judge-demo.html")) return true;
  return chrome.permissions.request({ origins: ["https://*/*"] });
}

async function refreshNanoStatus() {
  let availability = "unavailable";
  try {
    availability = window.LanguageModel
      ? await window.LanguageModel.availability({
          expectedInputs: [{ type: "text", languages: ["en"] }],
          expectedOutputs: [{ type: "text", languages: ["en"] }]
        })
      : "unsupported";
  } catch {
    availability = "unavailable";
  }
  nanoStatus.textContent = availability;
  const unavailable = needsCloudChoice(availability);
  routeMessage.hidden = !unavailable;
  cloudFallbackButton.hidden = !unavailable || !privateJudgeBuild;
  routeMessage.textContent = routeMessage.hidden
    ? ""
    : nanoUnavailableMessage(privateJudgeBuild);
}

cloudFallbackButton.addEventListener("click", () => {
  setAiMode("online");
  void chrome.storage.local.set({ [aiModeStorageKey]: "online" });
  document.querySelector("#improvement-section")?.scrollIntoView({ behavior: "smooth", block: "start" });
  tailoringJobRequirements.focus();
});

openJudgeDemoButton.addEventListener("click", () => {
  void chrome.tabs.create({ url: chrome.runtime.getURL("judge-demo.html") });
});

function showResumeStatus() {
  const missingFiles = localResumes.length - applicationReadyResumeIds.size;
  resumeStatus.textContent = localResumes.length
    ? `${applicationReadyResumeIds.size} complete DOCX cop${applicationReadyResumeIds.size === 1 ? "y" : "ies"} saved offline.${missingFiles ? ` Re-import ${missingFiles} older resume${missingFiles === 1 ? "" : "s"} once to save the complete file.` : " Ready when you choose Upload selected resume."}`
    : "No resumes loaded yet.";
  const jobName = currentJob.description ? `${currentJob.title || "the reviewed job"}${currentJob.company ? ` at ${currentJob.company}` : ""}` : "the fictional transformation role";
  localDescription.textContent = localResumes.length
    ? `${localResumes.length} resume copies are stored locally. Choose one for ${jobName}; Nano guides application tasks and cloud Gemini is the fallback when needed.`
    : `Two fictional resumes are compared to ${jobName}.`;
  const selected = applicationResume.value || selectedApplicationResumeId || localTailoringPlan?.resumeId || "";
  applicationResume.replaceChildren(new Option("Choose a resume", ""));
  for (const resume of localResumes) {
    const improved = approvedResumePatch?.resumeId === resume.id && approvedResumePatch.jobSourceUrl === currentJob.sourceUrl;
    const option = new Option(`${resume.label}${improved ? " — improved copy ready" : applicationReadyResumeIds.has(resume.id) ? "" : " — re-import needed"}`, resume.id);
    option.disabled = !applicationReadyResumeIds.has(resume.id);
    applicationResume.add(option);
  }
  const fallback = localResumes.find((resume) => applicationReadyResumeIds.has(resume.id))?.id ?? "";
  applicationResume.value = applicationReadyResumeIds.has(selected) ? selected : fallback;
  selectedApplicationResumeId = applicationResume.value;
  refreshApplicationControls();
}

function showCurrentJob() {
  for (const [name, value] of Object.entries(currentJob)) {
    const field = currentJobForm.elements.namedItem(name);
    if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) field.value = value;
  }
  currentJobForm.hidden = !currentJob.description;
  jobStatus.textContent = currentJob.description
    ? jobIsDraft
      ? `Review the detected details for ${currentJob.title || "this job"}.`
      : `Reviewed: ${currentJob.title || "Untitled job"}${currentJob.company ? ` · ${currentJob.company}` : ""}`
    : "No job reviewed yet.";
  if (!tailoringJobRequirements.value && currentJob.description) {
    tailoringJobRequirements.value = currentJobPrompt(currentJob).slice(0, 6000);
  }
  showResumeStatus();
  refreshApplicationControls();
}

function showLocalTailoringPlan() {
  const appliesToCurrentJob = localTailoringPlan && localTailoringPlan.jobSourceUrl === currentJob.sourceUrl;
  candidateInsights.hidden = !appliesToCurrentJob;
  if (!appliesToCurrentJob || !localTailoringPlan) {
    resumeRecommendation.textContent = currentJob.description
      ? "Resume suggestions are being prepared. You can still choose any available resume."
      : "Review the job to get a resume recommendation.";
    refreshImprovementControls();
    return;
  }
  const recommended = localResumes.find((resume) => resume.id === localTailoringPlan?.resumeId);
  if (recommended && applicationReadyResumeIds.has(recommended.id)) {
    applicationResume.value = recommended.id;
    selectedApplicationResumeId = recommended.id;
    void chrome.storage.local.set({ [selectedResumeStorageKey]: recommended.id });
    resumeRecommendation.textContent = `Recommended: ${recommended.label}. Keep it selected or choose another resume below.`;
  }
  candidateProfile.textContent = `${localTailoringPlan.professionalProfile}\n\nSkills: ${localTailoringPlan.skills.join(", ")}\n\nWhy this section: ${localTailoringPlan.reason}`;
  tailoringJobRequirements.value = localTailoringPlan.jobRequirement;
  tailoringResumeSection.value = localTailoringPlan.sectionText;
  tailoringEvidence.value = localTailoringPlan.verifiedEvidence;
  refreshApplicationControls();
  refreshImprovementControls();
}

async function refreshExportAvailability() {
  const patch = proposedResumePatch?.jobSourceUrl === currentJob.sourceUrl
    ? proposedResumePatch
    : approvedResumePatch?.jobSourceUrl === currentJob.sourceUrl ? approvedResumePatch : undefined;
  if (!patch) {
    downloadResumeButton.disabled = true;
    downloadResumeButton.textContent = "Confirm changes and create resume";
    exportStatus.textContent = "Prepare improved wording, review it, then confirm the changes to create a new DOCX.";
    return;
  }
  const source = await loadResumeFile(patch.resumeId).catch(() => undefined);
  downloadResumeButton.disabled = !source;
  downloadResumeButton.textContent = proposedResumePatch ? "Confirm changes and create resume" : "Download improved resume again";
  exportStatus.textContent = source
    ? proposedResumePatch
      ? "Review the proposed wording above. Confirming creates a new DOCX and leaves the original unchanged."
      : approvedResumePatch?.exportedFileName
        ? `Improved resume ready. Last downloaded as ${approvedResumePatch.exportedFileName}.`
        : "Improved resume and original DOCX are ready locally."
    : "Re-import the selected DOCX once so its original formatting can be used. No file was sent anywhere.";
}

async function clearApprovedResumePatch() {
  proposedResumePatch = undefined;
  approvedResumePatch = undefined;
  await chrome.storage.local.remove(approvedPatchStorageKey);
  await refreshExportAvailability();
}

async function clearLocalTailoringPlan() {
  localTailoringPlan = undefined;
  candidateInsights.hidden = true;
  await chrome.storage.local.remove(tailoringPlanStorageKey);
  await clearApprovedResumePatch();
}

async function loadCurrentJob() {
  currentJob = normalizeCurrentJob((await chrome.storage.local.get(jobStorageKey))[jobStorageKey]);
  showCurrentJob();
}

async function loadLocalResumes() {
  const stored = (await chrome.storage.local.get(resumeStorageKey))[resumeStorageKey];
  localResumes = Array.isArray(stored)
    ? stored.filter((resume): resume is Resume =>
        typeof resume?.id === "string" && typeof resume?.label === "string" && typeof resume?.professionalText === "string"
      ).slice(0, 5)
    : [];
  const available = await Promise.all(localResumes.map(async (resume) => [resume.id, Boolean(await loadResumeFile(resume.id).catch(() => undefined))] as const));
  applicationReadyResumeIds = new Set(available.filter(([, ready]) => ready).map(([id]) => id));
  const selected = (await chrome.storage.local.get(selectedResumeStorageKey))[selectedResumeStorageKey];
  if (typeof selected === "string") selectedApplicationResumeId = selected;
  showResumeStatus();
}

async function loadSavedAnswerCount() {
  const bank = normalizeApplicationAnswerBank((await chrome.storage.local.get(answerBankStorageKey))[answerBankStorageKey]);
  const count = Object.keys(bank).length;
  savedAnswersStatus.textContent = count
    ? `${count} additional answer${count === 1 ? "" : "s"} saved locally and ready to reuse.`
    : "No additional application answers saved yet.";
}

async function saveVisiblePageAnswers(): Promise<number> {
  const response = await chrome.runtime.sendMessage({ type: "CAPTURE_PAGE_ANSWERS" }) as { ok?: boolean; answers?: unknown; error?: string };
  if (!response.ok) throw new Error(response.error || "The visible answers could not be saved.");
  const captured = normalizeCapturedApplicationAnswers(response.answers);
  if (!captured.length) return 0;
  let bank = normalizeApplicationAnswerBank((await chrome.storage.local.get(answerBankStorageKey))[answerBankStorageKey]);
  for (const { question, answer } of captured) bank = rememberApplicationAnswer(bank, question, answer);
  await chrome.storage.local.set({ [answerBankStorageKey]: bank });
  await loadSavedAnswerCount();
  return captured.length;
}

async function readApplicationTaskState(resumeId = applicationResume.value) {
  const response = await chrome.runtime.sendMessage({ type: "READ_TASK_PAGE_STATE" }) as { ok?: boolean; fields?: unknown; page?: unknown; error?: string };
  if (!response.ok) throw new Error(response.error || "The application page could not be read.");
  return buildApplicationTaskState(
    currentJob,
    response.fields,
    response.page,
    localResumes.map((resume) => ({ id: resume.id, label: resume.label, ready: applicationReadyResumeIds.has(resume.id) })),
    resumeId
  );
}

function showTaskSource(source: "ON_DEVICE" | "IN_CLOUD" | "UNAVAILABLE") {
  badge.textContent = source.replace("_", " ");
  badge.dataset.source = source;
}

async function withTimeout<T>(promise: Promise<T>, milliseconds: number): Promise<T> {
  let timer: number | undefined;
  const timeout = new Promise<T>((_, reject) => {
    timer = window.setTimeout(() => reject(new Error("AI response timed out.")), milliseconds);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    if (timer !== undefined) window.clearTimeout(timer);
  }
}

async function createApplicationNanoModel() {
  if (!ai) return undefined;
  const model = getGenerativeModel(ai, {
    mode: InferenceMode.ONLY_ON_DEVICE,
    onDeviceParams: {
      createOptions: {
        expectedInputs: [{ type: "text", languages: ["en"] }],
        expectedOutputs: [{ type: "text", languages: ["en"] }]
      },
      promptOptions: { responseConstraint: applicationTaskDecisionSchema }
    }
  });
  await withTimeout(model.initializeDeviceModel(), 15_000);
  return model;
}

function createApplicationCloudModel() {
  if (!ai || !privateJudgeBuild) return undefined;
  return getGenerativeModel(ai, {
    mode: InferenceMode.ONLY_IN_CLOUD,
    inCloudParams: {
      model: "gemini-3.5-flash-lite",
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: applicationTaskDecisionSchema
      }
    }
  });
}

async function scoreResumesWithModel(
  model: ReturnType<typeof getGenerativeModel>,
  source: InferenceSource,
  resumes: Resume[],
  jobDescription: string,
  progress: (resume: Resume, index: number) => void
): Promise<MatchResult> {
  const scores: MatchResult[] = [];
  for (const [index, resume] of resumes.entries()) {
    progress(resume, index);
    const response = await model.generateContent(buildLocalPrompt(jobDescription, [resume]));
    if (response.response.inferenceSource !== source) throw new Error("Resume matching used the wrong AI source.");
    scores.push(parseMatchResult(response.response.text(), [resume.id]));
  }
  return pickBestMatch(scores);
}

async function waitForHumanAnswer(questions: string[]): Promise<void> {
  for (let attempt = 0; attempt < 1200; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 500));
    const task = await readApplicationTaskState().catch(() => undefined);
    if (!task) continue;
    if (questions.every((question) => isApplicationQuestionResolved(question, task.page))) {
      await saveVisiblePageAnswers();
      return;
    }
  }
  throw new Error("Job CoPilot stopped waiting after 10 minutes. Choose Continue application when you are ready.");
}

async function waitForApplicationChange(previous: ApplicationTaskState, resumeId: string): Promise<ApplicationTaskState> {
  const fingerprint = applicationTaskFingerprint(previous);
  for (let attempt = 0; attempt < 20; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 250));
    const current = await readApplicationTaskState(resumeId).catch(() => undefined);
    if (current && applicationTaskFingerprint(current) !== fingerprint) return current;
  }
  throw new Error("The page did not change after Continue. Resolve any visible validation message, then choose Continue application.");
}

async function loadLocalTailoringPlan() {
  const stored = (await chrome.storage.local.get(tailoringPlanStorageKey))[tailoringPlanStorageKey];
  const source = stored && typeof stored === "object" ? stored as Record<string, unknown> : {};
  localTailoringPlan =
    typeof source.professionalProfile === "string" &&
    Array.isArray(source.skills) && source.skills.every((skill) => typeof skill === "string") &&
    typeof source.jobRequirement === "string" &&
    typeof source.sectionText === "string" &&
    typeof source.verifiedEvidence === "string" &&
    typeof source.reason === "string" &&
    typeof source.resumeId === "string" &&
    typeof source.jobSourceUrl === "string"
      ? source as LocalTailoringPlan & { resumeId: string; jobSourceUrl: string }
      : undefined;
  showLocalTailoringPlan();
  showResumeStatus();
}

async function loadApprovedResumePatch() {
  const stored = (await chrome.storage.local.get(approvedPatchStorageKey))[approvedPatchStorageKey];
  approvedResumePatch = normalizeApprovedResumePatch(stored);
  showResumeStatus();
  await refreshExportAvailability();
}

async function loadCandidateVault() {
  const stored = (await chrome.storage.local.get(vaultStorageKey))[vaultStorageKey];
  candidateVault = normalizeCandidateVault(stored);
  for (const [name, value] of Object.entries(candidateVault)) {
    const field = vaultForm.elements.namedItem(name);
    if (field instanceof HTMLInputElement || field instanceof HTMLSelectElement) field.value = value;
  }
  const completed = completedVaultFields(candidateVault);
  const missing = missingCandidateVaultFields(candidateVault);
  vaultStatus.textContent = completed
    ? `${completed} of ${Object.keys(emptyCandidateVault).length} reusable fields saved locally.${missing.length ? ` Still needed: ${missing.join(", ")}.` : " Profile complete."}`
    : "No candidate details saved yet.";
}

vaultForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  candidateVault = normalizeCandidateVault(Object.fromEntries(new FormData(vaultForm)));
  await chrome.storage.local.set({ [vaultStorageKey]: candidateVault });
  const missing = missingCandidateVaultFields(candidateVault);
  vaultStatus.textContent = `${completedVaultFields(candidateVault)} of ${Object.keys(emptyCandidateVault).length} reusable fields saved locally.${missing.length ? ` Still needed: ${missing.join(", ")}.` : " Profile complete."}`;
});

for (const button of tabButtons) button.addEventListener("click", () => selectTab(button.dataset.tab || "apply"));

for (const input of aiModeInputs) input.addEventListener("change", async () => {
  if (!input.checked || (input.value !== "offline" && input.value !== "online")) return;
  setAiMode(input.value);
  await chrome.storage.local.set({ [aiModeStorageKey]: input.value });
});

applicationResume.addEventListener("change", async () => {
  selectedApplicationResumeId = applicationResume.value;
  await chrome.storage.local.set({ [selectedResumeStorageKey]: selectedApplicationResumeId });
  if (proposedResumePatch && proposedResumePatch.resumeId !== selectedApplicationResumeId) {
    proposedResumePatch = undefined;
    cloudStatus.textContent = "The resume selection changed. Prepare new wording if you want to improve this resume.";
    await refreshExportAvailability();
  }
  const selected = localResumes.find((resume) => resume.id === selectedApplicationResumeId);
  const recommended = localResumes.find((resume) => resume.id === localTailoringPlan?.resumeId);
  if (selected) {
    resumeRecommendation.textContent = selected.id === recommended?.id
      ? `Recommended: ${selected.label}.`
      : `Selected instead: ${selected.label}${recommended ? `. Job CoPilot recommended ${recommended.label}.` : "."}`;
    resumeUploadStatus.textContent = "Selected only. Choose Upload selected resume when the resume field is visible.";
    if (currentWorkflowStep === 2) await setWorkflowProgress(3);
  }
  refreshApplicationControls();
});

useOriginalResumeButton.addEventListener("click", async () => {
  const selected = localResumes.find((resume) => resume.id === applicationResume.value);
  if (!selected) {
    resumeRecommendation.textContent = "Choose an available resume before continuing.";
    applicationResume.focus();
    return;
  }
  await clearApprovedResumePatch();
  showResumeStatus();
  resumeRecommendation.textContent = `Using the original ${selected.label} resume. No wording changes will be applied.`;
  await setWorkflowProgress(3, true);
});

uploadResumeButton.addEventListener("click", async () => {
  const resumeId = applicationResume.value;
  if (!applicationReadyResumeIds.has(resumeId)) {
    resumeUploadStatus.textContent = "Choose an available resume first.";
    applicationResume.focus();
    return;
  }
  const granted = await requestActivePageAccess();
  if (!granted) {
    resumeUploadStatus.textContent = "Allow Job CoPilot to use this job site, then try again.";
    return;
  }
  uploadResumeButton.disabled = true;
  resumeUploadStatus.textContent = "Looking for an empty resume upload field…";
  try {
    const response = await chrome.runtime.sendMessage({ type: "UPLOAD_APPLICATION_RESUME", resumeId }) as { ok?: boolean; uploaded?: boolean; reason?: string; error?: string };
    if (!response.ok) throw new Error(response.error || "The selected resume could not be used.");
    if (response.uploaded) {
      resumeUploadStatus.textContent = response.reason || "The selected resume was uploaded.";
      await setWorkflowProgress(4, true);
    } else if (/already attached/i.test(response.reason || "")) {
      resumeUploadStatus.textContent = response.reason || "A resume is already attached.";
      await setWorkflowProgress(4, true);
    } else {
      resumeUploadStatus.textContent = `${response.reason || "Job CoPilot could not find an empty resume upload field."} Upload the selected file manually on the job site; filling will continue when the field is complete.`;
    }
  } catch (error) {
    resumeUploadStatus.textContent = `${error instanceof Error ? error.message : "The resume could not be uploaded."} Upload it manually on the job site.`;
  } finally {
    refreshApplicationControls();
  }
});

guidedApplicationButton.addEventListener("click", async () => {
  const resumeId = applicationResume.value;
  if (!currentJob.description) {
    autofillStatus.textContent = "Review this page before starting the application.";
    readJobButton.focus();
    return;
  }
  if (!applicationReadyResumeIds.has(resumeId)) {
    autofillStatus.textContent = "Choose an available resume, or re-import it in My details.";
    applicationResume.focus();
    return;
  }
  const granted = await requestActivePageAccess();
  if (!granted) {
    autofillStatus.textContent = "Allow Job CoPilot to use this job site, then start again.";
    return;
  }
  await setWorkflowProgress(4);
  await runGuidedApplication(resumeId);
});

async function runGuidedApplication(initialResumeId: string) {
  if (applicationRunning) return;
  applicationRunning = true;
  guidedApplicationButton.disabled = true;
  guidedApplicationButton.textContent = "Working…";
  try {
    const resumeId = initialResumeId;
    autofillStatus.textContent = "Preparing Gemini Nano to guide the application…";
    let nanoModel = await withTimeout(createApplicationNanoModel(), 16_000).catch(() => undefined);
    const cloudModel = createApplicationCloudModel();
    let taskRepeat: { fingerprint: string; count: number } | undefined;
    const decideNextTask = async (task: ApplicationTaskState): Promise<ApplicationTaskDecision> => {
      // The page already identifies the blocking fields; no inference is needed.
      if (task.page.missingRequired.length) return humanApplicationTaskDecision(task, "The form needs an answer.");
      if (nanoModel) {
        try {
          autofillStatus.textContent = "Gemini Nano is choosing the next safe step…";
          const response = await withTimeout(nanoModel.generateContent(buildApplicationTaskPrompt(task)), 15_000);
          if (response.response.inferenceSource !== InferenceSource.ON_DEVICE) throw new Error("The task did not run on-device.");
          const decision = parseApplicationTaskDecision(response.response.text(), task);
          if (decision.kind !== "cloud") {
            showTaskSource("ON_DEVICE");
            return decision;
          }
        } catch {
          nanoModel = undefined;
        }
      }
      if (cloudModel && aiModeInputs.some(input => input.checked && input.value === "online")) {
        autofillStatus.textContent = "Gemini Nano is unavailable or uncertain. Cloud Gemini is choosing the next safe step…";
        try {
          const response = await withTimeout(cloudModel.generateContent(buildApplicationTaskPrompt(task)), 20_000);
          if (response.response.inferenceSource !== InferenceSource.IN_CLOUD) throw new Error("The fallback task did not run in cloud Gemini.");
          const decision = parseApplicationTaskDecision(response.response.text(), task);
          if (decision.kind !== "cloud") {
            showTaskSource("IN_CLOUD");
            return decision;
          }
        } catch {
          // The human fallback below is the final safe route.
        }
      }
      showTaskSource("UNAVAILABLE");
      return humanApplicationTaskDecision(task, "Neither Gemini Nano nor cloud Gemini could choose a safe next step.");
    };

    for (let step = 1; step <= 30; step += 1) {
      autofillStatus.textContent = `Working on application step ${step}…`;
      candidateVault = normalizeCandidateVault((await chrome.storage.local.get(vaultStorageKey))[vaultStorageKey]);
      const task = await readApplicationTaskState(resumeId);
      const entries = buildAutofillPlan(task.fields, candidateVault, currentJob.description);
      if (entries.length) {
        const fill = await chrome.runtime.sendMessage({ type: "APPLY_APPLICATION_FORM", entries }) as { ok?: boolean; error?: string };
        if (!fill.ok) throw new Error(fill.error || "The saved details could not be filled.");
      }
      const customFill = await chrome.runtime.sendMessage({ type: "FILL_KNOWN_CUSTOM_ANSWERS" }) as { ok?: boolean; error?: string };
      if (!customFill.ok) throw new Error(customFill.error || "The saved application answers could not be filled.");
      const savedFill = await chrome.runtime.sendMessage({ type: "FILL_SAVED_APPLICATION_ANSWERS" }) as { ok?: boolean; error?: string };
      if (!savedFill.ok) throw new Error(savedFill.error || "The remembered application answers could not be filled.");

      const refreshedTask = await readApplicationTaskState(resumeId);
      taskRepeat = nextApplicationTaskRepeat(taskRepeat, refreshedTask);
      if (taskRepeat.count > 2) {
        autofillStatus.textContent = "Job CoPilot stopped because the same application step repeated. Resolve the visible issue, then choose Continue application.";
        return;
      }
      const action = await decideNextTask(refreshedTask);
      if (action.kind === "review") {
        autofillStatus.textContent = "Review reached. Check every answer, then click Submit yourself.";
        await setWorkflowProgress(5, true);
        return;
      }
      if (action.kind === "human") {
        const question = action.question;
        if (/resume|upload/i.test(question)) {
          autofillStatus.textContent = `${question}. Choose Upload selected resume. If Job CoPilot cannot find the field, upload it manually; filling will continue automatically.`;
        } else if (/sign in|human verification|captcha|password|signature/i.test(question)) {
          autofillStatus.textContent = `${question}. Complete it on the job site; Job CoPilot will continue automatically.`;
        } else if (!refreshedTask.page.missingRequired.some((item) => applicationQuestionKey(item) === applicationQuestionKey(question))) {
          autofillStatus.textContent = `${question}`;
          return;
        } else {
          autofillStatus.textContent = `Answer on the job site: ${question}. Your answer will be saved locally and Job CoPilot will continue automatically.`;
        }
        const verification = "Complete the human verification";
        if (question === verification) {
          guidedApplicationButton.textContent = "Your turn: complete CAPTCHA";
          autofillStatus.textContent = "Complete the human check on the employer’s page. Job CoPilot will check the form again automatically.";
        } else {
          guidedApplicationButton.textContent = "Your answer is needed";
          const other = refreshedTask.page.missingRequired.filter(item => item !== question && item !== verification);
          if (other.length) autofillStatus.textContent += " Also remaining: " + other.join("; ") + ".";
          if (refreshedTask.page.missingRequired.includes(verification)) autofillStatus.textContent += " CAPTCHA is also required. Complete it after the questions.";
        }
        autofillStatus.scrollIntoView({ block: "nearest" });
        await waitForHumanAnswer([question]);
        guidedApplicationButton.textContent = "Working…";
        autofillStatus.textContent = "Checking the form for remaining steps…";
        continue;
      }
      if (action.kind === "cloud") {
        autofillStatus.textContent = "Cloud Gemini could not determine the next safe step. Complete the visible step, then choose Continue application.";
        return;
      }
      await saveVisiblePageAnswers();
      const advance = await chrome.runtime.sendMessage({ type: "CLICK_APPLICATION_BUTTON", label: action.buttonLabel }) as { ok?: boolean; clicked?: boolean; error?: string };
      if (!advance.ok || !advance.clicked) throw new Error(advance.error || `The ${action.buttonLabel} button could not be used.`);
      await waitForApplicationChange(refreshedTask, resumeId);
    }
    autofillStatus.textContent = "Job CoPilot stopped after 30 application steps. Review the current page, then continue if needed.";
  } catch (error) {
    autofillStatus.textContent = error instanceof Error ? error.message : "The guided application stopped safely.";
  } finally {
    applicationRunning = false;
    guidedApplicationButton.disabled = false;
    guidedApplicationButton.textContent = "Continue filling";
  }
}

readJobButton.addEventListener("click", async () => {
  readJobButton.disabled = true;
  jobStatus.textContent = "Reading visible job details from the active tab…";
  try {
    const granted = await requestActivePageAccess();
    if (!granted) throw new Error("Allow Job CoPilot to read job sites, then try again.");
    const response = await chrome.runtime.sendMessage({ type: "READ_CURRENT_JOB" }) as { ok?: boolean; job?: unknown; error?: string };
    if (!response.ok) throw new Error(response.error || "The job page could not be read.");
    const draft = normalizeCurrentJob(response.job);
    if (!draft.description) throw new Error("No readable job description was found on this page.");
    currentJob = draft;
    jobIsDraft = false;
    await clearLocalTailoringPlan();
    tailoringJobRequirements.value = "";
    tailoringResumeSection.value = "";
    tailoringEvidence.value = "";
    await chrome.storage.local.set({ [jobStorageKey]: currentJob });
    showCurrentJob();
    guidedApplicationButton.textContent = "Fill application";
    resumeUploadStatus.textContent = "Select a resume, then choose Upload selected resume.";
    jobStatus.textContent = `Reviewed and saved locally: ${currentJob.title || "Untitled job"}${currentJob.company ? ` · ${currentJob.company}` : ""}`;
    await setWorkflowProgress(2, true);
    if (localButton.disabled) {
      resumeRecommendation.textContent = "AI suggestions are unavailable. Choose any saved resume below.";
    } else {
      localButton.click();
    }
  } catch (error) {
    jobStatus.textContent = error instanceof Error ? error.message : "The job page could not be read.";
  } finally {
    readJobButton.disabled = false;
  }
});

currentJobForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  currentJob = normalizeCurrentJob(Object.fromEntries(new FormData(currentJobForm)));
  if (!currentJob.description) {
    jobStatus.textContent = "Add a job description before saving.";
    return;
  }
  await clearLocalTailoringPlan();
  tailoringJobRequirements.value = "";
  tailoringResumeSection.value = "";
  tailoringEvidence.value = "";
  await chrome.storage.local.set({ [jobStorageKey]: currentJob });
  jobIsDraft = false;
  showCurrentJob();
  jobStatus.textContent = "Job changes saved locally.";
  await setWorkflowProgress(2, true);
  if (localButton.disabled) resumeRecommendation.textContent = "AI suggestions are unavailable. Choose any saved resume below.";
  else localButton.click();
});

resumeFiles.addEventListener("change", async () => {
  const files = Array.from(resumeFiles.files ?? []);
  if (!files.length) return;
  if (files.length > 5) {
    resumeStatus.textContent = "Choose no more than five DOCX resumes.";
    resumeFiles.value = "";
    return;
  }
  try {
    const parsedFiles = await Promise.all(files.map(async (file) => {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const resume = parseDocxBytes(bytes, file.name);
      return { resume, fileName: file.name, bytes };
    }));
    const imported = parsedFiles.map(({ resume }) => resume);
    const merged = mergeResumes(localResumes, imported);
    const selectedChanged = localTailoringPlan && !merged.some((resume) => resume.id === localTailoringPlan?.resumeId);
    await Promise.all(parsedFiles.map(({ resume, fileName, bytes }) => saveResumeFile(resume.id, fileName, bytes)));
    localResumes = merged;
    for (const resume of imported) applicationReadyResumeIds.add(resume.id);
    if (selectedChanged) await clearLocalTailoringPlan();
    await chrome.storage.local.set({ [resumeStorageKey]: localResumes });
    showResumeStatus();
    await refreshExportAvailability();
  } catch (error) {
    resumeStatus.textContent = error instanceof Error ? error.message : "The resumes could not be loaded.";
  } finally {
    resumeFiles.value = "";
  }
});

localButton.addEventListener("click", async () => {
  if (!ai) {
    resumeRecommendation.textContent = "AI suggestions are unavailable. Choose any saved resume below.";
    return;
  }
  if (jobIsDraft) {
    setState("UNAVAILABLE", "Review and save the job before running resume matching.");
    return;
  }
  localButton.disabled = true;
  setState("ON_DEVICE", "Preparing the on-device model…");
  const resumes = localResumes.length ? localResumes : fictionalResumes;
  const jobDescription = currentJob.description ? currentJobPrompt(currentJob) : fictionalJob;
  try {
    const model = getGenerativeModel(ai, {
      mode: InferenceMode.ONLY_ON_DEVICE,
      onDeviceParams: {
        createOptions: {
          expectedInputs: [{ type: "text", languages: ["en"] }],
          expectedOutputs: [{ type: "text", languages: ["en"] }]
        },
        promptOptions: { responseConstraint: matchSchema }
      }
    });
    await model.initializeDeviceModel((progress) => {
      result.textContent = `Downloading local model: ${Math.round(progress * 100)}%`;
    });
    const parsed = await scoreResumesWithModel(model, InferenceSource.ON_DEVICE, resumes, jobDescription, (resume, index) => {
      result.textContent = `Scoring local resume ${index + 1} of ${resumes.length}: ${resume.label}`;
    });
    const bestResume = resumes.find((resume) => resume.id === parsed.recommendedResumeId)!;
    if (applicationReadyResumeIds.has(bestResume.id)) {
      applicationResume.value = bestResume.id;
      selectedApplicationResumeId = bestResume.id;
      await chrome.storage.local.set({ [selectedResumeStorageKey]: bestResume.id });
      resumeRecommendation.textContent = `Recommended: ${bestResume.label}. Keep it selected or choose another resume below.`;
      refreshApplicationControls();
    }
    result.textContent = `Preparing the matching resume section locally: ${bestResume.label}`;
    const tailoringModel = getGenerativeModel(ai, {
      mode: InferenceMode.ONLY_ON_DEVICE,
      onDeviceParams: {
        createOptions: {
          expectedInputs: [{ type: "text", languages: ["en"] }],
          expectedOutputs: [{ type: "text", languages: ["en"] }]
        },
        promptOptions: { responseConstraint: tailoringPlanSchema }
      }
    });
    await tailoringModel.initializeDeviceModel();
    const tailoringResponse = await tailoringModel.generateContent(buildLocalTailoringPlanPrompt(jobDescription, bestResume));
    if (tailoringResponse.response.inferenceSource !== InferenceSource.ON_DEVICE) {
      throw new Error("The tailoring plan did not run on-device.");
    }
    localTailoringPlan = {
      ...parseLocalTailoringPlan(tailoringResponse.response.text(), jobDescription, bestResume),
      resumeId: bestResume.id,
      jobSourceUrl: currentJob.sourceUrl
    };
    await clearApprovedResumePatch();
    await chrome.storage.local.set({ [tailoringPlanStorageKey]: localTailoringPlan });
    showLocalTailoringPlan();
    setState(
      "ON_DEVICE",
      `${parsed.score}/100 · ${parsed.reason}\n\nRecommended: ${bestResume.label}\nMissing: ${parsed.missingRequirements.join(", ") || "None"}\n\nThe matching section and evidence were prepared locally for your review.`
    );
  } catch (localError) {
    if (!privateJudgeBuild) {
      setState("UNAVAILABLE", `${localError instanceof Error ? localError.message : "Local AI is unavailable."}\n\nCloud Gemini is unavailable in this public build.`);
    } else {
      try {
        setState("IN_CLOUD", "Gemini Nano is unavailable. Cloud Gemini is checking the resumes and preparing grounded suggestions…");
        const matchModel = getGenerativeModel(ai, {
          mode: InferenceMode.ONLY_IN_CLOUD,
          inCloudParams: {
            model: "gemini-3.5-flash-lite",
            generationConfig: { responseMimeType: "application/json", responseSchema: matchSchema }
          }
        });
        const parsed = await scoreResumesWithModel(matchModel, InferenceSource.IN_CLOUD, resumes, jobDescription, (resume, index) => {
          result.textContent = `Cloud Gemini is checking resume ${index + 1} of ${resumes.length}: ${resume.label}`;
        });
        const bestResume = resumes.find((resume) => resume.id === parsed.recommendedResumeId)!;
        if (applicationReadyResumeIds.has(bestResume.id)) {
          applicationResume.value = bestResume.id;
          selectedApplicationResumeId = bestResume.id;
          await chrome.storage.local.set({ [selectedResumeStorageKey]: bestResume.id });
          resumeRecommendation.textContent = `Recommended: ${bestResume.label}. Keep it selected or choose another resume below.`;
          refreshApplicationControls();
        }
        const tailoringModel = getGenerativeModel(ai, {
          mode: InferenceMode.ONLY_IN_CLOUD,
          inCloudParams: {
            model: "gemini-3.5-flash-lite",
            generationConfig: { responseMimeType: "application/json", responseSchema: tailoringPlanSchema }
          }
        });
        const response = await tailoringModel.generateContent(buildLocalTailoringPlanPrompt(jobDescription, bestResume));
        if (response.response.inferenceSource !== InferenceSource.IN_CLOUD) throw new Error("Resume suggestions did not run in cloud Gemini.");
        localTailoringPlan = {
          ...parseLocalTailoringPlan(response.response.text(), jobDescription, bestResume),
          resumeId: bestResume.id,
          jobSourceUrl: currentJob.sourceUrl
        };
        await clearApprovedResumePatch();
        await chrome.storage.local.set({ [tailoringPlanStorageKey]: localTailoringPlan });
        showLocalTailoringPlan();
        setState("IN_CLOUD", `${parsed.score}/100 · ${parsed.reason}\n\nRecommended: ${bestResume.label}\nMissing: ${parsed.missingRequirements.join(", ") || "None"}\n\nCloud Gemini prepared grounded suggestions because Nano was unavailable.`);
      } catch (cloudError) {
        setState("UNAVAILABLE", cloudError instanceof Error ? cloudError.message : "Neither Gemini Nano nor cloud Gemini could review the resumes.");
      }
    }
  } finally {
    localButton.disabled = false;
    await refreshNanoStatus();
  }
});

cloudDemoButton.addEventListener("click", () => {
  for (const [name, value] of Object.entries(cloudFixture)) {
    const field = cloudForm.elements.namedItem(name);
    if (field instanceof HTMLTextAreaElement) field.value = value;
  }
  cloudStatus.textContent = "Fictional professional content loaded. Review it before continuing.";
  refreshImprovementControls();
});

cloudForm.addEventListener("input", refreshImprovementControls);

async function showProposedResumePatch(parsed: ResumePatch, resumeId: string | undefined, source: "ON_DEVICE" | "IN_CLOUD") {
  proposedResumePatch = resumeId ? { ...parsed, resumeId, jobSourceUrl: currentJob.sourceUrl } : undefined;
  await refreshExportAvailability();
  setState(source, `${parsed.originalText}\n\n→ ${parsed.proposedText}\n\nWhy: ${parsed.reason}`);
  cloudStatus.textContent = resumeId
    ? `Proposed wording is ready ${source === "ON_DEVICE" ? "from Nano on this device" : "from cloud Gemini"}. Review it, then confirm the changes to create a new resume.`
    : "The proposed wording is not linked to a stored resume, so a DOCX cannot be created.";
}

async function rewriteResumeWithNano(request: CloudTailoringRequest, resumeId: string | undefined, reason: string) {
  if (!ai) throw new Error("Nano is unavailable because Firebase AI Logic is not configured.");
  cloudStatus.textContent = `${reason} Nano is preparing the wording on this device…`;
  setState("ON_DEVICE", "Preparing improved wording with Gemini Nano…");
  const model = getGenerativeModel(ai, {
    mode: InferenceMode.ONLY_ON_DEVICE,
    onDeviceParams: {
      createOptions: {
        expectedInputs: [{ type: "text", languages: ["en"] }],
        expectedOutputs: [{ type: "text", languages: ["en"] }]
      },
      promptOptions: { responseConstraint: patchSchema }
    }
  });
  await withTimeout(model.initializeDeviceModel(), 15_000);
  const response = await withTimeout(model.generateContent(buildCloudPrompt(request)), 30_000);
  if (response.response.inferenceSource !== InferenceSource.ON_DEVICE) throw new Error("The offline rewrite did not run on-device.");
  await showProposedResumePatch(parseResumePatch(response.response.text(), request.sectionId, request.sectionText), resumeId, "ON_DEVICE");
}

async function rewriteResumeWithCloud(request: CloudTailoringRequest, resumeId: string | undefined) {
  if (!ai || !privateJudgeBuild) throw new Error("Protected cloud Gemini is unavailable.");
  cloudStatus.textContent = "Sending only the approved professional content…";
  setState("IN_CLOUD", "Sending only the displayed resume section and verified evidence…");
  const model = getGenerativeModel(ai, {
    mode: InferenceMode.ONLY_IN_CLOUD,
    inCloudParams: {
      model: "gemini-3.5-flash-lite",
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: patchSchema
      }
    }
  });
  const response = await withTimeout(model.generateContent(buildCloudPrompt(request)), 30_000);
  if (response.response.inferenceSource !== InferenceSource.IN_CLOUD) throw new Error("The approved request did not use cloud Gemini.");
  await showProposedResumePatch(parseResumePatch(response.response.text(), request.sectionId, request.sectionText), resumeId, "IN_CLOUD");
}

cloudForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const cloudFirst = aiModeInputs.some((input) => input.checked && input.value === "online");
  const cloudAvailable = cloudFirst && privateJudgeBuild && hasFirebaseConfig;
  try {
    candidateVault = normalizeCandidateVault((await chrome.storage.local.get(vaultStorageKey))[vaultStorageKey]);
    pendingCloudRequest = normalizeCloudTailoringRequest(Object.fromEntries(new FormData(cloudForm)));
    const knownPrivateValues = [
      candidateVault.fullName,
      candidateVault.email,
      candidateVault.phone,
      candidateVault.streetAddress,
      candidateVault.city,
      candidateVault.state,
      candidateVault.postalCode,
      candidateVault.linkedInUrl
    ];
    const privateJobPageValues = [
      candidateVault.email,
      candidateVault.phone,
      candidateVault.streetAddress,
      candidateVault.postalCode,
      candidateVault.linkedInUrl
    ];
    if (cloudAvailable && cloudRequestContainsKnownPrivateValue(pendingCloudRequest, knownPrivateValues, privateJobPageValues)) {
      throw new Error("Remove candidate identity, contact, authorization, and clearance details before cloud review.");
    }
    const plannedResume = localResumes.find((resume) =>
      resume.id === localTailoringPlan?.resumeId && resume.professionalText.includes(pendingCloudRequest!.sectionText)
    );
    const matchingResumes = localResumes.filter((resume) => resume.professionalText.includes(pendingCloudRequest!.sectionText));
    pendingCloudResumeId = plannedResume?.id ?? (matchingResumes.length === 1 ? matchingResumes[0].id : undefined);
  } catch (error) {
    pendingCloudResumeId = undefined;
    cloudStatus.textContent = error instanceof Error ? error.message : "The cloud request is incomplete.";
    return;
  }
  if (!cloudAvailable) {
    const request = pendingCloudRequest;
    const resumeId = pendingCloudResumeId;
    pendingCloudRequest = undefined;
    pendingCloudResumeId = undefined;
    cloudButton.disabled = true;
    proposedResumePatch = undefined;
    try {
      await rewriteResumeWithNano(request, resumeId, cloudFirst ? "Cloud Gemini is unavailable." : "Local-only mode selected.");
    } catch (error) {
      setState("ERROR", error instanceof Error ? error.message : "Nano could not prepare the rewrite.");
      cloudStatus.textContent = "Resume rewriting is unavailable. You can continue with the original resume.";
    } finally {
      cloudButton.disabled = !ai;
    }
    return;
  }
  consentPreview.textContent = [
    `Job requirements: ${pendingCloudRequest.jobRequirements}`,
    `Resume section: ${pendingCloudRequest.sectionText}`,
    `Verified evidence: ${pendingCloudRequest.verifiedEvidence}`
  ].join("\n\n");
  consentDialog.showModal();
});

consentDialog.addEventListener("close", async () => {
  if (!ai || !pendingCloudRequest) {
    pendingCloudRequest = undefined;
    pendingCloudResumeId = undefined;
    cloudStatus.textContent = "Resume rewriting is unavailable. You can continue with the original resume.";
    return;
  }
  const request = pendingCloudRequest;
  const resumeId = pendingCloudResumeId;
  pendingCloudRequest = undefined;
  pendingCloudResumeId = undefined;
  cloudButton.disabled = true;
  proposedResumePatch = undefined;
  try {
    if (consentDialog.returnValue === "approve") {
      try {
        await rewriteResumeWithCloud(request, resumeId);
      } catch {
        await rewriteResumeWithNano(request, resumeId, "Cloud Gemini was unavailable.");
      }
    } else {
      await rewriteResumeWithNano(request, resumeId, "Kept offline.");
    }
  } catch (error) {
    setState("ERROR", error instanceof Error ? error.message : "Cloud AI failed.");
    cloudStatus.textContent = "Cloud Gemini and Nano were unavailable. Continue with the original resume.";
  } finally {
    cloudButton.disabled = !ai;
  }
});

downloadResumeButton.addEventListener("click", async () => {
  const patch = proposedResumePatch?.jobSourceUrl === currentJob.sourceUrl
    ? proposedResumePatch
    : approvedResumePatch?.jobSourceUrl === currentJob.sourceUrl ? approvedResumePatch : undefined;
  if (!patch) return;
  downloadResumeButton.disabled = true;
  exportStatus.textContent = proposedResumePatch ? "Confirming the changes and creating a new local DOCX…" : "Creating another local DOCX copy…";
  try {
    const source = await loadResumeFile(patch.resumeId);
    if (!source) throw new Error("Re-import the selected DOCX before downloading a tailored copy.");
    const resume = localResumes.find((item) => item.id === patch.resumeId);
    if (!resume) throw new Error("The selected local resume is no longer available.");
    const bytes = createTailoredDocx(source.bytes, source.fileName, patch.originalText, patch.proposedText);
    const fileName = tailoredResumeFileName(resume.label, currentJob.company, currentJob.title);
    const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    const url = URL.createObjectURL(new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
    approvedResumePatch = { ...patch, exportedFileName: fileName };
    proposedResumePatch = undefined;
    await chrome.storage.local.set({ [approvedPatchStorageKey]: approvedResumePatch });
    applicationResume.value = resume.id;
    selectedApplicationResumeId = resume.id;
    await chrome.storage.local.set({ [selectedResumeStorageKey]: resume.id });
    showResumeStatus();
    resumeRecommendation.textContent = `Improved resume ready: ${fileName}. It is selected for this application.`;
    exportStatus.textContent = `Created and downloaded ${fileName}. The original DOCX was not changed.`;
    await setWorkflowProgress(3, true);
  } catch (error) {
    exportStatus.textContent = error instanceof Error ? error.message : "The tailored DOCX could not be created.";
  } finally {
    await refreshExportAvailability();
  }
});

async function initializePanel() {
  showBuildInfo();
  initializeFirebase();
  const storedMode = (await chrome.storage.local.get(aiModeStorageKey))[aiModeStorageKey];
  setAiMode(storedMode === "offline" ? "offline" : "online");
  selectTab("apply");
  await chrome.storage.local.remove(retiredStorageKeys);
  await Promise.all([loadCurrentJob(), loadLocalResumes(), loadCandidateVault(), loadSavedAnswerCount()]);
  await loadLocalTailoringPlan();
  await loadApprovedResumePatch();
  await loadWorkflowProgress();
  await refreshNanoStatus();
}

void initializePanel();

