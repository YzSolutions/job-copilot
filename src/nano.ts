export function needsCloudChoice(availability: string): boolean {
  return availability === "unsupported" || availability === "unavailable";
}

export const cloudChoiceMessage = "On-device AI is unavailable. Nothing was sent. You may separately prepare, review, and approve a cloud request below.";
export const localOnlyUnavailableMessage = "On-device AI is unavailable. Nothing was sent. Cloud tailoring is not included in this public build.";

export function nanoUnavailableMessage(cloudAvailable: boolean): string {
  return cloudAvailable ? cloudChoiceMessage : localOnlyUnavailableMessage;
}
