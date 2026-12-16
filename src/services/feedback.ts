import { isTauri } from "@tauri-apps/api/core";
import { openUrl } from "@tauri-apps/plugin-opener";

const REPO = "https://github.com/TomBomb073/TerraTools";

export function feedbackIssueUrl(): string {
  return `${REPO}/issues/new?template=feedback.yml`;
}

export async function openFeedbackIssue(): Promise<void> {
  const url = feedbackIssueUrl();
  if (isTauri()) {
    await openUrl(url);
    return;
  }
  window.open(url, "_blank", "noopener,noreferrer");
}