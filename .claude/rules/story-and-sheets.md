---
paths:
  - 'src/ui/screens/StoryTab.svelte'
  - 'src/ui/parts/story/**'
  - 'src/ui/sheets/**'
  - 'src/ui/parts/sheets/**'
  - 'src/model/spoilers.ts'
---

# Story tab and sheets

- Every spoiler line has its own key (`lineSpoilerKey` in `spoilers.ts`). Older saves hold one key for a whole list
  (`endings`, `chapter:3`), which still uncovers all of it: never drop that reading. A new list of spoilers goes through
  `SpoilerLines.svelte`, which also offers "Cover again"; a list whose key is new needs no old reading.
- Lime says done, found or earned. A switch, a picked filter and a passed point of no return print pale or faint.
- Search draws 40 matches at a time (`ROWS_PER_PAGE`): drawing all of them stalled the first letter for half a second.
- Advice in an empty state must be able to work: name only the controls that narrow the list, and say "Every step is
  done" on a finished route. Test: `storyAndSheets.js`.
