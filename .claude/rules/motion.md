---
paths:
  - 'src/ui/**/*.{svelte,ts}'
---

# Motion helpers of this app

- Motion helpers of this app: `glideOnReflow.ts` (blocks pushed by a resize slide instead of jumping), `unfold.ts`,
  `openStepFromTitle` in `transitionNames.ts` (a title gets its morph name only when tapped, and only where
  `view-transition-class` clips the morph: StepScreen.svelte's `step-title` class; its rise or drop lands by half-way
  while it keeps sideways pace with the page, so it never prints over the new ticket), and
  `keepGoingIntoUpNextTicket` there too (the celebration's Keep going grows into the Route tab's Up next ticket).
- `tearTicketOff.ts` is the Up next ticket's tear (stub, body, flecks). Its animations fill forwards, so whatever reuses the ticket (Undo, the next step) must cancel them first: the mend effect in `UpNextTicket.svelte`.
- A row whose height can change (`StepRow.svelte`) lines everything up with its first line, and its list has `glideOnReflow`.
