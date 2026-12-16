import { describe, expect, it } from "vitest";
import {
  formatBytes,
  formatProgressLabel,
  formatVersionLabel,
  isOfflineError,
  normalizeVersion,
  userFacingUpdateError,
} from "./format";

describe("update format helpers", () => {
  it("normalizes version labels", () => {
    expect(normalizeVersion("v1.0.0")).toBe("1.0.0");
    expect(formatVersionLabel("1.2.3")).toBe("v1.2.3");
  });

  it("formats byte progress", () => {
    expect(formatBytes(1536)).toBe("1.50 KB");
    expect(formatProgressLabel(42_000_000, 58_000_000)).toContain("72%");
  });

  it("detects offline failures", () => {
    expect(isOfflineError("network error: connection refused")).toBe(true);
    expect(userFacingUpdateError(new Error("dns lookup failed")).offline).toBe(true);
    expect(userFacingUpdateError(new Error("signature verification failed")).message).toContain("verified");
  });
});