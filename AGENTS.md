# AGENTS.md

Guidance for AI agents working in this repository.

## Project overview

**Novel Reader** (`novel-reader`) is an installable, offline-capable mobile ebook reader — a Progressive Web App built with React 19, TypeScript, Vite 7, and Tailwind CSS 3. The UI is bilingual: **English is the default**, Russian is optional; user-facing strings go through the dictionaries in `src/lib/i18n.ts`. There is no backend: EPUB, FB2, and TXT files are parsed in the browser and stored locally.

## Commands

```bash
npm ci          # install (lockfile is authoritative)
npm run dev     # Vite dev server on port 3000
npm run lint    # ESLint (flat config, typescript-eslint + react-hooks + react-refresh)
npm run build   # tsc -b && vite build && node scripts/finalize-pwa.mjs
npm run preview # serve the production build
```

- There are **no tests**; `npm run lint` and `npm run build` are the quality gates (also what `.github/workflows/ci.yml` runs).
- The build's `finalize-pwa.mjs` step verifies the service-worker offline manifest covers the assets referenced by `index.html` — never skip it.
- Node.js 22 recommended.

## Architecture

```
src/
  App.tsx                 Single-root state machine: Library view ⇄ Reader view. Handles
                          EPUB import (max 150 MB, .epub only), book open/delete, settings,
                          and the beforeinstallprompt PWA install flow.
  components/
    Library.tsx           Book list, import UI, install button, errors; gear icon opens
                          AppSettingsSheet (theme + language). Volumes of one series
                          collapse into an expandable series card when
                          settings.groupSeriesEnabled is on (series.ts detection).
                          User-defined folders (BookRecord.folder) filter the list via
                          chips; the folder dialog on each book assigns/creates folders.
                          The folder filter persists (storage.ts folder-filter key) and
                          the list sorts via settings.librarySort (recent/title/added).
    AppSettingsSheet.tsx  Library settings sheet: app-wide theme (dark/light/sepia),
                          series-grouping switch, language.
    Reader.tsx            (~600 lines) Chapter reading screen: scroll-position restore with
                          per-chapter saved positions (returning to a chapter resumes it),
                          theme application, internal EPUB link handling, bookmarks,
                          full-screen image viewer, reading HUD (chapter x/y, %, time
                          left), Wake Lock (screen stays on while reading). The chapter
                          list, search panel and image viewer push a history entry so the
                          system back gesture closes them.
    ChapterList.tsx       Sortable chapter list with visited/current state.
    SearchPanel.tsx       Full-text search across all chapters (search.ts engine, debounced,
                          match counts + snippets); selecting a result jumps to the chapter
                          and highlights/scrolls to the first hit.
    SettingsSheet.tsx     Theme (dark/light/sepia), font, size, line-height, alignment,
                          interface toggles (HUD strip, tap zones — both default on).
    BookCover.tsx         Cover rendering from Blob.
  lib/
    epub.ts               EPUB parsing with JSZip + DOMParser: OPF manifest/spine, chapter
                          detection via EPUB 3 nav doc → NCX → heading fallback; multi-chapter
                          spine files are split at navigation fragment anchors (chapter href =
                          file#fragment, in-file #fragment links become reader navigation);
                          HTML sanitization (strips scripts/forms/iframes/handlers/unsafe
                          links); resource loading (images) on demand. Series metadata
                          from calibre:series / belongs-to-collection (EPUB3) with title
                          heuristic fallback. Exports shared helpers
                          (parseDocument, elements, cleanTitle) used by the other parsers.
    fb2.ts                FB2 (FictionBook XML) parsing: title-info metadata (incl. series
                          from <sequence name/number>), sections → chapters, inline/block
                          element conversion to safe HTML, cover and images from <binary>
                          elements, Windows-1251/declared encodings.
    txt.ts                TXT parsing: UTF-8 → Windows-1251 decoding fallback, heading
                          detection (Глава/Chapter/Часть/Part), size-based section chunking
                          for heading-less files.
    series.ts             Series detection shared by all parsers: volume markers in titles
                          (Том/Volume/Vol/Книга/Часть N) → seriesTitle + volumeIndex +
                          volumeLabel, and normalizeSeriesKey() for library grouping.
    parse.ts              Format dispatcher: isSupportedFile(), parseBook() routes by
                          extension (.epub/.fb2/.txt), SUPPORTED_FORMATS accept list.
    search.ts             Full-text search engine: chapter text extraction cached per book
                          (WeakMap), case-insensitive match counting, result snippets with
                          hit offsets. MIN_QUERY_LENGTH = 2, max 60 chapter results.
    storage.ts            IndexedDB (`mobile-novel-reader` DB, `books` store) for BookRecord
                          incl. the file Blob + cover; localStorage keys
                          `mobile-novel-reader:settings` and `:progress` for settings and
                          per-book ReaderProgress.
    i18n.ts               RU/EN dictionaries, module-level t(), language persistence
                          (`mobile-novel-reader:language`), useLanguage()/useT() hooks.
    appTheme.ts           applyAppTheme(): applies ReaderSettings.theme to data-app-theme
                          and the theme-color meta tag.
    utils.ts              cn() (clsx + tailwind-merge).
  types/reader.ts         Shared types + DEFAULT_SETTINGS / DEFAULT_PROGRESS.
scripts/finalize-pwa.mjs  Post-build service-worker finalization/verification.
public/icons/             App icons (original assets only).
```

Path alias: `@` → `src/` (see `vite.config.ts`, `tsconfig.app.json`).

## PWA specifics

- `vite-plugin-pwa` with `registerType: 'autoUpdate'`, `base: './'` (relative — deployable under any subpath).
- Workbox: precaches `**/*.{js,css,png,woff2}`; navigations use NetworkFirst (3 s timeout). `navigateFallback: null` is deliberate — do not "fix" it without understanding the offline-shell trade-off.
- Verify install/offline behavior against a **production build** (`npm run preview`), never the dev server.

## Conventions and rules

- **UI strings are bilingual (English default, Russian optional)** via `src/lib/i18n.ts` — never hardcode user-facing text in components; add a key to both dictionaries and use `t('key')` / `useT()`. Non-React modules (`epub.ts`, `fb2.ts`, `txt.ts`, `storage.ts`) call the module-level `t()`. Russian plural forms go through `formatSections()`. Comments and identifiers stay in English.
- **Book formats:** EPUB, FB2, and TXT are supported via `parseBook()` in `src/lib/parse.ts`. Every parser produces the shared `ParsedBook` model (including its `format` label) and must emit only safe HTML — EPUB content passes the sanitizer in `epub.ts`; FB2/TXT HTML is built from known tags with escaped text. Never inject raw book HTML.
- **One unified theme (dark/light/sepia)** stored in `ReaderSettings.theme`; `applyAppTheme()` in `src/lib/appTheme.ts` applies it to `<html data-app-theme>` and the `theme-color` meta, so the library, reader, and dialogs always share it. Light/sepia colors are `[data-app-theme='light'|'sepia']` overrides in `App.css` + variable blocks in `index.css`. The reader keeps `.reader-app.theme-*` blocks scoped to reading content.
- React 19 + function components + hooks only; TypeScript strict; no `any` leaks — type via `src/types/reader.ts`.
- Styling: Tailwind utilities; shadcn-style Radix UI primitives are available as dependencies (see `components.json`), though current components are hand-rolled.
- Reader settings are clamped on load (`fontSize` 15–30, `lineHeight` 1.25–2.1; default font size 16) — keep validation in `getSettings`, not in components. New boolean settings (e.g. `groupSeriesEnabled`) get a typeof-guard there too.
- `BookRecord` carries optional `seriesTitle` / `volumeIndex` / `volumeLabel` copied from `ParsedBook` at import; the Library re-runs `detectSeriesFromTitle` as a fallback for books imported before these fields existed. `BookRecord.folder` is a free-form folder name — the folder list is derived from the books (no separate storage), so a folder stops existing once no book references it. The active folder filter is persisted under `mobile-novel-reader:folder-filter` (getFolderFilter/saveFolderFilter in storage.ts).
- State model: books live in IndexedDB; progress/settings/language/theme in localStorage. Storage failures surface as localized error strings via the `error` state in `App.tsx`.

## Content policy (strict)

- Never commit EPUB files, extracted book text, third-party covers, screenshots of commercial content, reading data, tokens, or personal config. `.gitignore` already excludes EPUBs and local-secret formats.
- Documentation/screenshots use only original demonstration content.

## Contributing

See `CONTRIBUTING.md` for the workflow. Dependabot is configured in `.github/dependabot.yml`.
