import type { ApplicationField } from "./autofill.js";
import type { ApplicationPageState } from "./application-guide.js";
import { extractCurrentJob, type JobPageSnapshot } from "./job.js";

export type ApplicationFrameSnapshot = {
  frameId: number;
  fields: ApplicationField[];
  page: ApplicationPageState;
};

export type JobFrameSnapshot = {
  frameId: number;
  snapshot: JobPageSnapshot;
};

function applicationEvidence(frame: ApplicationFrameSnapshot): boolean {
  const labels = [
    ...frame.fields.map((field) => field.label),
    ...frame.page.missingRequired,
    ...frame.page.buttons
  ].join(" ");
  return frame.page.site !== "generic"
    || (/(^|\b)first name\b/i.test(labels) && /(^|\b)last name\b/i.test(labels))
    || /resume|curriculum|\bcv\b/i.test(labels)
    || frame.page.buttons.some((label) => /^(submit application|continue|next|next step)$/i.test(label.trim()));
}

export function applicationFrameScore(frame: ApplicationFrameSnapshot): number {
  if (!applicationEvidence(frame)) return -1;
  const labels = [...frame.fields.map((field) => field.label), ...frame.page.missingRequired].join(" ");
  let score = frame.fields.length * 2 + frame.page.missingRequired.length;
  if (frame.page.site !== "generic") score += 100;
  if (/job|career|apply|application/i.test(frame.page.url)) score += 20;
  if (/(^|\b)first name\b/i.test(labels) && /(^|\b)last name\b/i.test(labels)) score += 20;
  if (/resume|curriculum|\bcv\b/i.test(labels)) score += 30;
  if (frame.page.hasSubmit || frame.page.atReview) score += 25;
  if (frame.page.buttons.some((label) => /^(submit application|continue|next|next step)$/i.test(label.trim()))) score += 15;
  if (frame.page.site === "generic" && /\bmessage\b/i.test(labels) && frame.page.buttons.some((label) => /^send$/i.test(label.trim()))) score -= 50;
  return score;
}

export function pickApplicationFrame(frames: ApplicationFrameSnapshot[]): ApplicationFrameSnapshot | undefined {
  return frames
    .map((frame) => ({ frame, score: applicationFrameScore(frame) }))
    .filter(({ score }) => score >= 0)
    .sort((left, right) => right.score - left.score)[0]?.frame;
}

export function jobFrameScore(frame: JobFrameSnapshot): number {
  const job = extractCurrentJob(frame.snapshot);
  const genericTitle = /^(careers?|jobs?|join our team|opportunities?)$/i.test(job.title.trim());
  let score = Math.min(job.description.length / 200, 25);
  if (job.title && !genericTitle) score += 100;
  if (/job-boards\.greenhouse\.io|ashbyhq\.com|lever\.co|workable\.com|myworkdayjobs\.com/i.test(frame.snapshot.url)) score += 50;
  if (frame.snapshot.jsonLd.some((value) => /"@type"\s*:\s*"JobPosting"/i.test(value))) score += 100;
  if (/responsibilit|qualification|requirements?/i.test(job.description)) score += 25;
  return score;
}

export function pickJobFrame(frames: JobFrameSnapshot[]): JobFrameSnapshot | undefined {
  return frames
    .map((frame) => ({ frame, score: jobFrameScore(frame) }))
    .sort((left, right) => right.score - left.score)[0]?.frame;
}
