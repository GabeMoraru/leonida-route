/* The Map tab over some of a set's items: the set's layer turned on, the camera framing them (found ones stay
   off the map). The map opens on the camera it remembers, so the framing is handed over there. */
import {showTab} from '../../../app/navigation.svelte.ts';
import {preferencesDocument} from '../../../app/progress.svelte.ts';
import {cameraFor} from '../../../model/map.ts';
import type {Collectible} from '../../../model/types.ts';
import {mapMemory} from '../map/mapMemory.ts';

export function showUnfoundOnMap(setId: string, unfound: Collectible[]) {
  const sets = preferencesDocument.value.mapCollectibleSets;
  if (!sets.includes(setId)) sets.push(setId);
  // the map fills the same box as the screen that opens it
  const {clientWidth, clientHeight} = document.querySelector('.screen')!;
  mapMemory.camera = cameraFor(
    unfound.map((item) => item.pos),
    clientWidth,
    clientHeight,
  );
  // no flight to Up next in its place, even if that has changed
  mapMemory.upNextStepId = null;
  showTab('map');
}
