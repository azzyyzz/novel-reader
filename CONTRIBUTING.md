# Contributing to Novel Reader

Thank you for improving Novel Reader. Compatibility fixes, accessibility work, tests, and clear bug reports are especially useful.

## Report a problem

Include the browser and device, steps to reproduce the problem, and the expected and actual behavior. For an EPUB compatibility issue, describe the book structure or attach a small legally shareable sample that demonstrates the problem.

Never attach commercial books, copyrighted chapters, private reading data, access tokens, or personal files.

## Make a change

1. Fork the repository and create a focused branch.
2. Install the locked dependencies with `npm ci`.
3. Keep changes limited to the problem being solved.
4. Run `npm run lint` and `npm run build`.
5. For reader changes, test EPUB import, chapter navigation, bookmarks, reading-position restoration, and image rendering where relevant.
6. For service-worker changes, verify both the first online visit and an offline reload.
7. Describe the change and its verification in the pull request.

## Design and privacy

Preserve the mobile-first reading experience, accessible named controls, keyboard operation, and reduced-motion support. Do not add analytics, advertising, remote book uploads, or account requirements without a clearly discussed design change.

Documentation screenshots must use original demonstration content or content that is explicitly licensed for redistribution. Do not use third-party application screenshots or copyrighted book covers.
