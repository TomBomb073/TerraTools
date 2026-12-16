export type UpdatePhase =
  | "unsupported"
  | "idle"
  | "checking"
  | "upToDate"
  | "available"
  | "downloading"
  | "installing"
  | "failed";

export interface UpdateProgress {
  downloaded: number;
  total?: number;
}

export interface UpdateSnapshot {
  phase: UpdatePhase;
  installedVersion: string;
  latestVersion?: string;
  notes?: string;
  lastCheckedAt?: string;
  progress?: UpdateProgress;
  error?: string;
  justUpdatedTo?: string;
  busy: boolean;
}

export interface UpdaterSettings {
  lastCheckedAt?: string;
  showNoticeForVersion?: string;
}