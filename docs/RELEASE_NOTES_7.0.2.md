# Bingo 7.0.2

Bingo 7.0.2 is the first public, free product build of the offline practice workbench for rail-booking workflows.

## Highlights

- Opens directly into the local workspace — **no licence key, activation server or sign-in**.
- Practice the full booking workflow in compact windows: simulated fare, `DEMO` phrase, demo payment and a synthetic `DEMO…` PNR.
- Ticket workspace with local drafts, profiles, payment labels, proxy labels, token readiness, history and a deterministic PNR text parser.
- Encrypted backup export/import using scrypt and AES-256-GCM.
- Hardened Electron package: strict CSP, denied remote requests and browser permissions, context isolation, sandboxing and production Electron fuses.
- Published SHA-256 checksum and GitHub build provenance attestation.

## Download

Download `Bingo-7.0.2-x64.exe` for **Windows 10/11 x64** and compare it with `SHA256SUMS.txt`. The installer is unsigned, so Windows SmartScreen may show an unknown-publisher warning. Download only from this repository's Releases page.

## Important boundaries

Bingo is a simulator. It does not contact IRCTC, a railway, bank, payment gateway, proxy or token service. It cannot buy a real ticket and produces no valid PNR. Do not enter real credentials, card numbers, PINs or other secrets. Original live-tool actions remain deliberately disabled stubs; fixed community links open only in the system browser after an explicit click.

## Verification

The release workflow gates publication on TypeScript checks, unit tests, a Playwright-driven Electron smoke test, packaging, a packaged-executable smoke test that asserts all eight production fuse states, and the landing page tested in Chromium, Firefox and WebKit. Release evidence is attached to the workflow run. The installer digest is in `SHA256SUMS.txt`.

## Source and rights

New source is MIT-licensed. Fonts retain their SIL OFL terms. Original Bingo artwork/data retain their originators' rights and are excluded from the MIT grant; see `assets/README.md` and `THIRD_PARTY_NOTICES.md`. This is an unofficial project and is not affiliated with or endorsed by the original publisher or IRCTC.
