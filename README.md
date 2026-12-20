# Bingo 7.0.2 landing site

This directory is the complete static product site for **Bingo 7.0.2**, the free, offline-first Windows practice workbench for rail-booking workflows.

- **Public URL:** <https://22f3002231.github.io/bingo-7.0.2/>
- **Repository:** <https://github.com/22f3002231/bingo-7.0.2>
- **Runtime:** none. The production site is one HTML document, one stylesheet, local images and two local font families. No JavaScript, analytics, cookies or third-party requests.

> **Practice-only product.** Bingo is a simulator. Every PNR starts with `DEMO`, no real ticket can be bought with it, and the app performs no real bookings, payments, token issuance, proxy transport or in-app network operations. Keep that boundary explicit in any copy change.

## How it is deployed

The site is published as a **GitHub Pages project site** from this `site/` directory at the `/bingo-7.0.2/` path.

1. The repository's release workflow, [`.github/workflows/release.yml`](../.github/workflows/release.yml), has a `pages` job that runs after the Windows release build. It checks out the repository, calls `actions/configure-pages@v5`, uploads this directory with `actions/upload-pages-artifact@v3` (`path: site`), and deploys it with `actions/deploy-pages@v4`.
2. In the repository settings, **Pages → Build and deployment → Source** must be **GitHub Actions** (`build_type: workflow`), not a branch. The workflow needs `pages: write` and `id-token: write`, which it already declares.
3. Pushing a version tag that matches `package.json` (for example `v7.0.2`) or running the **Release and deploy** workflow manually triggers both the GitHub Release and this Pages deployment.
4. `site/.nojekyll` tells Pages to serve the directory as plain static files, without Jekyll processing. `site/robots.txt` allows indexing and points at `site/sitemap.xml`.

The full release, manual fallback (`gh-pages` branch) and post-deploy checks live in [`docs/DEPLOYMENT.md`](../docs/DEPLOYMENT.md).

### Base-path rules

GitHub Pages serves this project under `/bingo-7.0.2/`, so every in-page asset and navigation link is **relative** (`assets/css/styles.css`, `#features`, `sitemap.xml`, and so on). Do not introduce root-relative URLs such as `/assets/...`; they would break under the project path. Absolute URLs appear only in metadata that requires them: canonical, Open Graph, Twitter, `robots.txt`, `sitemap.xml` and links to GitHub.

Releases are resolved by GitHub, not hard-coded to a tag: the installer, release notes and checksum links all use `releases/latest` or `releases/latest/download/...`. New releases still need the visible version strings on this page updated if the version changes.

## Files

| Path | Purpose |
| --- | --- |
| `index.html` | The complete single page: meta + CSP, header, hero, features, practice-only callout, screenshot gallery, quick start, FAQ, footer. |
| `assets/css/styles.css` | All styling: design tokens, layout, components, responsive rules, focus states, reduced-motion and high-contrast preferences. |
| `assets/fonts/` | `inter-400.woff2` (variable Inter), `rajdhani-600.woff2`, `rajdhani-700.woff2` and the original SIL OFL texts. |
| `assets/images/` | Local copies of the logo and three real Bingo 7.0.2 screenshots. |
| `.nojekyll` | Disables Jekyll processing on GitHub Pages. |
| `robots.txt` | Crawler policy and sitemap location. |
| `sitemap.xml` | Single-URL sitemap for the canonical landing page. |
| `README.md` | This maintenance and deployment note. |

## Design notes

The concept is a **“night timetable”**: an ink-black hero with a fine drafting grid, warm paper sections, bold condensed Rajdhani headlines and a single signal-orange accent, with hairline rules, numbered plates and a rubber-stamp motif borrowed from tickets. It deliberately avoids the purple gradients of the app's own UI while keeping the logo and real captures as the visual centre of gravity.

- **Palette:** ink `#0b1618`, paper `#f4efe4`, paper-2 `#eae3d4`, signal `#ff5c29`, deep signal `#ad370d`, muted `#4d5a58`. Text pairings are chosen to meet WCAG AA contrast; small orange text on paper uses the deep signal colour.
- **Type:** Rajdhani 600/700 for display, labels and numerals; Inter for body copy. Both are bundled locally with their licence files beside them.
- **Interactivity:** none beyond native links and the CSS-styled `<details>` FAQ. The SmartScreen FAQ item (`#smart-screen`) and the first FAQ item are open by default so deep links from the hero and quick start land on the visible answer.
- **Accessibility:** skip link, single `h1`, ordered section headings, descriptive `alt` text, visible `:focus-visible` rings, labelled landmarks, screen-reader-only “opens in a new tab” hints, and `prefers-reduced-motion` / `prefers-contrast` handling.
- **No inline scripts or style attributes.** The CSP meta tag is `default-src 'none'; img-src 'self'; style-src 'self'; font-src 'self'; script-src 'none'; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; manifest-src 'self'`. Adding an inline script/style, a remote font or a third-party image will be blocked; keep everything self-hosted and in `styles.css`.

## Changing version strings or links

`7.0.2` intentionally appears throughout the page (title, metadata, hero label, release details, filename, FAQs). When a new release ships, search `index.html`, `sitemap.xml`, `robots.txt` and this README for the old version. The repository, release, checksum and installer URLs share the `22f3002231/bingo-7.0.2` prefix. If the repository is renamed or moved, update those links and the canonical/OG/Twitter URLs together.

The visible claims to keep in sync with the product are: no licence key; opens straight into the workspace; Windows 10/11 x64 only; unsigned installer; every PNR begins with `DEMO`; no real bookings, payments, tokens, proxies or in-app network operations.

## Asset provenance and licensing

Assets are copies from this repository; nothing is fetched at runtime.

| Site asset | Source in this repository | Notes |
| --- | --- | --- |
| `assets/images/bingo-logo-64.png` | `assets/images/bingo-logo-64.png` | App logo; used in the header, footer and favicon. |
| `assets/images/tickets-workspace.png` | `docs/screenshots/02-tickets.png` | Tickets workspace. 1920 × 991 at the time of copy; also the Open Graph / Twitter preview image. |
| `assets/images/fare-found.png` | `docs/screenshots/05-fare-ready.png` | Simulated fare checkpoint. 602 × 803. |
| `assets/images/demo-pnr.png` | `docs/screenshots/08-booked-card.png` | Completed simulation result card with a synthetic `DEMO` PNR. 602 × 803. |
| `assets/fonts/inter-400.woff2` | `assets/fonts/inter-400.woff2` | Inter, registered as a variable family for weights 100–900. |
| `assets/fonts/rajdhani-600.woff2`, `rajdhani-700.woff2` | `assets/fonts/rajdhani-600.woff2`, `assets/fonts/rajdhani-700.woff2` | Rajdhani display weights. |
| `assets/fonts/OFL-inter.txt`, `OFL-rajdhani.txt` | `assets/fonts/OFL-inter.txt`, `assets/fonts/OFL-rajdhani.txt` | SIL OFL 1.1 licence texts; keep these beside the copied fonts. |

The screenshots are real captures from the Bingo 7.0.2 desktop app produced by its isolated smoke run, not generated artwork. Do not redraw them or replace them with mock-ups. If the screenshots are refreshed upstream, copy them again and update the `width`/`height` attributes in `index.html`, plus `og:image:width`, `og:image:height` and the alt text if the content changed.

**Rights:** the site's HTML and CSS are new code under the repository's MIT licence for new source. The Bingo logo and original artwork/data are excluded from the MIT grant and retain the originator's rights; the fonts remain under SIL OFL 1.1. See `../assets/README.md` and `../THIRD_PARTY_NOTICES.md` for the full provenance notes. The project is unofficial and not affiliated with or endorsed by IRCTC or the original Bingo publisher.

## Local preview and checks

Serve the repository root over HTTP and open the `/site/` path, for example:

```powershell
# from the repository root
python -m http.server 8080
# then open http://localhost:8080/site/
```

To exercise the exact `/bingo-7.0.2/` prefix locally, serve a directory that contains `bingo-7.0.2/` as a subfolder (or use a local server with a base-path rewrite) and open that URL. All local references in `index.html` were checked to resolve relative to the site root, including CSS font URLs.

Before publishing a change, check:

- every `href`, `src` and CSS `url(...)` that is not an `https://` URL, `#fragment` or `mailto:` resolves to a file inside `site/`;
- every in-page `#fragment` has exactly one matching `id`;
- no `style="..."` attributes, inline `<script>` or external `<link rel="stylesheet">`, `<script src>` or font URLs were added;
- the page at 320 px, 390 px, 768 px, 1024 px and 1440 px has no horizontal overflow and the header/hero remain usable;
- the installer, source, release notes and checksum links still point at the repository's `releases/latest` endpoints and the current version;
- the Microsoft Edge/Chrome DevTools console shows no CSP violations and every image and font loads.
