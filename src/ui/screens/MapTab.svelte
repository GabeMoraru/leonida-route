<!-- The Map tab: the Leonida poster, full bleed, with the route's pins in chapter ink (the current mission alone in
     sun yellow), collectible layers as silver diamonds, clusters that open by zooming or as a list, and a ticket for
     the tapped pin above the tab bar. Opening the map flies to Up next (the first look, or when Up next has changed
     since the last) and inks the way ahead: a line through the next three stops, numbered, a ring on the point of no return,
     every route pin off the way faint. The very first visit also opens the key to the pins, once. "Show on map" anywhere in the app lands here with a focus: the camera flies there (zoom
     out, glide, zoom in) and the ink drops on the pin. Two quiet buttons: Up next (the whole map, once there), and
     layers. On a keyboard the arrows, + and - move the map and Escape closes the ticket. -->
<script lang="ts">
  import {mapMemory} from '../parts/map/mapMemory.ts';
  import {chapterInk} from '../parts/chapterInk.ts';
  import {untrack} from 'svelte';
  import {lazyData, loadCollectibles, loadPlaces} from '../../app/lazyData.svelte.ts';
  import {currentStoryStep, preferencesDocument, progressDocument} from '../../app/progress.svelte.ts';
  import {anySheetOpen} from '../../kit/sheets.svelte.ts';
  import Screen from '../../kit/ui/Screen.svelte';
  import {STEPS, chapterOfGroup, pointOf, stepById, stepsOfChapter, type Step} from '../../model/guide.ts';
  import {toPosterPixels, type Camera} from '../../model/map.ts';
  import {wayAheadOf} from '../../model/wayAhead.ts';
  import {
    cameraCentredOn,
    cameraForArea,
    cameraIntoCluster,
    clusterOpensByZooming,
    collectibleMarks,
    filtersActive,
    isPlaceLayerId,
    scaleForMapWidths,
    stepMarks,
    stopOffsets,
    type MapCluster,
    type MapMark,
  } from '../../model/mapLayers.ts';
  import type {Point} from '../../model/types.ts';
  import MapClusterList from '../parts/map/MapClusterList.svelte';
  import MapCollectibleCard from '../parts/map/MapCollectibleCard.svelte';
  import MapControls from '../parts/map/MapControls.svelte';
  import MapDrawer from '../parts/map/MapDrawer.svelte';
  import MapKey from '../parts/map/MapKey.svelte';
  import MapLayersPanel from '../parts/map/MapLayersPanel.svelte';
  import MapPin from '../parts/map/MapPin.svelte';
  import MapStepCard from '../parts/map/MapStepCard.svelte';
  import MapWayAhead from '../parts/map/MapWayAhead.svelte';
  import PosterMap from '../parts/map/PosterMap.svelte';

  let {focusStepId, focusCollectibleId}: {focusStepId?: string; focusCollectibleId?: string} = $props();

  /** about how tall a pin's card is: a flight lands its pin in the middle of the map left above it */
  const CARD_HEIGHT_ESTIMATE_PX = 210;
  const COLLECTIBLE_MAP_WIDTHS = 8;
  /** the line runs through this many of the way's pins, numbered (more is a scribble); they never fold into clusters,
      and the opening flight tries to fit them, zoomed in at least WAY_MIN_MAP_WIDTHS */
  const WAY_LINE_STOPS = 3;
  const WAY_MIN_MAP_WIDTHS = 2;
  /** overlapping pins list up to this many; more open by zooming in */
  const LISTED_UNDER_TAP = 12;
  const KEY_PAN_PX = 120;
  const KEY_ZOOM = 1.5;
  const STEPS_WITH_PINS = STEPS.filter((step) => pointOf(step)).length;

  let posterMap = $state<ReturnType<typeof PosterMap>>();
  let drawer = $state<'card' | 'list' | 'layers' | 'key' | null>(null);
  let selectedKey = $state<string | null>(null);
  let landedKey = $state<string | null>(null);
  let listMarks = $state<MapMark[]>([]);
  /** the pins under the tapped stop, offered on its card */
  let coveredMarks = $state<MapMark[]>([]);
  // a collectible stays on the map while its card is open, found or not
  let shownCollectibleId = $state<string | null>(untrack(() => focusCollectibleId) ?? null);
  let drawerHeight = $state(0);
  let ready = false;
  // read before the map's first settle overwrites it
  const cameraToRestore = mapMemory.camera;
  /** the way's line is on the map; `wayInked` draws it in (after the flight to Up next) */
  let wayShown = $state(false);
  let wayInked = $state(false);
  // the locate button turns into "the whole map" while the camera rests where it flew to Up next
  let upNextCamera = $state<Camera | null>(null);
  let settledCamera = $state<Camera | null>(null);

  const currentStep = $derived(currentStoryStep());
  const wayAhead = $derived(wayAheadOf(progressDocument.value));
  const wayStepIds = $derived(new Set(wayAhead.steps.map((step) => step.id)));
  const wayLineStops = $derived(wayAhead.steps.slice(0, WAY_LINE_STOPS));
  const selectedStepId = $derived(selectedKey?.startsWith('step:') ? selectedKey.slice(5) : null);
  const routeMarks = $derived(
    stepMarks(STEPS, progressDocument.value, preferencesDocument.value, [
      ...wayLineStops.map((step) => step.id),
      selectedStepId,
    ]),
  );
  const upNextMark = $derived(routeMarks.find((mark) => mark.state === 'current') ?? null);
  const showingUpNext = $derived(
    !!upNextCamera &&
      !!settledCamera &&
      Math.abs(upNextCamera.x - settledCamera.x) + Math.abs(upNextCamera.y - settledCamera.y) < 2 &&
      Math.abs(upNextCamera.scale / settledCamera.scale - 1) < 0.01,
  );
  const mapItems = $derived([...(lazyData.collectibles?.COLLECTIBLES ?? []), ...(lazyData.places?.PLACES ?? [])]);
  const itemMarks = $derived(
    collectibleMarks(
      mapItems,
      progressDocument.value.found,
      preferencesDocument.value.mapCollectibleSets,
      shownCollectibleId,
    ),
  );
  const marks = $derived([...routeMarks, ...itemMarks]);
  const selectedMark = $derived(marks.find((mark) => mark.key === selectedKey) ?? null);
  const selectedStep = $derived(selectedMark?.kind === 'step' ? stepById(selectedMark.id) : null);
  const selectedItem = $derived(
    selectedMark?.kind === 'collectible' ? (mapItems.find((item) => item.id === selectedMark.id) ?? null) : null,
  );
  const filtering = $derived(filtersActive(preferencesDocument.value));

  // collectible and place layers load their chunk the first time one is on
  $effect(() => {
    const setIds = preferencesDocument.value.mapCollectibleSets;
    if (setIds.some(isPlaceLayerId)) void loadPlaces();
    if (!setIds.every(isPlaceLayerId)) void loadCollectibles();
  });

  const inkOf = (mark: MapMark) => (mark.kind === 'collectible' ? 'var(--foil-mid)' : chapterInk(mark.chapter));
  const isOffTheWay = (mark: MapMark) =>
    mark.kind === 'step' && mark.state !== 'current' && mark.key !== selectedKey && !wayStepIds.has(mark.id);
  const faintOf = (cluster: MapCluster) =>
    preferencesDocument.value.mapFadeOffWayAhead && cluster.marks.every(isOffTheWay);
  const stopOf = (cluster: MapCluster) =>
    (cluster.marks.length === 1 && wayLineStops.findIndex((step) => 'step:' + step.id === cluster.key) + 1) ||
    undefined;
  const wayOffsets = $derived(
    stopOffsets(
      wayLineStops.map((step) => toPosterPixels(pointOf(step)!)),
      settledCamera?.scale ?? 1,
    ),
  );
  const stepMapWidths = (step: Step) => step.zoom ?? (step.position?.pos ? 5 : 2.6);

  function chapterCamera() {
    const {width, height, safeTop, safeBottom} = posterMap!.viewportSize();
    const points = stepsOfChapter(chapterOfGroup(currentStep.g))
      .map(pointOf)
      .filter((point): point is Point => !!point);
    return cameraForArea(points, width, height, height - safeTop - safeBottom);
  }
  /** the signature move: fly to a pin, leave it in the middle of the map above its card, drop ink on landing */
  async function flyToMark(mark: MapMark, mapWidths: number) {
    const {width, height, safeTop, safeBottom} = posterMap!.viewportSize();
    const screenY = (safeTop + height - safeBottom - CARD_HEIGHT_ESTIMATE_PX) / 2;
    landedKey = null;
    const landed = await posterMap!.flyTo(
      cameraCentredOn(mark.at, scaleForMapWidths(mapWidths, width), width, screenY),
    );
    if (landed) landedKey = mark.key;
    return landed;
  }
  /** the opening move: fly to Up next (centred, zoomed to show the next stops if they are near), then ink the way */
  async function flyToWayAhead() {
    const points = wayLineStops.map((step) => pointOf(step)!);
    if (!points.length) return void posterMap!.flyTo(chapterCamera());
    const {width, height, safeTop, safeBottom} = posterMap!.viewportSize();
    const framing = cameraForArea(points, width, height, height - safeTop - safeBottom);
    const scale = Math.max(framing.scale, scaleForMapWidths(WAY_MIN_MAP_WIDTHS, width));
    const target = cameraCentredOn(toPosterPixels(points[0]), scale, width, (safeTop + height - safeBottom) / 2);
    wayShown = false;
    const landed = await posterMap!.flyTo(target);
    if (landed) {
      upNextCamera = posterMap!.currentCamera();
      if (upNextMark) landedKey = upNextMark.key;
    }
    wayInked = landed;
    wayShown = true;
    if (landed && !drawer && !preferencesDocument.value.mapKeySeen) {
      drawer = 'key';
      preferencesDocument.value.mapKeySeen = true;
    }
  }
  /** a tapped pin the card would cover slides up into view */
  function keepClearOfCard(mark: MapMark) {
    const camera = posterMap!.currentCamera();
    const {height, safeTop, safeBottom} = posterMap!.viewportSize();
    const visibleBottom = height - safeBottom - CARD_HEIGHT_ESTIMATE_PX - 24;
    const screenY = mark.at[1] * camera.scale + camera.y;
    if (screenY > safeTop + 40 && screenY < visibleBottom) return;
    void posterMap!.glideTo({...camera, y: camera.y + (safeTop + visibleBottom) / 2 - screenY}, 460);
  }

  function select(mark: MapMark) {
    selectedKey = mark.key;
    coveredMarks = [];
    drawer = 'card';
    if (mark.kind === 'collectible') shownCollectibleId = mark.id;
  }
  function selectInView(mark: MapMark) {
    select(mark);
    keepClearOfCard(mark);
  }
  function closeDrawer() {
    drawer = null;
    selectedKey = null;
    shownCollectibleId = null;
  }
  function pick(cluster: MapCluster) {
    const marks = posterMap!.marksAt(cluster);
    // a numbered stop is in plain sight, so a tap opens its card, which offers the pins it covers
    if (stopOf(cluster)) {
      selectInView(cluster.marks[0]);
      coveredMarks = marks.filter((mark) => !wayLineStops.some((step) => step.id === mark.id));
      return;
    }
    if (marks.length === 1) return selectInView(marks[0]);
    openGathered(marks, marks.length > cluster.marks.length && marks.length <= LISTED_UNDER_TAP);
  }
  /** pins gathered on one spot: listed, or opened by zooming in when that would part them */
  function openGathered(marks: MapMark[], listed: boolean) {
    const at = [0, 1].map((axis) => marks.reduce((sum, mark) => sum + mark.at[axis], 0) / marks.length) as Point;
    const gathered: MapCluster = {key: 'gathered', marks, at};
    const camera = posterMap!.currentCamera();
    if (!listed && clusterOpensByZooming(gathered, camera.scale)) {
      if (drawer !== 'layers') closeDrawer();
      const {width, height} = posterMap!.viewportSize();
      void posterMap!.glideTo(cameraIntoCluster(gathered, camera, width, height), 460);
      return;
    }
    selectedKey = null;
    listMarks = marks;
    drawer = 'list';
  }

  function focusStep(stepId: string) {
    // selected first: the filters may hide its pin, and a selected step always shows
    selectedKey = 'step:' + stepId;
    const mark = routeMarks.find((each) => each.id === stepId);
    if (!mark) throw new Error('focusStep: no place on the map for ' + stepId);
    select(mark);
    void flyToMark(mark, stepMapWidths(stepById(stepId)));
  }
  async function focusCollectible(collectibleId: string) {
    const data = await loadCollectibles();
    const item = data.COLLECTIBLES.find((each) => each.id === collectibleId);
    if (!item) throw new Error('focusCollectible: unknown collectible ' + collectibleId);
    const sets = preferencesDocument.value.mapCollectibleSets;
    if (!sets.includes(item.set)) sets.push(item.set);
    const [mark] = collectibleMarks([item], progressDocument.value.found, [], item.id);
    select(mark);
    void flyToMark(mark, COLLECTIBLE_MAP_WIDTHS);
  }
  /** the locate button: to Up next with its card; once there, out to the whole map (a one-finger zoom out) */
  async function locateUpNext() {
    if (showingUpNext) {
      closeDrawer();
      return void posterMap!.flyTo(posterMap!.fitCamera());
    }
    if (!upNextMark) return void posterMap!.flyTo(chapterCamera());
    select(upNextMark);
    if (await flyToMark(upNextMark, stepMapWidths(stepById(upNextMark.id)))) upNextCamera = posterMap!.currentCamera();
  }

  function placeCamera() {
    ready = true;
    const upNextStepId = wayAhead.steps[0]?.id ?? null;
    const upNextChanged = mapMemory.upNextStepId !== null && mapMemory.upNextStepId !== upNextStepId;
    mapMemory.upNextStepId = upNextStepId;
    if (focusStepId || focusCollectibleId) wayShown = true;
    if (focusStepId) return focusStep(focusStepId);
    if (focusCollectibleId) return void focusCollectible(focusCollectibleId);
    if (cameraToRestore) {
      posterMap!.jumpTo(cameraToRestore);
      if (!upNextChanged) return void (wayShown = true);
    }
    // the first look (from the whole printed map), or a new Up next since the last: fly there and ink the way
    void flyToWayAhead();
  }
  function onkeydown(event: KeyboardEvent) {
    if (event.defaultPrevented || anySheetOpen() || event.metaKey || event.ctrlKey || event.altKey) return;
    const inDrawer = event.target instanceof Element && !!event.target.closest('.drawerSlot');
    if (event.key === 'Escape' && drawer) {
      event.preventDefault();
      const openedBy = drawer === 'card' ? `[data-mark="${selectedKey}"]` : '#mapLayersButton';
      closeDrawer();
      if (inDrawer) document.querySelector<HTMLElement>(openedBy)?.focus();
      return;
    }
    // inside the ticket the arrows scroll it or move its radio group
    if (inDrawer) return;
    const pan = {ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1]}[event.key];
    const zoom = {'+': KEY_ZOOM, '=': KEY_ZOOM, '-': 1 / KEY_ZOOM}[event.key];
    if (pan) void posterMap!.panBy(pan[0] * KEY_PAN_PX, pan[1] * KEY_PAN_PX);
    else if (zoom) void posterMap!.zoomBy(zoom);
    else return;
    event.preventDefault();
  }
  // a new focus while the map is already showing
  $effect(() => {
    const stepId = focusStepId,
      collectibleId = focusCollectibleId;
    untrack(() => {
      if (!ready) return;
      if (stepId) focusStep(stepId);
      else if (collectibleId) void focusCollectible(collectibleId);
    });
  });
</script>

<svelte:window {onkeydown} />

<Screen id="map" title="Map" immersive>
  <h1 class="srOnly">Map</h1>
  <PosterMap
    bind:this={posterMap}
    {marks}
    onready={placeCamera}
    onsettle={(camera) => (mapMemory.camera = settledCamera = camera)}
    onbackgroundtap={closeDrawer}
  >
    {#snippet overlay(layoutScale)}
      {#if wayShown}
        <MapWayAhead
          points={wayLineStops.map((step) => toPosterPixels(pointOf(step)!))}
          {layoutScale}
          ink={chapterInk(wayAhead.steps[0]?.chapter)}
          pointOfNoReturn={wayAhead.pointOfNoReturn && toPosterPixels(pointOf(wayAhead.pointOfNoReturn)!)}
          drawn={wayInked}
        />
      {/if}
    {/snippet}
    {#snippet pin(cluster, tappable)}
      {@const stop = stopOf(cluster)}
      <MapPin
        {cluster}
        {tappable}
        selected={cluster.key === selectedKey}
        landed={cluster.key === landedKey}
        faint={faintOf(cluster)}
        {stop}
        offset={stop && wayOffsets[stop - 1]}
        ink={inkOf(cluster.marks[0])}
        onpick={pick}
      />
    {/snippet}
  </PosterMap>

  <MapControls
    {filtering}
    stepsShown={routeMarks.length}
    stepsTotal={STEPS_WITH_PINS}
    {showingUpNext}
    layersOpen={drawer === 'layers'}
    lift={drawerHeight ? drawerHeight + 8 : 0}
    onopenlayers={() => (drawer = 'layers')}
    ontogglelayers={() => (drawer === 'layers' ? closeDrawer() : ((drawer = 'layers'), (selectedKey = null)))}
    onlocate={locateUpNext}
  />

  <div class="drawerSlot" bind:offsetHeight={drawerHeight}>
    {#if drawer === 'card' && selectedStep && selectedMark}
      <MapStepCard
        step={selectedStep}
        ink={inkOf(selectedMark)}
        coveredCount={coveredMarks.length}
        onshowcovered={() => openGathered(coveredMarks, coveredMarks.length <= LISTED_UNDER_TAP)}
        onclose={closeDrawer}
      />
    {:else if drawer === 'card' && selectedItem}
      <MapCollectibleCard item={selectedItem} onclose={closeDrawer} />
    {:else if drawer === 'list'}
      <MapClusterList marks={listMarks} {inkOf} onpick={selectInView} onclose={closeDrawer} />
    {:else if drawer === 'key'}
      <MapDrawer id="mapKey" heading="What the pins mean" onclose={closeDrawer}><MapKey /></MapDrawer>
    {:else if drawer === 'layers'}
      <MapLayersPanel stepsShown={routeMarks.length} stepsTotal={STEPS_WITH_PINS} onclose={closeDrawer} />
    {/if}
  </div>
</Screen>

<style>
  .drawerSlot {
    position: absolute;
    left: calc(var(--page-gutter) + var(--safe-left));
    right: calc(var(--page-gutter) + var(--safe-right));
    bottom: calc(var(--bottom-clear) + var(--space-3));
    z-index: 12;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    pointer-events: none;
  }
  .drawerSlot > :global(*) {
    grid-area: 1 / 1;
    align-self: end;
  }
</style>
