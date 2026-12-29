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
