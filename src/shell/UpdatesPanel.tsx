import { useUpdates } from "../services/updates/useUpdates";
import {
  formatLastChecked,
  formatProgressLabel,
  formatVersionLabel,
} from "../services/updates/format";
import { Button } from "../ui/Button";

function progressPercent(downloaded: number, total?: number): number | null {
  if (!total || total <= 0) return null;
  return Math.min(100, Math.round((downloaded / total) * 100));
}

export function UpdatesPanel() {
  const updates = useUpdates();
  const percent = updates.progress ? progressPercent(updates.progress.downloaded, updates.progress.total) : null;
  const checkDisabled = updates.busy || updates.phase === "unsupported" || updates.phase === "installing";
  const showDownload = updates.phase === "available";
  const showRetry = updates.phase === "failed";

  return (
    <div className="setting-block updates-block">
      <h2>Updates</h2>
      <p className="lede">Stable channel. Installed builds check GitHub Releases for signed updates.</p>

      <dl className="updates-meta">
        <div>
          <dt>Installed version</dt>
          <dd>{formatVersionLabel(updates.installedVersion)}</dd>
        </div>
        {updates.latestVersion && updates.phase !== "idle" && updates.phase !== "checking" && (
          <div>
            <dt>Latest version</dt>
            <dd>{formatVersionLabel(updates.latestVersion)}</dd>
          </div>
        )}
        <div>
          <dt>Last checked</dt>
          <dd>{formatLastChecked(updates.lastCheckedAt)}</dd>
        </div>
      </dl>

      {updates.justUpdatedTo && (
        <p className="updates-notice" role="status">
          TerraTools was updated to {updates.justUpdatedTo}.
          <Button variant="ghost" className="updates-dismiss" onClick={() => void updates.dismissNotice()}>
            Dismiss
          </Button>
        </p>
      )}

      {updates.phase === "unsupported" && (
        <p className="notice">Updates are only available in the installed TerraTools desktop app.</p>
      )}

      {updates.phase === "checking" && <p className="updates-status">Checking for updates…</p>}
      {updates.phase === "upToDate" && (
        <p className="updates-status">TerraTools is up to date.</p>
      )}
      {updates.phase === "available" && (
        <div className="updates-available">
          <p className="updates-status">
            Update available: {formatVersionLabel(updates.installedVersion)} → {formatVersionLabel(updates.latestVersion ?? "")}
          </p>
          {updates.notes && (
            <div className="updates-notes">
              <h3>What&apos;s new</h3>
              <p>{updates.notes}</p>
            </div>
          )}
        </div>
      )}
      {updates.phase === "downloading" && (
        <div className="updates-download">
          <p className="updates-status">
            Downloading TerraTools {formatVersionLabel(updates.latestVersion ?? "")}
          </p>
          {updates.progress && (
            <>
              <div
                className={`updates-progress${percent === null ? " is-indeterminate" : ""}`}
                aria-hidden="true"
              >
                <span style={percent === null ? undefined : { width: `${percent}%` }} />
              </div>
              <p className="updates-progress-label">
                {formatProgressLabel(updates.progress.downloaded, updates.progress.total)}
              </p>
            </>
          )}
        </div>
      )}
      {updates.phase === "installing" && (
        <p className="updates-status">Installing update… TerraTools will restart when finished.</p>
      )}
      {updates.error && <p className="updates-error">{updates.error}</p>}

      <div className="updates-actions row">
        <Button
          variant="secondary"
          disabled={checkDisabled}
          onClick={() => void updates.checkForUpdate()}
        >
          {updates.phase === "checking" ? "Checking…" : "Check for Updates"}
        </Button>
        {showDownload && (
          <>
            <Button disabled={updates.busy} onClick={() => void updates.downloadAndInstall()}>
              Download &amp; Install
            </Button>
            <Button variant="ghost" disabled={updates.busy} onClick={() => void updates.cancelAvailable()}>
              Not now
            </Button>
          </>
        )}
        {showRetry && (
          <Button variant="secondary" onClick={() => void updates.checkForUpdate()}>
            Retry
          </Button>
        )}
      </div>
    </div>
  );
}