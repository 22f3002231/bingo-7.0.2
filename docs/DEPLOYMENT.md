# Release and deployment

Bingo 7.0.2 ships as a Windows x64 installer on GitHub Releases and a static landing page on GitHub Pages. There is no application server, database, runtime secret or persistent backend to operate.

## Public endpoints

| Endpoint | URL |
| --- | --- |
| Landing page | `https://22f3002231.github.io/bingo-7.0.2/` |
| Repository | `https://github.com/22f3002231/bingo-7.0.2` |
| Latest release | `https://github.com/22f3002231/bingo-7.0.2/releases/latest` |
| Stable installer | `https://github.com/22f3002231/bingo-7.0.2/releases/latest/download/Bingo-7.0.2-x64.exe` |
| Checksum file | `https://github.com/22f3002231/bingo-7.0.2/releases/latest/download/SHA256SUMS.txt` |

A `/bingo-7.0.2/` Path prefix is intentional: asset URLs in `site/` are relative so the page works from GitHub Pages' project-site path as well as local preview.

## Automated release path

Push a version tag that matches `package.json` (for example `v7.0.2`). `.github/workflows/release.yml` then runs on `windows-latest`:

1. `npm ci`, typecheck, unit tests and the built Electron smoke test.
2. `npm run dist` to build the production NSIS installer with Electron fuses.
3. `npm run test:packaged` against `release/win-unpacked/Bingo.exe`.
4. `npm run release:checksums` to write `release/SHA256SUMS.txt`.
5. GitHub build-provenance attestation for the installer.
6. Creates or updates release `v7.0.2`, attaches installer/blockmap/checksum file and publishes it with `docs/RELEASE_NOTES_7.0.2.md`.
7. Uploads `site/` with `actions/upload-pages-artifact` and deploys it through `actions/deploy-pages`.

`.github/workflows/ci.yml` runs the same Windows verification path on pushes to `main`, pull requests and manual dispatches. It uploads the smoke manifests and refreshed screenshots as workflow artifacts. Dependabot checks npm and Actions versions weekly.

Both CI and release workflows also run `verify-site`: Playwright installs Chromium, Firefox and WebKit on Ubuntu and executes `npm run test:site`. The Pages deploy waits for that browser matrix as well as the Windows release build. The production Electron fuses remain fully enabled; the packaged smoke uses CDP after independently asserting the fuse wire, rather than re-enabling the inspector.

### GitHub setup

The one-time repository prerequisites are:

- A public repository at `22f3002231/bingo-7.0.2`.
- Pages source set to **GitHub Actions** (`build_type: workflow`), not a branch.
- Workflow permissions allow `contents: write` for Releases and `pages: write` / `id-token: write` for Pages. The workflow declares these scopes explicitly; the repository setting must not be more restrictive for the token.

With GitHub CLI authenticated as the repository owner:

```powershell
gh auth status
gh api --method POST repos/22f3002231/bingo-7.0.2/pages -f build_type=workflow
# If Pages already exists:
gh api --method PUT repos/22f3002231/bingo-7.0.2/pages -f build_type=workflow

git tag -a v7.0.2 -m "Bingo 7.0.2"
git push origin main
git push origin v7.0.2
gh run watch
```

If a release already exists and the tag needs to be rebuilt:

```powershell
gh release upload v7.0.2 release/Bingo-7.0.2-x64.exe release/Bingo-7.0.2-x64.exe.blockmap release/SHA256SUMS.txt --clobber
gh workflow run "Release and deploy" --ref main
```

## Manual release and local verification

Run on Windows x64 with Node.js 22.12 or newer and npm:

```powershell
npm ci --no-audit --no-fund
npm run typecheck
npm test -- --reporter=dot
npm run test:e2e
npm run dist
npm run test:packaged
npm run release:checksums
npm run test:site
```

Expected local artifacts:

- `release/Bingo-7.0.2-x64.exe`
- `release/Bingo-7.0.2-x64.exe.blockmap`
- `release/win-unpacked/Bingo.exe`
- `release/SHA256SUMS.txt`
- refreshed `docs/e2e-result.json`, `docs/packaged-smoke-result.json` and `docs/screenshots/`

Both smoke suites create isolated profiles under `tests/e2e/.user-data/`; the documentation screenshot masks that path with a generic public path so contributor home-directory names are not published. Native backup save/open dialogs are not automated; backup cryptography and merge/replace logic are unit-tested. The packaged executable is launched directly from the unpacked app layout, not through the NSIS installer. Its harness attaches over Chromium DevTools Protocol because production fuses disable the Node inspector used by Playwright's Electron driver.

The local installer digest must match the release's `SHA256SUMS.txt` after the workflow has built the same source and lockfile. Rebuilding locally after a source change produces a different digest; attach the artifact from the same workflow run that produced the checksum.

## Manual GitHub publishing fallback

If Actions is unavailable after local verification:

```powershell
gh release create v7.0.2 `
  release/Bingo-7.0.2-x64.exe `
  release/Bingo-7.0.2-x64.exe.blockmap `
  release/SHA256SUMS.txt `
  --title "Bingo 7.0.2" `
  --notes-file docs/RELEASE_NOTES_7.0.2.md `
  --verify-tag

# Publish site/ to the gh-pages branch and configure Pages to use that branch.
# Prefer the Actions workflow above; this branch flow is only a fallback.
git subtree push --prefix site origin gh-pages
```

With the branch fallback, set Pages to **Deploy from a branch → gh-pages → / (root)** instead of GitHub Actions.

## Code signing

The public build is unsigned because no publisher certificate is available. Windows SmartScreen will warn about an unknown publisher. The landing page, release notes and README state this explicitly; the release does not claim Authenticode verification.

To enable signing in future releases:

1. Add a base64-encoded PFX certificate as the `CSC_LINK` GitHub Actions secret and its password as `CSC_KEY_PASSWORD` (or set the equivalent `WIN_CSC_LINK` variable for local builds).
2. `scripts/electron-builder.mjs` automatically sets `CSC_IDENTITY_AUTO_DISCOVERY=true` when one of those certificate variables is present. The current setup leaves it `false` for unsigned builds.
3. Re-run `npm run dist` and verify with:

```powershell
Get-AuthenticodeSignature release\Bingo-7.0.2-x64.exe |
  Format-List Status, StatusMessage, SignerCertificate, TimeStamperCertificate
```

4. Update the unsigned-build caveats in the site/release notes and publish a new tag/release. Do not reuse an old tag silently for a newly signed artifact.

## Post-deploy verification

```powershell
# Landing page: expect HTTP 200 and title "Bingo 7.0.2"
curl.exe -sS -o NUL -w "%{http_code}`n" https://22f3002231.github.io/bingo-7.0.2/

# Release metadata and public asset download
gh release view v7.0.2 --repo 22f3002231/bingo-7.0.2
curl.exe -sSL -o downloaded.exe https://github.com/22f3002231/bingo-7.0.2/releases/latest/download/Bingo-7.0.2-x64.exe
Get-FileHash downloaded.exe -Algorithm SHA256
Get-Content release/SHA256SUMS.txt

# Re-run the browser matrix against the live Pages URL
$env:BINGO_SITE_URL = 'https://22f3002231.github.io/bingo-7.0.2/'
npm run test:site
```

Also verify:

- The Pages deployment URL from the workflow is reachable without authentication.
- The release is **Latest**, not a draft/prerelease, and contains `.exe`, `.blockmap` and `SHA256SUMS.txt`.
- The downloaded installer digest equals `SHA256SUMS.txt`.
- The landing page's installer, source, release, checksum and license links resolve.
- `docs/release-verification.json` records artifact digest, size, signature status, proof of live URLs and gate results.

## Rollback

- Delete or mark the GitHub Release as a draft/prerelease, then restore the previous release as Latest.
- Re-run the Pages deployment from the last known-good commit/tag, or revert the site commit and push `main`.
- Never upload a replacement binary under the same version without publishing its matching `SHA256SUMS.txt` and provenance attestation.
