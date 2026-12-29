---
paths:
  - 'src/ui/parts/lists/**'
  - 'src/ui/screens/{ChecklistsTab,SetScreen,TrophiesScreen}.svelte'
  - 'src/model/checklists.ts'
---

# Checklists, sets and trophies

- A set prints its own symbol on its stub until the first find (`setSymbols.ts`), then the count in lime. A new
  collectible set needs a symbol there, or letters if it is a card set (`test/model.js`).
- `HundredPercentStrip.svelte` is the only door to the trophies and gang ops; Sets done is a readout, no chevron.
- A row's last column is always its map button; a region's sits over it and frames what is left there
  (`showUnfoundOnMap.ts` hands the camera to `mapMemory.ts`, which the Map tab opens on).
- Trophies earned before the screen opened sort last; one earned on it stays put so the same check takes it back.
