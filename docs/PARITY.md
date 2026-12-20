# Parity audit — original Bingo 7.0.2 vs. this rewrite

This audit compares the supplied original **page/bridge map** and reference captures with the rewrite. It is an offline, static/reference comparison: the installed original was not unlocked or patched, no account credentials were used, and no live IRCTC/booking/payment request was made.

## How to read the statuses

- **Equivalent (local):** the same screen or workflow exists using local data or a simulation.
- **Wired stub:** the action exists in **Original Live Tools** and/or a contextual screen button, uses typed IPC and reaches the main-process gateway, but the gateway is intentionally disabled and throws `OriginalIntegrationUnavailableError`.
- **Intentional difference:** the rewrite deliberately does not reproduce a vendor or real-provider behaviour.

All live provider actions are listed in [`src/shared/integrations.ts`](../src/shared/integrations.ts), shown at `/integrations`, and resolve in the main process through [`originalIntegrations.ts`](../src/main/integrations/originalIntegrations.ts). The active upstream endpoint map in that file is empty and the endpoint block is commented out.

The catalogue contains **10 groups / 114 unique actions**. The tenth group, **Original bridge compatibility**, carries 57 additional granular disabled actions for the remaining original preload methods in the static bridge map (app helpers, vault/window helpers, profile update/bulk import, history details, banks/Freecharge subflows, extension/phone checks, mini-window pairing/height/account actions, booking OTP/QR/date/warm-up actions, and PNR preview). **Session recording was removed entirely at the user's request** and has no start/upload action or UI control. Contextual disabled buttons were also added to the ticket form, profiles, tokens, proxies, payments, PNR AI, Premium, News and Settings, plus new clean-room `Vault` (`/vault`) and `Guide & Safety` (`/guide`) pages.

## Original renderer pages

| Original page / window | Original role | Rewrite equivalent | Status |
| --- | --- | --- | --- |
| `license.html` | Software activation gate, remembered key, reset | Retired in the free product build; `#/license` redirects to the workspace and no licence bridge exists | Intentional difference: no licence gate or remembered key. Original activation-server validation and paid passes remain disabled stubs (`platform.activation.validate`, `platform.pass.purchase`) |
| `toolbar.html` | Compact toolbar, brand/settings/token menus, launcher | `AppShell.tsx` + `Toolbar.tsx`; in-app routes plus real compact booking windows | Equivalent navigation; single workspace window instead of a tiny separate toolbar window |
| `new-ticket.html` | Full ticket draft form: route/date/train/class/quota, passengers, contact, bank, options, save | `TicketFormPage.tsx` + offline station/train catalogues + `TicketFormPage` validation | Equivalent local draft form; live train search, availability and fare are wired stubs |
| `open-ticket.html` | Saved ticket cards/table, search, edit, duplicate, delete, launch, import/copy | `TicketsPage.tsx`; search, sort, CRUD, duplicate, `BT1.` codes, launch, delete past/all | Equivalent local workflow |
| `mini.html` | Compact execution window, status stages, method buttons, fare/OTP/CAPTCHA/payment prompts, booked card | `BookingPage.tsx` + `BookedCard.tsx` + `BookingEngine.ts` | Equivalent **simulation**; real browser/login/OTP/CAPTCHA/payment/QR/live-booking/PDF actions are wired stubs |
| `history.html` | Booking history with date/account filters, refresh, delete | `HistoryPage.tsx`; seven date filters, refresh, per-row/all delete | Equivalent local synthetic history |
| `profile.html` | IRCTC account labels/verification, active toggles, delete | `ProfilesPage.tsx`; local profiles, readiness and active flags, delete protection | Equivalent local label manager; real IRCTC login/verify/bulk-verify are wired stubs |
| `tokens.html` | Live/Server/Premium token setup, phone pairing, extension/APK flows | `TokensPage.tsx`; four local method-readiness cards, original help/APK links, `Original Live Tools` | Equivalent local readiness; live tokens, extension, phone/QR pairing are wired stubs |
| `proxy.html` | Proxy CRUD/test and mode switch | `ProxiesPage.tsx`; protocol/host/port labels, built-in Home IP, syntax-only test | Equivalent local manager; live proxy test/rotate/TLS/IP-switch are wired stubs |
| `payment.html` | UPI/demo payment methods, Freecharge/live gateway flows | `PaymentsPage.tsx`; demo labels/kinds/gateways/defaults | Equivalent local label manager; live gateway/Freecharge/bank/refund actions are wired stubs |
| `pnr.html` | Booked-ticket/PNR presentation and preview | `BookedCard.tsx` inside the compact booking window | Equivalent simulation card; live PNR lookup/e-ticket PDF are wired stubs |
| `pnr-ai.html` | AI chat, parse/agent, credits, ticket PDF | `PnrAiPage.tsx` + deterministic `tripParser.ts` | Equivalent local draft parser; remote AI chat/parse/agent/credits/ticket PDF are wired stubs |
| `premium-pass.html` | Daily/premium plan status, ordering and entitlement UI | `PremiumPage.tsx`; local cosmetic preview, no checkout | Equivalent preview UI; paid pass purchase is a wired stub |
| `news.html` | Announcements, community buttons, training center | `NewsPage.tsx`; bundled rewrite notes, read state, live original community buttons | Equivalent local journal + real external links; remote news/support fetch are wired stubs |
| `transfer.html` | Password-protected export/import with preview and merge/replace | `TransferPage.tsx`; AES-256-GCM + scrypt export, merge/replace import, 8-char password | Equivalent local encrypted backup |

## Original auxiliary Electron pages

| Original page | Rewrite position | Status |
| --- | --- | --- |
| `electron/update.html` | No separate updater splash; **Original Live Tools → Activation server, passes & updates** | Update check/download are wired stubs |
| `electron/vault.html` | `VaultPage.tsx` at `/vault` (linked from Settings), plus **Original Live Tools** | Vault create/unlock/reset are wired stubs; session recording was removed and is intentionally absent |
| `electron/guide.html` | `GuidePage.tsx` at `/guide` (linked from Settings), plus [README](../README.md) and [ARCHITECTURE](ARCHITECTURE.md) | Safe clean-room guide; no separate vendor login-guide window |
| `electron/instructions.html` | `GuidePage.tsx` safe placeholder + Original Live Tools stubs | Intentional difference: the vendor's multi-account/IP-rotation instructions are not copied; safe boundaries are documented instead |
| `electron/free-premium.html` | `PremiumPage.tsx` local preview | Equivalent preview notice; no live promotion or paid entitlement |
| `electron/templates/ticket-template.html` | No local e-ticket renderer; e-ticket actions are stubs | `rail.ticket.pdf` and `pnrai.ticket_pdf` throw the disabled-gateway error |

## Original bridge/live groups

| Original bridge group | Rewrite coverage |
| --- | --- |
| Activation, remembered key, reset | Licence gate removed for the free product build; original activation server/pass purchase are disabled stubs |
| Tickets, profiles/payments/proxies, history, settings, transfers | Fully local equivalents in `WorkspaceRepository` and the pages above |
| Train catalogues, availability, fares, PNR, booking, cancellation, e-ticket | Offline station/train catalogues + simulated booking state machine; all live train/PNR/booking/PDF actions are wired stubs |
| IRCTC login, OTP, CAPTCHA/OCR, account verify/bulk verify | Local profile labels only; live account actions are wired stubs |
| Browser launch/profile/cleanup, Web3–Web7 profiles, Web6 download, Camoufox | No browser process is launched; all are wired stubs under “Browser launching & automation” |
| Token capture, extension, phone pairing, QR, token clear | Local readiness cards + live original help links; all live token/pairing actions are wired stubs |
| Payments, Freecharge registration/OTP/bank linking/balance/refund | Demo payment labels only; all live payment actions are wired stubs |
| PNR AI chat/parse/agent/credits/ticket PDF | Deterministic local draft parser only; all remote AI actions are wired stubs |
| News/community/support, updater, paid passes | Local journal + live external support/community links; remote fetch/update/pass purchase are wired stubs |
| Proxy testing/rotation, TLS client requests, IP switching | Local route labels + syntax checks only; all live network actions are wired stubs |
| Multi-account slots, parallel launch/stop/cancel | Up to eight independent **simulated** compact booking windows; live slot/account actions are wired stubs |
| Vault | Local Vault page + `vault.create`/`unlock`/`reset` wired stubs; working encrypted backup file uses a separate format. Session recording is intentionally absent. |
| Remaining granular preload methods | **Original bridge compatibility** group: 57 additional disabled gateway actions covering the small helper/sub-flow methods listed in the original static map. Code-level coverage only; none actually executes. |

## Remaining non-parity

- Real provider behaviour (browsers, IRCTC, payments, proxies, remote AI, activation, updater, vault) is **not implemented and not pretended to work**. Each action throws before any external operation.
- Session recording is intentionally omitted and has no wired control, by user request.
- The rewrite uses one main workspace window (with in-app pages) plus compact booking windows instead of the original set of separate renderer windows.
- Vendor-only login/instructions content is intentionally not copied.
- Native OS save/open dialogs in the backup page are not automated by the E2E; cryptography and merge/replace logic are unit-tested.
- The granular bridge methods are represented by disabled compatibility actions, not by real provider implementations or exact original function signatures.

## Verification trail

`npm test` covers the integration catalogue (including absence of session-recording keys) and that every known action rejects with the disabled-gateway error. `npm run test:e2e` opens **Original Live Tools**, clicks a live action and checks the explicit error, then checks Guide & Safety and the Vault page's contextual disabled action; `npm run test:packaged` repeats the live-tools check in the packaged executable. See [`e2e-result.json`](e2e-result.json), [`packaged-smoke-result.json`](packaged-smoke-result.json), and the screenshots [`21-original-live-tools.png`](screenshots/21-original-live-tools.png) and [`22-vault-disabled-actions.png`](screenshots/22-vault-disabled-actions.png).
