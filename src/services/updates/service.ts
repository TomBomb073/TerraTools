import { getVersion } from "@tauri-apps/api/app";
import { isTauri } from "@tauri-apps/api/core";
import { check, type DownloadEvent, type Update } from "@tauri-apps/plugin-updater";
import { readJson, writeJson } from "../storage";
import { formatVersionLabel, userFacingUpdateError } from "./format";
import type { UpdatePhase, UpdateProgress, UpdateSnapshot, UpdaterSettings } from "./types";

const SAVE = "updater-settings.json";
const LOG = "[TerraTools updater]";

function busyPhase(phase: UpdatePhase): boolean {
  return phase === "checking" || phase === "downloading" || phase === "installing";
}

export class UpdateService {
  private listeners = new Set<(snapshot: UpdateSnapshot) => void>();
  private snapshot: UpdateSnapshot = {
    phase: isTauri() ? "idle" : "unsupported",
    installedVersion: "…",
    busy: false,
  };
  private pending: Update | null = null;
  private ready = false;

  subscribe(listener: (snapshot: UpdateSnapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.snapshot);
    return () => this.listeners.delete(listener);
  }

  getState(): UpdateSnapshot {
    return this.snapshot;
  }

  async bootstrap(): Promise<void> {
    if (!isTauri()) {
      this.patch({ phase: "unsupported", installedVersion: "Desktop app required", busy: false });
      return;
    }
    try {
      const installedVersion = await getVersion();
      const settings = await readJson<UpdaterSettings>(SAVE, {});
      const justUpdatedTo =
        settings.showNoticeForVersion &&
        formatVersionLabel(settings.showNoticeForVersion) === formatVersionLabel(installedVersion)
          ? formatVersionLabel(installedVersion)
          : undefined;
      this.patch({
        phase: "idle",
        installedVersion,
        lastCheckedAt: settings.lastCheckedAt,
        justUpdatedTo,
        busy: false,
        error: undefined,
      });
      this.ready = true;
    } catch (error) {
      console.error(LOG, "bootstrap failed", error);
      this.patch({
        phase: "failed",
        installedVersion: "Unknown",
        error: "TerraTools could not read the installed version.",
        busy: false,
      });
    }
  }

  async dismissNotice(): Promise<void> {
    const settings = await readJson<UpdaterSettings>(SAVE, {});
    if (!settings.showNoticeForVersion) {
      this.patch({ justUpdatedTo: undefined });
      return;
    }
    const next = { ...settings };
    delete next.showNoticeForVersion;
    await writeJson(SAVE, next);
    this.patch({ justUpdatedTo: undefined });
  }

  async checkForUpdate(): Promise<void> {
    if (!isTauri()) return;
    if (!this.ready) await this.bootstrap();
    if (busyPhase(this.snapshot.phase)) return;

    await this.clearPending();
    this.patch({ phase: "checking", busy: true, error: undefined, notes: undefined, latestVersion: undefined, progress: undefined });

    try {
      const installedVersion = await getVersion();
      const update = await check();
      const checkedAt = new Date().toISOString();
      const settings = await readJson<UpdaterSettings>(SAVE, {});
      await writeJson(SAVE, { ...settings, lastCheckedAt: checkedAt });

      if (!update) {
        this.patch({
          phase: "upToDate",
          installedVersion,
          latestVersion: installedVersion,
          lastCheckedAt: checkedAt,
          busy: false,
          error: undefined,
          notes: undefined,
          progress: undefined,
        });
        return;
      }

      this.pending = update;
      this.patch({
        phase: "available",
        installedVersion,
        latestVersion: update.version,
        notes: update.body,
        lastCheckedAt: checkedAt,
        busy: false,
        error: undefined,
        progress: undefined,
      });
    } catch (error) {
      console.error(LOG, "check failed", error);
      const friendly = userFacingUpdateError(error);
      this.patch({
        phase: friendly.offline ? "failed" : "failed",
        busy: false,
        error: friendly.message,
      });
    }
  }

  async downloadAndInstall(): Promise<void> {
    if (!isTauri() || !this.pending) return;
    if (busyPhase(this.snapshot.phase)) return;

    const targetVersion = this.pending.version;
    this.patch({ phase: "downloading", busy: true, error: undefined, progress: { downloaded: 0 } });

    try {
      const settings = await readJson<UpdaterSettings>(SAVE, {});
      await writeJson(SAVE, { ...settings, showNoticeForVersion: targetVersion });

      await this.pending.downloadAndInstall(
        (event: DownloadEvent) => this.onDownloadEvent(event),
        { restartAfterInstall: true },
      );
      this.patch({ phase: "installing", busy: true, progress: undefined });
    } catch (error) {
      console.error(LOG, "download or install failed", error);
      const friendly = userFacingUpdateError(error);
      const settings = await readJson<UpdaterSettings>(SAVE, {});
      if (settings.showNoticeForVersion === targetVersion) {
        const next = { ...settings };
        delete next.showNoticeForVersion;
        await writeJson(SAVE, next);
      }
      this.patch({
        phase: "failed",
        busy: false,
        error: friendly.message,
        progress: undefined,
      });
    }
  }

  async cancelAvailable(): Promise<void> {
    if (busyPhase(this.snapshot.phase)) return;
    await this.clearPending();
    this.patch({ phase: "idle", latestVersion: undefined, notes: undefined, error: undefined });
  }

  private onDownloadEvent(event: DownloadEvent): void {
    const current = this.snapshot.progress ?? { downloaded: 0 };
    if (event.event === "Started") {
      this.patch({
        progress: { downloaded: 0, total: event.data.contentLength },
      });
      return;
    }
    if (event.event === "Progress") {
      this.patch({
        progress: {
          downloaded: current.downloaded + event.data.chunkLength,
          total: current.total,
        },
      });
      return;
    }
    if (event.event === "Finished") {
      this.patch({ phase: "installing", progress: undefined, busy: true });
    }
  }

  private async clearPending(): Promise<void> {
    if (!this.pending) return;
    try {
      await this.pending.close();
    } catch (error) {
      console.warn(LOG, "failed to close pending update", error);
    }
    this.pending = null;
  }

  private patch(patch: Partial<UpdateSnapshot>): void {
    this.snapshot = { ...this.snapshot, ...patch };
    for (const listener of this.listeners) listener(this.snapshot);
  }
}

export const updateService = new UpdateService();