# Asset provenance and usage

The rewrite uses the original Bingo 7.0.2 visual language with new,
hand-written application code. The files here are copies or derived copies of
material from the locally supplied Bingo 7.0.2 distribution. They were
examined through local extracted/unpacked copies of that distribution; the
supplied originals were not modified. The source archive and original
installation are not part of this repository.

The copied images and data are **not** relicensed under the rewrite's MIT
licence. They are believed to be proprietary material from the original
distribution and remain subject to the original rights. The fonts have their
own SIL Open Font License terms (below).

## Source of the copies

For provenance, the local extracted copies used for comparison were:

- the packed application tree at `bingo-setup-7.0.2/app-asar-packed/`, and
- the unpacked resource at `Bingo-7.0.2/resources/app.asar.unpacked/` for the
  RailOne icon, which is outside the application archive.

These are local working-copy locations, not runtime dependencies. The
rewrite imports the assets through the `@assets` alias configured in
`electron.vite.config.ts`.

## Fonts

All font files in `assets/fonts/` match the copies in the original extracted
`assets/fonts/` folder byte-for-byte.

| File | Size | Role in the rewrite |
| --- | ---: | --- |
| `inter-400.woff2` | 48,256 bytes | Inter body font. `src/renderer/src/styles/tokens.css` registers it as the variable `Inter` family for weights 100–900. |
| `inter-500.woff2` | 48,256 bytes | Supplied original copy; not referenced by the current CSS. |
| `inter-600.woff2` | 48,256 bytes | Supplied original copy; not referenced by the current CSS. |
| `rajdhani-600.woff2` | 15,732 bytes | Rajdhani display font at weight 600. |
| `rajdhani-700.woff2` | 15,688 bytes | Rajdhani display font at weight 700. |

The three Inter files in the supplied copy are byte-identical to one another;
the rewrite preserves them as received rather than synthesising separate
weights. The OFL files are also copied unmodified:

- `OFL-inter.txt` — Copyright 2020 The Inter Project Authors; SIL OFL 1.1.
- `OFL-rajdhani.txt` — Copyright (c) 2014 Indian Type Foundry; SIL OFL 1.1.

The fonts, including any modified or bundled copies, remain governed by the
OFL, not by the rewrite's MIT licence. Keep the copyright and licence texts
with redistributed copies.

## Images

| File | Dimensions | Provenance and comparison | Use |
| --- | --- | --- | --- |
| `images/bingo-logo.png` | 512 × 512 | Logo derivative; not byte-identical to the extracted original. | Large logo in `src/renderer/src/components/Brand.tsx`. |
| `images/bingo-logo-64.png` | 64 × 64 | Small logo derivative; not byte-identical to the extracted original. | Small logo in `Brand.tsx` and the booked card (`BookedCard.tsx`). |
| `images/bingo-logo-original.jpg` | 1254 × 1254 | Byte-for-byte copy of the extracted `assets/img/logo.png`. The bytes are PNG (signature `89 50 4E 47`) despite the `.jpg` filename. | Retained original reference; not imported by the current renderer source. |
| `images/guide-login.png` | 1281 × 718 | Byte-for-byte copy of the extracted `assets/img/guide-login.png`. | Retained original guide artwork; not imported by the current renderer source. |
| `images/irctc-apk-qr.svg` | SVG | Byte-for-byte copy of the extracted `assets/img/irctc-apk-qr.svg`. | Retained original guide artwork; not imported by the current renderer source. |
| `images/railone-icon.webp` | WebP | Byte-for-byte copy of `Bingo-7.0.2/resources/app.asar.unpacked/assets/railone/railone-icon.webp`. | Retained original icon; not imported by the current renderer source. |

The extracted original logo is `assets/img/logo.png`; it is the file preserved
here under the descriptive name `bingo-logo-original.jpg`. The two files the
rewrite actually displays are the re-encoded logo sizes above. Keeping the
other original images makes the asset provenance explicit; it does not make
them open-source or grant permission to reuse them.

## Data

| File | Size | Contents | Use |
| --- | ---: | --- | --- |
| `data/stations.json` | 2,923,805 bytes | 8,464 station records with fields such as `code`, `name`, `district`, and `state`. Byte-identical to the extracted `data/stations.json`. | Imported by `src/renderer/src/lib/catalogue.ts` for station search in the ticket form and as the station context for PNR AI. |
| `data/trains.json` | 102,910 bytes | 4,204 train entries in `"number - name"` string form. Byte-identical to the extracted `data/trains.json`. | Imported by `catalogue.ts` for train selection and as the train context for PNR AI. |

These are original distribution files, not generated fixtures or live railway
feeds. Their presence in an offline rewrite does not assert that the
catalogues are current, complete, or licensed for redistribution.

## Licence status

- **Fonts:** SIL OFL 1.1; the two OFL texts are in `assets/fonts/`.
- **Images and data:** no separate open licence for these copies was
  identified in the extracted material. Treat them as original Bingo
  distribution material, believed proprietary and subject to the originator's
  rights.
- **`assets/licenses/`:** this directory exists but contains no files. It is
  not a substitute for permission or for the font licence texts.

Nothing in this repository purchases, assigns, or waives rights in the
original material. Anyone redistributing a build that includes it should
establish the necessary permission independently. If that is not possible,
remove the original artwork and data from the redistribution; the rewrite's
MIT licence covers only its own new source.
