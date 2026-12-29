---
paths:
  - 'src/kit/**'
  - 'test/**'
  - 'public/sw.js'
  - 'index.html'
  - '.github/**'
  - 'scripts/sync-base.js'
  - 'CLAUDE-KIT.md'
---

# Base files changed in this app

Caught up with the base at the commit in `.base-version` by a three-way merge. A plain `npm run sync-base` overwrites
these, so merge by hand. One line per change: add yours at the end.

- `Sheet.svelte` grabber and head are `flex: none` (a tall body squashed them).
- `crawl.js` `settle()` waits one rendered frame before trusting quiet.
- `Screen.svelte` `.largeTitle` is `text-wrap: balance` (a long title left one word alone).
- `Sheet.svelte` `holdFocusWhileOpen` (a modal sheet focuses its title, makes the page behind inert, returns focus to its opener).
- `kit.css` cross fade (`data-navigation='fade'`) keeps the old screen opaque and fades only the new one in, in `--duration-fast` (fading both dimmed the screen mid-way; a longer fade left the old screen reading through).
- `index.html` drops `maximum-scale` (pinch zoom on, WCAG 1.4.4; fields are 16px or more, so iOS never zooms into one by itself).
- `conventions.js` fails a raw font size (px, pt, rem) or radius outside `theme.css` (the Add to Home Screen guide's miniature iOS and `kit.css`'s field floor aside).
- `Sheet.svelte` grabber radius is `var(--radius-pill, 999px)` (a starter theme needs `--radius-pill` or the fallback holds).
- `navigation.svelte.ts` `push` returns its View Transition and `motion.ts` `EASE.screen` reads `--ease-screen` (a caller retimes a shared element's flight, `landTitleBeforeItsPage`).
- `mobile.js` fails a field under 16px (a component's own `font:` beat `kit.css`'s floor and iOS zoomed in).
- `Sheet.svelte` reads the panel's height once when a grabber pull starts (read on every move, right after the transform write, it forced a style recalc a frame).
- `cloud.svelte.ts` `startCloudSync` ignores the real Firebase config in the test build (`--mode test`), so only a test's stand-in signs in, and `test/build.js` (the production bundle) gives its pages the stand-in (with a real config, sign-in's iframe held the page's load event and `page.goto` timed out).
- `app.js` `waitForStillness` also waits for a lazy sheet to load (before its entrance starts nothing runs, and mobile.js measured a sheet still below the screen).
- `storage.ts`, `update.ts` and `cloud.svelte.ts` carry device saves, the offline cache and account documents over a slug rename (`app.config.ts` `formerSlug`, `test/formerSlug.js`).
- `public/sw.js` never calls `skipWaiting` (a new worker taking over mid-launch on a slow network left that launch hanging; it now takes over once the app is closed).
- `crawl.js` lists a scene's controls on the page that taps the first one, crawls without WebGL on a page a core, and takes `CRAWL_SCENES`; `mobile.js` measures every phone at once without WebGL; `ci.yml` runs 6 test jobs.
- `docs.js` checks `.claude/rules/` too.
- `deploy.yml` names the Pages artifact per run attempt (a re-run of a failed deploy found two and refused), and waits until GitHub lists it before publishing.
- `install.js` follows the guide's clip from the scene after the one playing (on a loaded runner that one's press was over before the test looked, and the next came after its timeout).
- Base tests adapted to this app: `test/stage.js` (the celebration's scene), `test/build.js` (offline Checklists, a
  chapter screen across a deploy), `test/motion.js` (edge swipe on a chapter). Re-adapt them after `npm run sync-base`.
- `screenPlace.ts` (new) with `navigation.svelte.ts` and `motion.ts` (`viewTransition` takes `onShown`): Back returns to the scroll position and focuses the control that opened the screen; a push focuses the new screen's title.
- `Screen.svelte`: a `<main>`, the page title, `rootTitle` (a tab's title on the row of its actions) and `scroll-padding` (`--foot-bar` for a screen with a bar of its own at the foot), so a focused control is never under a bar.
- `TopBar.svelte`: solid stock fading out at its foot instead of a blur (cheaper to scroll, no ghost text).
- `stage.js` waits for the next frame (up to 5 s) instead of a fixed 100 to 500 ms: a busy CI machine took longer than that over one software-rendered frame.
- `auto-merge.yml` runs CI again when `main` moved since CI tested the PR, and `ci.yml` checks out the PR merged into the new `main` on a re-run (two PRs that passed alone broke `main` together).
