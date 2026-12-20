# Bingo 7.0.2

**A free, offline-first Electron practice workbench for rail-booking workflows.**

[Live site](https://22f3002231.github.io/bingo-7.0.2/) · [Download for Windows](https://github.com/22f3002231/bingo-7.0.2/releases/latest/download/Bingo-7.0.2-x64.exe) · [Releases](https://github.com/22f3002231/bingo-7.0.2/releases/latest) · [Source](https://github.com/22f3002231/bingo-7.0.2)

> **Practice-only software.** Bingo does not contact IRCTC, a railway, a bank, a payment gateway, a proxy provider or a token service. Every generated PNR starts with `DEMO` and is not valid for travel. Do not enter real account credentials, card numbers, PINs or other secrets.

The app is a clean-room Electron + React + TypeScript rebuild of the Bingo 7.0.2 workspace. The **free product build opens directly into the workspace without a licence key**. It has no activation server, online account, real booking path or telemetry.

![Bingo 7.0.2 tickets workspace](docs/screenshots/02-tickets.png)

## Download and install

The current release targets **Windows 10/11 x64**.

1. Open the [latest release](https://github.com/22f3002231/bingo-7.0.2/releases/latest) or the [live site](https://22f3002231.github.io/bingo-7.0.2/).
2. Download `Bingo-7.0.2-x64.exe` and read the published `SHA256SUMS.txt`.
3. Run the installer, choose an installation folder, and open **Bingo**.
4. No licence key or sign-in is required. The seeded workspace opens on first launch.

The Windows installer is **not code-signed** because no publisher signing certificate was supplied. Windows SmartScreen can therefore show an “unknown publisher” warning. Download only from the official repository Releases page and check the SHA-256 digest before running the installer. The build is attested in GitHub Actions, but an attestation is not a substitute for an Authenticode signature.

## What is in 7.0.2

- **Ticket workspace** — create, edit, duplicate, delete, search, sort, import and share portable `BT1.` setup codes for local ticket drafts.
- **Guarded practice booking** — open up to eight compact booking windows, walk through simulated fare, practice phrase, demo payment and confirmation, then receive a synthetic `DEMO…` PNR.
- **Local setup pages** — profiles, demo payment labels, proxy route labels and method-readiness cards store local-only metadata; they never authenticate or connect to anything.
- **PNR AI parser** — deterministic, local trip-text parsing against bundled station and train catalogues. It is not an LLM and makes no network call.
- **Encrypted backups** — export and import workspace collections with AES-256-GCM and a scrypt-derived key; merge or replace local data with a password of at least eight characters.
- **Local history and recovery** — completed simulations are marked `simulated: true`; malformed workspace files are preserved beside the data folder before recovery.
- **Offline-first boundary** — strict CSP, denied remote requests, denied Chromium permissions and disabled live-provider gateways.
- **Release hardening** — packaged Electron fuses disable run-as-Node, CLI inspection and `NODE_OPTIONS`, enable OS-backed cookie encryption and ASAR integrity/only-from-ASAR loading.

The [live product site](site/index.html) is a static landing page with no analytics, third-party fonts or scripts.

## Feature tour

| Tickets workspace | Simulated fare checkpoint |
| --- | --- |
| ![Seeded Bingo tickets workspace](docs/screenshots/02-tickets.png) | ![Simulated fare dialog in a compact booking window](docs/screenshots/05-fare-ready.png) |

| Completed practice run | Encrypted backup page |
| --- | --- |
| ![Synthetic DEMO PNR booked card](docs/screenshots/08-booked-card.png) | ![Encrypted export and import page](docs/screenshots/17-transfer.png) |

| Settings | Local setup pages |
| --- | --- |
| ![Settings with simulation, local workspace and about panels](docs/screenshots/18-settings.png) | ![Local profiles page without credentials](docs/screenshots/10-profiles.png) |

The checked-in verification captures are produced by an isolated Electron smoke run. Its manifest is [`docs/e2e-result.json`](docs/e2e-result.json).

### Retired licence gate

Version 7.0.2 is the free product build. The earlier offline demo-licence gate, signing key, signer CLI and licence IPC surface were removed. A legacy `#/license` route redirects to the workspace, and the preload bridge exposes no `license` namespace. There is no hidden activation, expiry or paid-entitlement path.

### Guarded simulation

Opening a saved ticket creates a compact booking window. Choosing **WEB**, **APP**, **APP PREMIUM** or **TLS** starts the same local state machine. The fare is the class base fare multiplied by passenger count; it is not railway pricing. Continuing requires the literal phrase `DEMO`, and choosing a demo payment label creates a synthetic PNR after a short delay. No browser automation, payment, reservation, availability lookup or token issuance exists behind any method.

### Local only

Workspace data is plaintext JSON under Electron's per-user data folder. Only exported backups are encrypted. Remembered local state is never uploaded. Set `BINGO_USER_DATA_DIR` to an absolute directory to isolate the workspace for development or tests.

### Original external links and deliberately disabled tools

A small set of original community/support buttons opens fixed HTTPS destinations in the **system browser** after an allowlist lookup in the main process. No page loads in-app. Third-party destination ownership and current safety are not guaranteed by this project.

The wider [Original Live Tools](src/shared/integrations.ts) catalogue (10 groups / 114 actions) exists only as explicitly disabled gateway stubs. Every action throws before any browser, account, payment, proxy, network, vault or file operation. Session recording is absent.

## Development

### Requirements

- Node.js **`^20.19.0 || >=22.12.0`** and npm
- A graphical desktop for Electron (Windows is the release target)

```powershell
npm ci
npm run dev       # Electron with Vite development server
npm test          # unit tests
npm run build     # typecheck + production bundles in out/
npm start         # preview built application
npm run test:e2e  # build + real Electron smoke test and screenshot refresh
```

### Packaging

Both commands first run the normal build and then call the checked-in electron-builder wrapper, which keeps NSIS/7-Zip scratch files under `.tmp/`.

```powershell
npm run pack   # release/win-unpacked/Bingo.exe
npm run dist   # release/Bingo-7.0.2-x64.exe + blockmap
npm run test:packaged  # smoke-test the unpacked executable after npm run pack
```

Packaging uses app id `com.bingo.app`, Windows x64 NSIS, ASAR packaging and Electron fuses. See [`electron-builder.yml`](electron-builder.yml) and [`scripts/electron-builder.mjs`](scripts/electron-builder.mjs). The installer is unsigned until a code-signing certificate and secrets are configured.

### Deployment

GitHub Actions contains two release workflows:

- **CI** runs typecheck, unit tests, build, Electron smoke and packaging on Windows. It uploads the E2E manifest and screenshots as artifacts.
- **Release** verifies the project, builds the installer, runs the packaged smoke test, writes `SHA256SUMS.txt`, attests build provenance, creates the GitHub Release and deploys the static `site/` folder to GitHub Pages.

See [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) for the manual commands, required permissions and verification checklist.

## Architecture at a glance

| Surface | Location | Responsibility |
| --- | --- | --- |
| Main process | `src/main/` | Window lifecycle, validated IPC, local persistence, booking state machine, backup crypto and network/permission policy |
| Preload bridge | `src/preload/index.ts` | Narrow `contextBridge` API (`window.bingo`); no raw Node or `ipcRenderer` access in the renderer |
| Renderer | `src/renderer/` | Sandboxed React 19 single-page workspace with HashRouter and local Zustand state |
| Shared contracts | `src/shared/` | IPC channel names, bridge types, Zod schemas, catalogues, disabled integration list and fixed external-link allowlist |
| Assets | `assets/` | Bundled fonts, images, station and train catalogues |
| Site | `site/` | Static public product/landing page deployed to GitHub Pages |
| Tests | `tests/` | Vitest unit suites plus Playwright-driven built and packaged Electron smoke checks |

All windows use `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, `webSecurity: true`, `navigateOnDragDrop: false`, denied new windows and a single-instance lock. The packaged renderer is served from a path-confined `bingo://app` protocol rather than privileged `file://` URLs. IPC callers must be the trusted main frame of that local document. Browser permissions are denied, and the production response policy uses `script-src 'self'`, `connect-src 'none'`, `frame-src 'none'`, `object-src 'none'` and `form-action 'none'`.

The workspace document is an atomic, Zod-validated JSON store. Booking sessions are in main-process memory and are reset when tickets change, the workspace resets or imports are applied. Backups use AES-256-GCM with random salt/IV and authenticated metadata. Full details are in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Verification

The release is gated on:

- **TypeScript** — both Node and web projects pass `tsc --noEmit`.
- **Unit tests** — Vitest suites cover booking state transitions, persistence and corruption recovery, backup encryption/integrity and merge/replace, schemas, trip parsing, local setup rules, fixed external links and disabled integrations.
- **Built Electron smoke** — Playwright drives the real application through workspace boot, ticket creation, compact-window booking, synthetic PNR, history, setup pages, parser prefill, Premium preview, News, disabled tools, backup UI, Settings, Guide/Vault and reset cleanup.
- **Packaged smoke** — the production executable is asserted to carry all eight hardened Electron fuse states, then launched and exercised over Chromium DevTools Protocol. The production Node-inspector fuse stays off; the harness does not relax it.
- **Landing-site browser matrix** — [Site smoke](tests/site/multi-browser.mjs) loads the static page in headless Chromium, Firefox and WebKit at desktop/tablet/mobile widths and checks links, images, fonts, FAQ behavior, zero overflow, and zero console/external-request errors.
- **Dependency audit** — production dependencies report zero known vulnerabilities. Build/package-only tooling is tracked separately.

Current result files:

- [`docs/e2e-result.json`](docs/e2e-result.json) — **21 checks / 20 screenshots**, zero renderer console or page errors.
- [`docs/packaged-smoke-result.json`](docs/packaged-smoke-result.json) — **8 packaged-app checks**, including the actual fuse wire and 620 × 850 compact window bounds.
- [`docs/site-browser-result.json`](docs/site-browser-result.json) — Chromium, Firefox and WebKit results for the landing page.
- [`docs/release-verification.json`](docs/release-verification.json) — installer digest, size, signature status and final gate results.

Native save/open dialogs are intentionally not automated; cryptography and merge/replace rules are unit-tested. Installer installation/uninstallation UI is not automated by these checks; the packaged executable inside the generated app layout is smoke-tested.

## Scope, limitations and rights

- **No real railway functionality.** No real IRCTC integration, ticketing, train availability, reservation, payment, refund, token acquisition, account verification, proxy transport, telemetry or update feed exists.
- **No real credentials.** Profiles are labels, payments are demo handles, tokens are readiness flags and proxies are syntax-checked labels.
- **No valid tickets.** All PNRs are synthetic `DEMO` values and history records are forced to `simulated: true`.
- **No online account or update service.** The app neither checks for updates nor calls home. Release updates are downloaded from GitHub Releases by the user.
- **Unsigned installer.** SmartScreen warnings are expected. Code signing remains a release-owner credential step; see the deployment guide.
- **Assets keep their own terms.** New source is MIT-licensed under [`LICENSE`](LICENSE). Fonts are under SIL OFL 1.1. Original Bingo artwork/logos, guide images and station/train catalogues are excluded from the MIT grant and are believed to remain subject to the originator's rights. See [`assets/README.md`](assets/README.md) and [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
- **Unofficial project.** Bingo is not affiliated with, sponsored by or endorsed by the original publisher or IRCTC. Product names identify the workspace being recreated.
