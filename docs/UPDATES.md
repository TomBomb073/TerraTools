# TerraTools updates

TerraTools uses the official **Tauri 2 signed updater**. Installed desktop builds check a static manifest on GitHub Releases, verify signatures with an embedded public key, download the signed Windows update package, and install it with passive NSIS.

Normal git pushes do **not** deliver updates to friends. Only a **versioned GitHub Release** (created from a `v*` tag) becomes an installable or updatable TerraTools build.

## Architecture

| Piece | Location |
| --- | --- |
| Installed version | `getVersion()` from `@tauri-apps/api/app` (from `tauri.conf.json` / bundle metadata) |
| Update manifest | `https://github.com/TomBomb073/TerraTools/releases/latest/download/latest.json` |
| Public verification key | `src-tauri/tauri.conf.json` → `plugins.updater.pubkey` |
| Private signing key | **Never in git.** Stored in GitHub Actions secrets and backed up offline |
| Update UI | Settings → **Updates** |
| Update logic | `src/services/updates/service.ts` |
| Client settings | `%APPDATA%\TerraTools\updater-settings.json` (last check, one-time post-update notice) |

Windows install mode is **passive**: a small installer progress window, no manual uninstall, and TerraTools restarts after a successful update when the updater supports it.

## Long-term values (do not change casually)

Changing these without a migration plan can break updates for existing installs:

- Bundle identifier: `com.terratools.desktop`
- Updater endpoint URL pattern (GitHub `latest.json` location)
- Updater **public key** (`plugins.updater.pubkey`)
- The **private signing key** paired with that public key

If the private key is lost, generate a new key pair, update the public key in config, and publish a release—but **existing installs signed with the old key cannot trust new packages** until users install a build that already contains the new public key.

## Signing keys

Keys were generated outside the repository (example path):

```powershell
$env:CI = "true"
npm run tauri signer generate -w "$env:USERPROFILE\.tauri\terratools.key" --force --ci
```

- **Public key content** (not a file path) goes in `tauri.conf.json`.
- **Private key file** stays on a secure machine and in CI secrets only.
- Back up `terratools.key` in a password manager or encrypted store. Losing it blocks future signed updates for current installs.

### GitHub repository secrets

| Secret | Required | Purpose |
| --- | --- | --- |
| `TAURI_SIGNING_PRIVATE_KEY` | Yes | Private key **contents** or path on the runner (GitHub secret usually stores the full key string) |
| `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` | If the key has a password | Password for the private key |
| `GITHUB_TOKEN` | Provided by Actions | Create release and upload assets |

Do not commit `*.key` or paste the private key into documentation.

## Version numbers

Keep these aligned before tagging:

- `src-tauri/tauri.conf.json` → `version`
- `src-tauri/Cargo.toml` → `package.version`
- `package.json` → `version`

Use semantic versioning, for example `1.0.0`, `1.0.1`, `1.1.0`.

Git tags must match: tag `v1.0.1` → app version `1.0.1`. The release workflow fails if they differ.

## Release procedure

1. Update version in all three files above.
2. Write release notes (updater shows them when an update is available).
3. Commit on your release branch (for example `1.0` / `main`).
4. Create and push an annotated tag:
   ```powershell
   git tag -a v1.0.1 -m "TerraTools 1.0.1"
   git push origin v1.0.1
   ```
5. GitHub Actions workflow **Release** runs on the tag:
   - Validates tag vs app version
   - `npm ci`, Rust toolchain
   - `npm run tauri build --bundles nsis` with signing env vars
   - Uploads NSIS installer, `.sig` files, and `latest.json`
   - Fails if `latest.json` or Windows updater artifacts are missing

Friends on an older build use **Settings → Updates → Check for Updates → Download & Install**.

## What belongs on each GitHub Release

At minimum:

- `TerraTools_*_x64-setup.exe` (or equivalent NSIS installer name from the build)
- Matching `*.sig` signature file(s)
- `latest.json` with a valid `windows-x86_64` entry (`url` + `signature`)

The release job verifies these before finishing.

## Local build (developers)

```powershell
npm install
$env:TAURI_SIGNING_PRIVATE_KEY = "path-or-content-of-private-key"
npm run dist:win
```

Updater artifacts appear under `src-tauri/target/release/bundle/` when `createUpdaterArtifacts` is true.

## Testing checklist

### Automated (local)

- `npx tsc --noEmit`
- `npm test` (includes `src/services/updates/format.test.ts`)

### Manual (required before trusting a release)

Use two real installed builds (not `npm run dev`).

| Case | Setup | Expected |
| --- | --- | --- |
| A. Up to date | Install `v1.0.0`, latest release is `1.0.0` | “TerraTools is up to date.” |
| B. Normal update | Install `1.0.0`, release `1.0.1` | Detect → download progress → install → restart → version `1.0.1` |
| C. Version jump | Install `1.0.0`, latest `1.3.0` | Single successful update to `1.3.0` |
| D. Offline check | Disconnect network, check | Friendly connection message, app still works |
| E. Offline download | Disconnect mid-download | Failure message, installed app unchanged, Retry works |
| F. Bad signature | Tamper release artifact or wrong key | Update rejected, app unchanged |
| G. Broken manifest | Remove `latest.json` from a test release | Clear failure, no install |
| H. After update | Open Settings | Installed version matches; optional one-time “updated to …” notice |
| I. Re-check | After update | “Up to date” |

## Release checklist

- [ ] Version bumped in `tauri.conf.json`, `Cargo.toml`, `package.json`
- [ ] Changelog / release notes ready
- [ ] Tag matches version (`vX.Y.Z`)
- [ ] `TAURI_SIGNING_PRIVATE_KEY` (and password if needed) set in GitHub
- [ ] CI release workflow green
- [ ] Installer attached to GitHub Release
- [ ] `latest.json` attached and points at the new `.exe` with correct signature
- [ ] Clean install of previous version successfully updates to the new one

## User-facing behavior

- **Check for Updates** only checks; it does not install.
- **Download & Install** starts download, verifies signature, runs passive installer, restarts.
- Failures leave the current installation in place.
- Offline tools continue to work without internet.