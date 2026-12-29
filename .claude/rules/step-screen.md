---
paths:
  - 'src/ui/screens/StepScreen.svelte'
  - 'src/ui/parts/step/**'
  - 'src/ui/parts/Walkthrough.svelte'
---

# The step screen

- The ticket (`StepTicket.svelte`, a `.stubTicket`: who above the perforation, where on the stub) answers who and where on the first screen of the smallest iPhone: the whole "Where"
  list is in it, and "I'm here" shares the player's row, whose height never changes.
- The step stands on its own: no outside links but the "Stuck?" row (`Walkthrough.svelte`), which stays small and folded.
- Warnings (`MissCallout.svelte`, `PonrGate.svelte`) are both a `WarningStub.svelte`: a coral stub on dark stock, printed
  solid (`loud`) only when the deadline is `DEADLINE_IS_CLOSE_AT` story missions away or fewer, or a timed missable can
  be played now.
- A story mission's later stills sit under real foil (`foilScratch.ts`), one per video; `<id>:stills` in an older save
  still means all of them are uncovered. A still that can't load leaves a guilloche plate, the same size, that still plays.
- Yellow is the Done bar's alone here: the play disc is dark.
- Titles in the data are in title case, never capitals (the ticket's type adds them). Titles over 36 characters step
  down a size, and no title breaks inside a word at 200% text.
- The step's map: the place on show is said once, by its chip or the picker (its number in the ink of its pin); the line
  under the map names it only when nothing above does. A place label prints only when it fits whole and clear of the
  scale bar at the phone's text size (`placeLabelFits`).
