/* The Map tab's place layers and their pins (a lazy chunk: src/app/lazyData.svelte.ts loads it on first use). Generated
   by scripts/places.py. A place is shaped like a collectible, so the map draws and marks both alike. */
import placesData from './data/places.json' with {type: 'json'};
import type {Collectible, PlaceLayer} from './types.ts';

export const PLACE_LAYERS = placesData.layers as PlaceLayer[];
export const PLACES = placesData.items as unknown as Collectible[];
export const PLACE_GROUPS: {id: PlaceLayer['group']; label: string}[] = [
  {id: 'services', label: 'Shops & services'},
  {id: 'loot', label: 'Robberies & loot'},
  {id: 'finds', label: 'Hidden finds'},
  {id: 'activities', label: 'Activities'},
];
