# Novel Reader

An installable, offline-capable mobile ebook reader with chapter navigation, bookmarks, reading themes, embedded illustrations, and local reading progress.

Novel Reader is a mobile-first Progressive Web App built with React, TypeScript, and Vite. Its interface is bilingual (English by default, Russian available). Books are imported by the reader and remain on their device; the application has no backend and does not upload book files. The interface takes inspiration from RanobeLib-style mobile readers, but contains no content or assets from those platforms.

**Live site:** <https://azzyyzz.github.io/novel-reader/> — built and deployed to GitHub Pages automatically on every push to `main` (see `.github/workflows/deploy.yml`).

## Screenshots

The screenshots below show the application using an original demonstration book created only for documentation. No third-party book content or reference screenshots are included in this repository.

| Library | Reader | Chapter list |
| --- | --- | --- |
| <img src="docs/screenshots/library.png" width="240" alt="Novel Reader library with an imported demonstration book"> | <img src="docs/screenshots/reader.png" width="240" alt="Dark mobile chapter-reading screen"> | <img src="docs/screenshots/chapters.png" width="240" alt="Sortable chapter list with reading state"> |

## Features

- Import one or more local books in EPUB, FB2, or TXT format, up to 150 MB per file.
- Detect chapters through EPUB navigation documents, NCX files, FB2 sections, TXT headings, or document headings.
- Read in dark, light, or sepia themes with adjustable typography and alignment.
- Switch the interface between English and Russian at any time.
- Sort chapters, see visited and current chapters, and add chapter bookmarks.
- Move between chapters and follow supported internal EPUB links.
- Display embedded illustrations loaded locally on demand.
- Restore the saved chapter, scroll position, bookmarks, and reader settings.
- Install the application on a phone and reopen the application shell offline.
- Use a responsive layout on phones, tablets, and desktop browsers.

## Privacy and local storage

Novel Reader does not require an account and contains no analytics or advertising integration.

- EPUB files and covers are stored in IndexedDB.
- Settings, bookmarks, visited chapters, and reading positions are stored in localStorage.
- Book contents are processed locally in the browser.
- EPUB HTML is sanitized before rendering; scripts, forms, embedded frames, inline event handlers, and unsafe links are removed.
- External links inside a book open separately and are subject to the destination site's own privacy practices.

**Important:** Books and reading data belong to the browser profile and website origin. Clearing site data, using a different browser, or opening a different deployment URL can make the existing library unavailable. Keep the original EPUB files as backups. The current version does not provide cloud synchronization or progress export.

## Getting started

### Requirements

- Node.js 22 recommended.
- A modern browser with IndexedDB and service-worker support.

### Install and run locally

```bash
npm ci
npm run dev
```

Open the local address printed by Vite. Service-worker and installation behavior should be verified through a production build rather than the development server.

### Quality checks

```bash
npm run lint
npm run build
```

The production build is written to `dist/`. The build also verifies that the JavaScript and CSS referenced by `index.html` are included in the offline service-worker manifest.

To inspect the production build locally:

```bash
npm run preview
```

## Install on a phone

1. Build and host `dist/` on a public HTTPS site.
2. Open the public address directly in the phone browser while online.
3. In Chrome on Android, open the browser menu and choose **Add to Home screen** or **Install app**, depending on what Chrome offers.
4. Open the installed reader once while online so the application shell is cached.
5. Choose an EPUB file to import it into the local library.

After these steps, reopen the reader from the home screen. Offline availability depends on successful service-worker installation and cached application files; imported books remain local to that browser and deployment origin.

## Project structure

```text
src/
  components/       Library, reader, chapter list, settings, and cover UI
  lib/              EPUB parsing, sanitization, and browser persistence
  types/            Shared reader data types
public/icons/       Original application icons
scripts/            Production service-worker finalization and verification
docs/screenshots/   Original documentation screenshots
.github/workflows/  Automated lint and production-build checks
```

## Content and copyright

The interface takes inspiration from RanobeLib-style mobile readers. The repository intentionally contains no imported book libraries, commercial book text, third-party covers, or assets and screenshots from those platforms. Users are responsible for having the right to import and read their chosen files.

Do not commit copyrighted books, extracted chapters, private reading data, access tokens, or personal configuration. EPUB files and common local-secret formats are excluded through `.gitignore`.

## Contributing

Bug reports, accessibility improvements, EPUB compatibility fixes, and documentation improvements are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for the development workflow and content rules.

## License

Copyright (c) 2026 Novel Reader contributors. Released under the [MIT License](LICENSE). Third-party dependencies retain their own licenses.
