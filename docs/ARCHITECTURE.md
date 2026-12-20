# Bingo 7.0.2 architecture

Bingo is a sandboxed Electron desktop workbench with a local-only backend. This document describes the free product build in this repository, not the original publisher's application.

## Runtime topology

```text
┌──────────────────────── main process (Node) ────────────────────────┐
│ app lifecycle · single-instance lock · WindowManager                │
│ WorkspaceRepository → JsonStore<AppData> → workspace.json           │
│ BookingEngine (in-memory, timed) · backup.ts (scrypt/AES-GCM)       │
│ validated ipcMain handlers · session request/CSP/permission policy  │
└──────────────────────────────┬──────────────────────────────────────┘
                               │ contextBridge through sandboxed preload
┌──────────────────────────────▼──────────────────────────────────────┐
│ renderer (Chromium, nodeIntegration=false, contextIsolation=true)   │
│ React 19 + HashRouter + Zustand · no network · no Node access       │
└─────────────────────────────────────────────────────────────────────┘
```

- `src/main/index.ts` takes the single-instance lock, isolates user data when `BINGO_USER_DATA_DIR` is set, installs security policy, constructs the repository and booking engine, registers IPC and opens the workspace window.
- `src/main/windows/WindowManager.ts` owns the main workspace window and at most eight compact booking windows. New windows, sub-frames, drag-drop navigation and off-document navigation are denied. In production the main window opens `bingo://app/index.html#/tickets`; booking windows open `bingo://app/index.html#/booking/:ticketId`. Development uses the configured Vite origin with the same hash routes.
- `src/preload/index.ts` exposes `window.bingo`. It maps typed methods to fixed IPC channels and is the only renderer-visible bridge. It exposes no raw `ipcRenderer`, Node module, filesystem API or arbitrary URL opener.
- The renderer uses HashRouter, so packaged routing never needs a remote server. A dedicated `bingo://app` protocol serves the bundled renderer; a legacy `#/license` URL redirects to `#/tickets`.

The earlier Ed25519 demo-licence gate and signer were removed from the product build. There is no licence namespace in the bridge, no verification status in `AppData`, no remembered-licence file and no hidden gate. Workspace access begins directly after bootstrap.

## IPC and validation

`src/shared/ipc-channels.ts` is the complete channel list. Main handlers live in `src/main/ipc/registerIpc.ts`; the renderer never imports `electron`.

Every invoke handler is registered through a shared wrapper that rejects calls unless:

1. the sender is the local renderer's main frame, and
2. the sender URL is `bingo://app/index.html` (or the Vite dev origin during development).

Arguments are then checked with Zod schemas (`TicketInputSchema`, `ProfileInputSchema`, `PaymentInputSchema`, `ProxyInputSchema`, `SettingsPatchSchema`) or explicit type/length/allowlist checks. Browser-window operations use only the sender window. File dialogs are native Electron dialogs. Mutations return validated data and broadcast a fresh snapshot with `data:changed`.

Renderer-facing groups are `app`, `data`, `tickets`, `profiles`, `payments`, `proxies`, `tokens`, `settings`, `premium`, `history`, `booking`, `windows`, `transfer` and `integrations`. There is no generic “invoke any channel” API.

## Data model and persistence

`src/shared/schemas.ts` defines the runtime Zod contracts and TypeScript types.

`AppData` (`schemaVersion: 1`) contains:

- `tickets` — saved drafts with routes, travel date, train, class, quota, up to four passengers and references to local profile/payment/proxy records;
- `profiles` — usernames and display labels, readiness/active flags and timestamps; no password field;
- `payments` — demo labels, kinds, non-live gateways and identifiers; exactly one default when present;
- `proxies` — protocol/host/port labels; exactly one built-in Home IP route; “check” is syntax-only;
- `tokens` — local readiness timestamps for `web`, `app`, `app_premium` and `tls`; never tokens;
- `history` — completed synthetic simulations with `simulated: true` and a `DEMO` PNR pattern;
- `settings` — simulation timing and cosmetic preview/news state.

`WorkspaceRepository` centralizes all domain invariants: date validity, same-station rejection, unique identifiers/usernames, reference protection for profiles/payments/proxies, one system proxy, default payment normalization and synthetic history. Successful mutations call `onChanged`, which broadcasts the full snapshot.

`JsonStore<T>` persists one JSON document with synchronous atomic replacement: clone the in-memory value, mutate, validate, write a sibling `.tmp` file, rename it into place. It snapshots via `structuredClone`. If the existing document cannot be parsed or validated, it renames the original to `workspace.json.corrupt-<timestamp>`, starts from seed data, and reports `storeRecovered` / `corruptBackupPath` through `AppInfo` for the recovery banner.

The workspace file is plaintext under Electron's per-user data folder. Only exported backup files are encrypted. Set `BINGO_USER_DATA_DIR` to an absolute path to isolate tests or portable runs.

## Booking simulation

`BookingEngine` is a per-ticket state machine held in main-process memory. It never opens a browser, socket, account or payment session.

```text
searching → fare_ready → captcha → payment → processing → booked
                   │           │          │          │
                   └───────────┴──────────┴──────────┴→ cancelled / failed
```

- `start(ticket, method)` accepts one of `web`, `app`, `app_premium`, `tls`; all use the same simulation.
- The simulated fare is the selected class base fare times passenger count; currency is INR. It is not a railway quote.
- `confirmFare` moves to `captcha`. The only accepted practice phrase is `DEMO` (trimmed, case-insensitive). Wrong entries leave the phase unchanged.
- `choosePayment` requires an existing saved payment and moves through `processing` to `booked` after a timer. A fresh `DEMO` + six-character PNR is generated with `randomBytes`; a synthetic history record is appended by the `onBooked` callback.
- Cancel/fail/reset are explicit transitions. Editing/deleting a ticket, resetting, importing a backup or closing the main window clears relevant sessions/timers. Windows are capped at eight.
- Timers are disposed on application quit. Settings offer normal timing (850 ms search, 900 ms confirmation) or fast timing (120 ms).

A regex/rule parser in `src/renderer/src/lib/tripParser.ts` backs **PNR AI**. It reads English trip text against bundled catalogues, returns found/missing fields and prefills the normal ticket form. It is deterministic, local and not an LLM.

## Encrypted backups

`src/main/services/backup.ts` exports only `tickets`, `profiles`, `payments`, `proxies` and `history`; global settings, tokens and the built-in proxy are handled by merge/replace rules.

- Password minimum: 8 characters, maximum accepted IPC length 500.
- KDF: `scrypt`, N=32768, r=8, p=1, 32-byte derived key, random 16-byte salt.
- Cipher: AES-256-GCM with a random 12-byte IV and authentication tag.
- Envelope fields: format, version, KDF, cipher, salt, IV, tag and base64 ciphertext.
- Import limit: 25 MB, envelope and decrypted payload parsed with Zod, unique-id/reference/default/system-proxy integrity checks, then merge or replace in the repository.
- Merge keeps current records and overlays incoming by id. Replace preserves a single built-in Home IP route. Both re-normalize defaults and validate references before persisting.
- A wrong password, tampered envelope/ciphertext or malformed payload fails closed. The password is never stored or logged.

The backup format is versioned and local to this rewrite; it is not the original application's vault format.

## Security boundary

`src/main/security.ts` installs policy on the default Chromium session:

- **CSP production:** `default-src 'self'`; `script-src 'self'`; `style-src 'self' 'unsafe-inline'`; `img-src 'self' data: blob:`; `font-src 'self' data:`; `connect-src 'none'`; `media-src 'none'`; `worker-src 'none'`; `frame-src 'none'`; `object-src 'none'`; `form-action 'none'`; `base-uri 'none'`; `frame-ancestors 'none'`.
- **Development exception:** only the configured Vite origin and its local HMR WebSocket may connect; scripts additionally allow Vite's inline/eval development transforms.
- **Request guard:** the app's `bingo://app` origin plus Chromium-local `data:`, `blob:`, `devtools:`, `chrome:` and `about:` stay available; `file:` is allowed only alongside development mode. Only the dev URL is additionally allowed in development. Every other HTTP(S)/WS(S) or custom scheme is cancelled. Errors never include untrusted request content beyond a truncated log URL.
- **Permissions:** permission checks and requests are denied. The app needs no camera, microphone, geolocation, notifications or clipboard-read permission. Clipboard writes go through a validated main-process IPC method.
- **Headers:** any response CSP is removed and the policy above is installed. The custom protocol also sets the policy directly on the HTML response.
- **Window policy:** all windows use `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, `webSecurity: true`, `navigateOnDragDrop: false`, no menu, denied `window.open`, denied subframes/webviews and only same-document navigation.
- **IPC trust:** sender frame/URL checks run before handlers; mutations use runtime schemas or explicit guards.
- **External links:** only fixed keys from `src/shared/originalLinks.ts` resolve to HTTPS destinations and are handed to `shell.openExternal`; arbitrary URLs are rejected. External destinations are not loaded inside the app.
- **Telemetry/update:** none. There is no auto-updater, analytics or remote configuration fetch.

### Electron fuses

`electron-builder.yml` applies fuses to the packaged runtime:

| Fuse | Value | Effect |
| --- | --- | --- |
| `runAsNode` | off | `ELECTRON_RUN_AS_NODE` cannot turn the app executable into Node |
| `enableNodeOptionsEnvironmentVariable` | off | ignores `NODE_OPTIONS` / extra CA injection |
| `enableNodeCliInspectArguments` | off | ignores debugger CLI flags |
| `enableCookieEncryption` | on | Chromium cookies use OS-backed encryption |
| `enableEmbeddedAsarIntegrityValidation` | on | Windows validates the packaged ASAR |
| `onlyLoadAppFromAsar` | on | prevents loading an unpacked replacement app directory |
| `grantFileProtocolExtraPrivileges` | off | removes legacy broad `file:` privileges |

The test harness uses `--no-sandbox` / `--disable-gpu` only to make Electron launch inside managed automation desktops. Those flags are not part of production defaults.

### Confined renderer protocol

`src/main/rendererProtocol.ts` registers the privileged `bingo` scheme before `app.whenReady()` and serves only `bingo://app/...` from the bundled `out/renderer` directory. It decodes and resolves the requested path, rejects null bytes and any path outside that directory, returns MIME-specific responses with `X-Content-Type-Options: nosniff`, and marks hashed assets immutable. Missing files return 404 and filesystem failures return 500 without exposing local paths.

This design lets the production fuse `grantFileProtocolExtraPrivileges` stay **off**, so the renderer has neither legacy `file:` privileges nor direct access to the local filesystem. The preload remains sandboxed and all data still flows through validated IPC.

### Remaining security caveats

- The Windows installer is unsigned. Authenticode verification, reputation and SmartScreen trust require a code-signing certificate that is not present in this repo.
- Local workspace JSON and application code are not a defense against a compromised OS account, malware or physical access.
- The IPC sender check is an application-level control; OS sandboxing and Electron's own security updates remain required.
- Original external links leave the app. The project cannot vouch for third-party sites or downloads.

## Original integrations and external links

`src/shared/integrations.ts` catalogues 10 groups / 114 unique original actions for parity. `src/main/integrations/originalIntegrations.ts` exposes an **empty active endpoint map**. `invokeOriginalIntegration` validates the action key and immediately throws `OriginalIntegrationUnavailableError`; it never falls back to the simulator, launches a browser, opens a socket, reads a file or handles an account/payment/proxy/token. Unknown keys are rejected. Session recording is absent.

`src/shared/originalLinks.ts` maps seven fixed keys to HTTPS destinations for Support, WhatsApp, Telegram, Training Center, APK download and SLOT IP controls. The main process checks the key/protocol and calls `shell.openExternal`; it rejects arbitrary URLs. These links are explicit click-throughs and are labelled external in the UI.

## Packaging and release

`electron-builder.yml` targets Windows x64 NSIS with:

- app id `com.bingo.app`, product name `Bingo`, version `7.0.2`;
- ASAR packaging, uncompressed runtime icon resource, artifact `Bingo-7.0.2-x64.exe`;
- non-one-click assisted installer, selectable install path, desktop/start-menu shortcuts;
- fuses listed above; code signing intentionally disabled only because no certificate is available.

`scripts/electron-builder.mjs` keeps NSIS/7-Zip/cache work under `.tmp/`, clears `ELECTRON_RUN_AS_NODE`, and forwards arguments. `scripts/electron-vite.mjs` similarly keeps Vite temp work local. Release artifacts go to `release/` and are not committed.

GitHub Actions workflows in `.github/workflows/` run the verification gates and publish the installer, checksums, provenance attestation and static site. The static site in `site/` is independent of Electron and contains no scripts, external fonts or analytics.

## Test strategy

- **Unit (`npm test`)**: 8 Vitest files / 44 tests for schema/date rules, repository invariants, JSON store recovery, booking state machine, encrypted backup and integrity, trip parser, fixed external links and disabled integration catalogue/errors.
- **Built Electron smoke (`npm run test:e2e`)**: builds production bundles, launches Electron under Playwright with an isolated profile, then drives 21 checks. It verifies direct workspace boot/no licence namespace, legacy route redirect, ticket creation, booking and synthetic PNR, history, setup pages, PNR parse/prefill, Premium preview, News/external-key rejection, disabled tools, backup UI, Settings without licence controls, Guide/Vault and reset cleanup. It checks zero renderer console/page errors and refreshes screenshots/manifest.
- **Packaged smoke (`npm run test:packaged`)**: reads the executable's actual fuse wire and asserts all eight configured states, launches `release/win-unpacked/Bingo.exe`, then attaches through Chromium DevTools Protocol because the production fuses disable the Node inspector that Playwright's Electron driver needs. It confirms the renderer boots from `bingo://app`/ASAR without a licence, packaged app info, News/external-link rejection, disabled tools, a second compact BrowserWindow with fixed 620 × 850 bounds and zero console errors (8 checks).
- **Landing-site matrix (`npm run test:site`)**: serves `site/` at the real `/bingo-7.0.2/` mount path and loads it in Chromium, Firefox and WebKit at 1440, 768, 390 and 320 px widths. Each engine checks single-H1/CTA-content, all 7 images, local fonts, native `<details>` FAQ, no horizontal overflow, zero console/page errors, failed/external requests. Set `BINGO_SITE_URL` to run the same checks against the live Pages URL.
- **Not automated:** native save/open file dialogs and full NSIS installer UI install/uninstall. Backup cryptography/merge rules and the unpacked packaged app are covered instead.

Result manifests are in `docs/e2e-result.json`, `docs/packaged-smoke-result.json`, `docs/site-browser-result.json` and `docs/release-verification.json`.
