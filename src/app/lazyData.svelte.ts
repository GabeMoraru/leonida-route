/* The guide's heavy tables, loaded on first use as their own chunks (the service worker precaches them for offline). */
import type * as CollectiblesModule from '../model/collectibles.ts';
import type * as PlacesModule from '../model/places.ts';
import type * as StreetViewsModule from '../model/streetviews.ts';

export const lazyData = $state({
  collectibles: null as typeof CollectiblesModule | null,
  places: null as typeof PlacesModule | null,
  streetViews: null as typeof StreetViewsModule | null,
});

let collectiblesLoading: Promise<typeof CollectiblesModule> | null = null;
export function loadCollectibles() {
  collectiblesLoading ??= import('../model/collectibles.ts').then((module) => (lazyData.collectibles = module));
  return collectiblesLoading;
}
let placesLoading: Promise<typeof PlacesModule> | null = null;
export function loadPlaces() {
  placesLoading ??= import('../model/places.ts').then((module) => (lazyData.places = module));
  return placesLoading;
}
let streetViewsLoading: Promise<typeof StreetViewsModule> | null = null;
export function loadStreetViews() {
  streetViewsLoading ??= import('../model/streetviews.ts').then((module) => (lazyData.streetViews = module));
  return streetViewsLoading;
}
