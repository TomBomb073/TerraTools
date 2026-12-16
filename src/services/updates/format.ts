export function normalizeVersion(value: string): string {
  return value.trim().replace(/^v/i, "");
}

export function formatVersionLabel(value: string): string {
  const clean = normalizeVersion(value);
  return clean ? `v${clean}` : "—";
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  let size = bytes;
  let unit = 0;
  while (size >= 1024 && unit < units.length - 1) {
    size /= 1024;
    unit += 1;
  }
  const digits = unit === 0 ? 0 : size >= 10 ? 1 : 2;
  return `${size.toFixed(digits)} ${units[unit]}`;
}

export function formatProgressLabel(downloaded: number, total?: number): string {
  if (total && total > 0) {
    const percent = Math.min(100, Math.round((downloaded / total) * 100));
    return `${formatBytes(downloaded)} / ${formatBytes(total)} · ${percent}%`;
  }
  if (downloaded > 0) return `${formatBytes(downloaded)} downloaded`;
  return "Starting download…";
}

export function formatLastChecked(iso?: string): string {
  if (!iso) return "Never";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Never";
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function isOfflineError(message: string): boolean {
  const text = message.toLowerCase();
  return (
    text.includes("network") ||
    text.includes("dns") ||
    text.includes("connection") ||
    text.includes("offline") ||
    text.includes("timed out") ||
    text.includes("timeout") ||
    text.includes("failed to fetch") ||
    text.includes("could not resolve")
  );
}

export function userFacingUpdateError(error: unknown): { message: string; offline: boolean } {
  const raw =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : "The update could not be completed.";
  const offline = isOfflineError(raw);
  if (offline) {
    return {
      offline: true,
      message: "Unable to check for updates. Check your connection and try again.",
    };
  }
  if (/signature|signing|verify/i.test(raw)) {
    return {
      offline: false,
      message: "This update could not be verified and was not installed.",
    };
  }
  if (/manifest|json|platform|endpoint|404|not found/i.test(raw)) {
    return {
      offline: false,
      message: "TerraTools could not read the update information for this release.",
    };
  }
  return {
    offline: false,
    message: "The update could not be completed. Your current installation was not changed.",
  };
}