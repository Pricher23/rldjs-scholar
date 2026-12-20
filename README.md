# RLDJS Scholar

A search site for the **Romanian Language Database of Japanese Studies**: a bibliography of Japanese literature and Japanese studies published in Romanian.

- What the site does and how it is built: [SPEC.md](SPEC.md)
- How it should look, and what to avoid: [DESIGN.md](DESIGN.md)

## Status

Design specimen stage. The app currently shows one page with every part of the design (homepage, search results, work page, person page, citation dialog, colors and type) filled with real records, for review on phone and desktop. The database, admin area and data import come next.

## Running it locally

Needs Node.js 22 or later.

```sh
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check and build into dist/
```

## Where things are

| Path | What it holds |
|---|---|
| `src/index.css` | Design tokens: every color, font and size. Tailwind's default colors are switched off. |
| `src/config.ts` | The site's name. Renaming the site is a change here. |
| `src/lib/i18n.tsx` | All interface text, in English and Romanian. |
| `src/lib/citationStyles.ts` | The citation styles on offer. Adding one is described at the top of the file. |
| `src/lib/csl/` | Citation style files from the [CSL project](https://citationstyles.org/) (CC BY-SA 3.0). |
| `src/components/` | Shared interface pieces. |
| `src/specimen/` | The design specimen and its sample records. |
| `data/` | The source spreadsheet goes here. It is **not** in git: it holds private working notes, and this repository is public. Ask the project's owner for a copy. |
