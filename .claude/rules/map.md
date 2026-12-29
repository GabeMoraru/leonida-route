---
paths:
  - 'src/ui/parts/map/**'
  - 'src/ui/parts/step/*Map.svelte'
  - 'src/ui/screens/MapTab.svelte'
  - 'src/model/map*.ts'
  - 'src/ui/poster-tiles/**'
  - 'scripts/poster-tiles.js'
---

# The map poster

- Map poster: `brand/leonida-map.jpg` is the master; `npm run poster-tiles` cuts it into the WebP tiles of `map.ts`
  `POSTER_TILES` (`src/ui/poster-tiles/`), drawn by `PosterTiles.svelte`. A step's mini-map (`RegionMap.svelte`)
  loads only the tiles its crop touches (a few MB decoded instead of the whole poster's 43); the Map tab lays out all.
- The poster's white margin is clipped (`POSTER_MARGIN_PX`) and `POSTER_SEA_COLOR`, sampled from its edge, carries on
  around it: a new master needs both checked.
- Pins: `clusterRadiusFor` keeps them 22 px apart, 44 px with many layers on. Per frame only the slots' own transform
  changes; a custom property on their layer restyled every pin and dropped a zoom to 18 fps with every layer on.
- Only the next three stops are numbered and joined, and print side by side when they share a spot (`stopOffsets`). A tap
  on one opens its card, which offers the pins it covers; any other overlap lists its pins (`marksUnderTap`).
- A step's map shows every place its Where names, with Where's numbers (`mapStopsOf` in `stepMap.ts`, `PlaceChips.svelte`):
  `stops` in positions.json says which places each Where line sends you to, `approx` which are rough, a text entry is a
  place whose exact spot isn't known. Changing a Where line means changing STOPS in `scripts/streetviews.py` too; the
  model test fails when a line is not accounted for.
- The key (`MapKey.svelte`) opens by itself once (`mapKeySeen`), after the first flight to Up next.
