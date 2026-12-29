# Notes for agents

@CLAUDE-KIT.md

The base's conventions are above (CLAUDE-KIT.md, shared by every app made from the base). This file is the app's own:
what it is, its rules and its exceptions. Product and look: PRODUCT.md, DESIGN.md. Commands and layout: README.md.

## This app: Leonida Route

The optimal, spoiler-safe GTA 6 route as an iPhone Home Screen app, for the owner, friends and family. It replaces the
Mac folder guide one level up (../index.html and its data scripts), which stays as it was.

- Guide data: `src/model/data/`. Step ids never change: progress saved on phones and backups map by them.
- State: `app/progress.svelte.ts`: two `persisted()` documents, progress and preferences, and the changes a tap makes.
  Finishing a chapter's last mission pushes the celebration (`ChapterDoneScreen.svelte`, the `ticketRain.ts` scene).
- Navigation: `app/navigation.svelte.ts`: the stack's root is a tab (`TabBar.svelte`: Route, Map, Checklists, Story);
  switching tabs resets the stack (cross-fade), the current tab pops to its root.
- Look: a scratch-off ticket book on night stock (DESIGN.md). Spoilers are foil a thumb rubs off (`Foil.svelte`,
  `foilScratch.ts`); guide text always renders through `Rich.svelte`.
- Feedback is said where it happened, never in a toast. A mark is taken back where it was made: Undo under the next
  ticket (`RouteTab.svelte` `stamped`), or the same check tapped again; `setStepDone` then also moves "I'm here" back
  (`storyMoves`). A restored backup is undone in Settings (`BackupGroup.svelte`). Test: `takeBack.js`.

Notes for one area live in `.claude/rules/` and load when you open its files; put a new note there, not here:
`guide-data.md` (data, model, walkthroughs), `map.md`, `motion.md`, `base-changes.md` (kit, test and CI files that differ
from the base).
