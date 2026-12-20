# Third-party notices

Bingo Rewrite is an independent, unofficial project. It is not affiliated
with, sponsored by, or endorsed by Bingo or IRCTC. Those names are used only
to identify the application being studied and the subject matter.

This notice is a summary. It does not replace the full licence texts supplied
with third-party components, and it grants no rights in material owned by
others.

## Project source

The rewrite's new source code is released under the MIT License in
[LICENSE](LICENSE), copyright 2026 Bingo Rewrite contributors. That licence
does not apply to the original assets or data described below.

## Original Bingo assets and data

The Bingo logo artwork, original guide images, `stations.json`,
`trains.json`, and the other reference images copied from the locally supplied
Bingo 7.0.2 distribution are excluded from the project's MIT licence. They are
believed to be proprietary materials from the original distribution and
remain subject to whatever rights their originator holds. No separate
permission or ownership is claimed here. See
[assets/README.md](assets/README.md) for file-level provenance.

## Fonts

Inter and Rajdhani are distributed under the SIL Open Font License, Version
1.1. The licence texts are present as
[`assets/fonts/OFL-inter.txt`](assets/fonts/OFL-inter.txt) and
[`assets/fonts/OFL-rajdhani.txt`](assets/fonts/OFL-rajdhani.txt). The fonts
are not relicensed under MIT.

## npm packages and tooling

Third-party npm packages remain under their own licences. The project uses,
among others:

- **Runtime:** React, React DOM, React Router, Zustand, Zod, and lucide-react.
- **Build, packaging, and test:** Electron, electron-vite, electron-builder,
  Vite, Playwright, Vitest, and TypeScript.
- Supporting packages include `@vitejs/plugin-react`, the `@types/*` packages,
  and the transitive dependencies of all of the above.

The versions are recorded in `package-lock.json`; each package's own licence
metadata and licence files govern its use. Electron also embeds Chromium and
Node.js, and packaging tools may include their own runtimes and notices. Those
components are likewise governed by their respective licences, not by the
rewrite's MIT licence.
