<!-- The Leonida poster as a map you move with one thumb: drag to pan (it coasts when flung), pinch to zoom, double-tap
     to zoom in ×2 where you tapped. The camera is a compositor transform: the stage (the poster, one GPU layer) takes
     translate + scale, the pins' layer takes the same move relative to the zoom the pins were last laid out at, and
     each pin counter-scales so it keeps its printed size. A pan is two transform writes a frame (batched in one
     animation frame); a flight is Web Animations of transforms only, so it runs off the main thread. Pins are
     clustered, culled and laid out again only when the camera settles (model/mapLayers.ts). The poster's white margin
     is clipped off and its sea carries on around it. Pins near an edge (under
     the status bar, the tab bar or off screen) are drawn but not tappable. -->
<script lang="ts">
  import {flushSync, type Snippet} from 'svelte';
  import {EASE, animate} from '../../../kit/motion.ts';
  import {
    MAX_SCALE,
    POSTER_HEIGHT,
    POSTER_MARGIN_PX,
    POSTER_SEA_COLOR,
    POSTER_WIDTH,
    clampCamera,
    fitScale,
    zoomCameraAt,
    type Camera,
  } from '../../../model/map.ts';
  import {clusterMarks, flightPath, marksUnderTap, type MapCluster, type MapMark} from '../../../model/mapLayers.ts';
  import {posterGestures} from './posterGestures.ts';
  import PosterTiles from './PosterTiles.svelte';

  let {
    marks,
    pin,
    overlay,
    onbackgroundtap,
    onsettle,
    onready,
  }: {
    marks: MapMark[];
    /** draws one cluster (a lone pin or a count); `tappable` is false near the edges */
    pin: Snippet<[cluster: MapCluster, tappable: boolean]>;
    /** drawn under the pins, in poster pixels × `layoutScale` (the zoom the pins are laid out at) */
    overlay?: Snippet<[layoutScale: number]>;
    onbackgroundtap?: () => void;
    /** the camera came to rest (after a gesture, a flight or a resize) */
    onsettle?: (camera: Camera) => void;
    /** the viewport was measured: the camera can be placed */
    onready?: () => void;
  } = $props();

  const HALF_TAP_PX = 22;

  let viewport: HTMLElement;
  let stage: HTMLElement;
  let pinsLayer: HTMLElement;
  let safeFrame: HTMLElement;
  let camera: Camera = {x: 0, y: 0, scale: 0.1};
  let size = $state({width: 0, height: 0, safeTop: 0, safeBottom: 0});
  let settledScale = $state(0.1);
  let settledTranslate = $state({x: 0, y: 0});
  let posterLoaded = $state(false);
  /** the flight playing now: the stage's, the pins layer's and each pin's counter-scale */
  let running: Animation[] = [];
  let pendingStyleWrite = 0;
  /** the counter-scale the slots carry now */
  let slotTransform = '';

  const clusters = $derived(clusterMarks(marks, settledScale));
  const shown = $derived.by(() => {
    const {width, height, safeTop, safeBottom} = size;
    const {x, y} = settledTranslate;
    const marginX = width / 4,
      marginY = height / 4;
    const result: {cluster: MapCluster; tappable: boolean}[] = [];
    for (const cluster of clusters) {
      const screenX = cluster.at[0] * settledScale + x,
        screenY = cluster.at[1] * settledScale + y;
      if (screenX < -marginX || screenX > width + marginX || screenY < -marginY || screenY > height + marginY) continue;
      const tappable =
        screenX >= HALF_TAP_PX &&
        screenX <= width - HALF_TAP_PX &&
        screenY >= safeTop + HALF_TAP_PX &&
        screenY <= height - safeBottom - HALF_TAP_PX;
      result.push({cluster, tappable});
    }
    return result;
  });

  const stageTransform = (at: Camera) => `translate3d(${at.x}px, ${at.y}px, 0) scale(${at.scale})`;
  // the pins are laid out at settledScale: their layer moves and zooms relative to it, each pin undoes the zoom
  const pinsTransform = (at: Camera) => `translate3d(${at.x}px, ${at.y}px, 0) scale(${at.scale / settledScale})`;
  const pinUnscale = (at: Camera) => `scale(${settledScale / at.scale})`;
  function writeCamera() {
    cancelAnimationFrame(pendingStyleWrite);
    pendingStyleWrite = 0;
    stage.style.transform = stageTransform(camera);
    pinsLayer.style.transform = pinsTransform(camera);
    // on the slots themselves and only when the zoom changed: a property on their layer restyled every pin each frame
    const unscale = settledScale === camera.scale ? '' : pinUnscale(camera);
    if (unscale === slotTransform) return;
    slotTransform = unscale;
    for (const slot of pinsLayer.querySelectorAll<HTMLElement>('.slot')) slot.style.transform = unscale;
  }
  /** moves the camera; the styles are written once, in the next frame (a pinch moves it twice a frame) */
  function setCamera(next: Camera) {
    camera = next;
    pendingStyleWrite ||= requestAnimationFrame(writeCamera);
  }
  const clamped = (next: Camera) => clampCamera(next, size.width, size.height);
  function settle() {
    settledScale = camera.scale;
    settledTranslate = {x: camera.x, y: camera.y};
    // the pins re-lay out at this zoom (Svelte, before the next paint): their layer drops to scale 1 with them
    writeCamera();
    onsettle?.({...camera});
  }
  /** a running flight stops where it is (a finger caught the map) */
  function stopMotion() {
    if (!running.length) return;
    const matrix = new DOMMatrixReadOnly(getComputedStyle(stage).transform);
    for (const animation of running) animation.cancel();
    running = [];
    camera = {x: matrix.e, y: matrix.f, scale: matrix.a};
    writeCamera();
  }
  /** plays cameras as keyframes; resolves true when it lands, false when a finger or a newer move stopped it */
  function play(cameras: Camera[], options: KeyframeAnimationOptions): Promise<boolean> {
    stopMotion();
    // a pin the move just made solo (the focused one) must be in the DOM to get its counter-scale
    flushSync();
    const path = [camera, ...cameras.slice(1)];
    camera = cameras.at(-1)!;
    writeCamera();
    const stageFlight = animate(
      stage,
      path.map((each) => ({transform: stageTransform(each)})),
      options,
    );
    if (!stageFlight) {
      settle();
      return Promise.resolve(true);
    }
    const unscaleFrames = path.map((each) => ({transform: pinUnscale(each)}));
    const flight = [
      stageFlight,
      pinsLayer.animate(
        path.map((each) => ({transform: pinsTransform(each)})),
        options,
      ),
      ...[...pinsLayer.querySelectorAll('.slot')].map((slot) => slot.animate(unscaleFrames, options)),
    ];
    running = flight;
    return stageFlight.finished.then(
      () => {
        if (running !== flight) return false;
        running = [];
        // the landing shows first (an ink drop); the pins regroup for the new zoom a frame later
        requestAnimationFrame(settle);
        return true;
      },
      () => false,
    );
  }

  /** the camera that shows the whole printed map */
  export const fitCamera = () => clamped({x: 0, y: 0, scale: fitScale(size.width, size.height)});
  export const currentCamera = (): Camera => ({...camera});
  /** the viewport and the band of it clear of the status bar and the tab bar */
  export const viewportSize = () => ({...size});
  export function jumpTo(target: Camera) {
    stopMotion();
    setCamera(clamped(target));
    settle();
  }
  /** the signature move: zoom out a little, glide, zoom in (a jump under reduced motion) */
  export function flyTo(target: Camera) {
    const {cameras, durationMs} = flightPath(camera, clamped(target), size.width, size.height);
    return play(cameras, {duration: durationMs, easing: 'linear'});
  }
  /** a short, direct move (a double tap, a cluster opening, a fling) */
  export const glideTo = (target: Camera, duration = 380) =>
    play([camera, clamped(target)], {duration, easing: EASE.out});

  /** every pin a tap on this one may have meant (a finger covers its close neighbours too) */
  export const marksAt = (cluster: MapCluster) =>
    marksUnderTap(
      cluster,
      shown.map((each) => each.cluster),
      settledScale,
    );
  /** the keyboard's moves: a short glide, or a zoom about the middle */
  export const panBy = (deltaX: number, deltaY: number) =>
    glideTo({...camera, x: camera.x + deltaX, y: camera.y + deltaY}, 220);
  export const zoomBy = (factor: number) => glideTo(zoomAbout(camera, factor, size.width / 2, size.height / 2), 220);

  function zoomAbout(next: Camera, factor: number, screenX: number, screenY: number) {
    const minimum = fitScale(size.width, size.height);
    const bounded = Math.min(MAX_SCALE, Math.max(minimum, next.scale * factor)) / next.scale;
    return zoomCameraAt(next, bounded, screenX, screenY);
  }

  function measure() {
    const first = size.width === 0;
    size = {
      width: viewport.clientWidth,
      height: viewport.clientHeight,
      safeTop: safeFrame.offsetTop,
      safeBottom: viewport.clientHeight - safeFrame.offsetTop - safeFrame.offsetHeight,
    };
    if (!size.width || !size.height) return;
    if (first) {
      camera = fitCamera();
      settle();
      onready?.();
    } else jumpTo(camera);
  }

  const gestures = posterGestures({
    camera: () => camera,
    setCamera: (next) => setCamera(clamped(next)),
    zoomAbout,
    stopMotion,
    glideTo,
    settle,
    onbackgroundtap: () => onbackgroundtap?.(),
  });
  function watchSize(element: HTMLElement) {
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(pendingStyleWrite);
      for (const animation of running) animation.cancel();
    };
  }
</script>

<div
  class="posterMap"
  role="region"
  aria-label="Map of Leonida"
  bind:this={viewport}
  style:--sea={POSTER_SEA_COLOR}
  {@attach gestures}
  {@attach watchSize}
>
  <div class="safeFrame" aria-hidden="true" bind:this={safeFrame}></div>
  <div class="stage" bind:this={stage}>
    <div
      class="printed"
      style:left="{POSTER_MARGIN_PX}px"
      style:top="{POSTER_MARGIN_PX}px"
      style:width="{POSTER_WIDTH - 2 * POSTER_MARGIN_PX}px"
      style:height="{POSTER_HEIGHT - 2 * POSTER_MARGIN_PX}px"
    >
      <div class={['skeleton', posterLoaded && 'loaded']} aria-hidden="true"></div>
      <div class="poster" style:translate="{-POSTER_MARGIN_PX}px {-POSTER_MARGIN_PX}px">
        <PosterTiles label="The official Leonida map poster" onloaded={() => (posterLoaded = true)} />
      </div>
    </div>
  </div>
  <div class="pins" bind:this={pinsLayer}>
    {@render overlay?.(settledScale)}
    {#each shown as { cluster, tappable } (cluster.key)}
      <div
        class={['slot', cluster.marks[0].solo && 'raised', cluster.marks[0].state === 'current' && 'top']}
        {@attach (slot: HTMLElement) => void (slot.style.transform = slotTransform)}
        style:translate="{cluster.at[0] * settledScale}px {cluster.at[1] * settledScale}px"
      >
        {@render pin(cluster, tappable)}
      </div>
    {/each}
  </div>
</div>

<style>
  .posterMap {
    position: absolute;
    inset: 0;
    overflow: clip;
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    background: var(--sea);
  }
  /* the band clear of the status bar and the tab bar, measured for which pins can be tapped */
  .safeFrame {
    position: absolute;
    inset: var(--top-clear) 0 var(--bottom-clear);
    pointer-events: none;
    visibility: hidden;
  }
  /* the camera's two moving layers, both scaled about their top left corner */
  .stage,
  .pins {
    position: absolute;
    left: 0;
    top: 0;
    width: 0;
    height: 0;
    transform-origin: 0 0;
    will-change: transform;
    pointer-events: none;
  }
  .printed {
    position: absolute;
    overflow: clip;
  }
  /* the printed grid thins out into the sea around it instead of stopping at a line */
  .printed::after {
    content: '';
    position: absolute;
    inset: 0;
    --sea-fade: var(--sea), transparent 110px;
    background:
      linear-gradient(to right, var(--sea-fade)), linear-gradient(to left, var(--sea-fade)),
      linear-gradient(to bottom, var(--sea-fade)), linear-gradient(to top, var(--sea-fade));
  }
  .poster,
  .skeleton {
    position: absolute;
    inset: 0;
  }
  .skeleton {
    background: var(--color-surface);
    animation: breathe 1.4s var(--ease-out) infinite alternate;
  }
  .skeleton.loaded {
    animation: none;
  }
  /* a pin keeps its printed size: it undoes its layer's zoom (a flight animates this transform per pin) */
  .slot {
    position: absolute;
    left: 0;
    top: 0;
    width: 0;
    height: 0;
  }
  /* solo pins (Up next, the way's next stops, the focused pin) print over their neighbours, Up next over all */
  .raised {
    z-index: 1;
  }
  .top {
    z-index: 2;
  }
  @keyframes breathe {
    from {
      opacity: 0.55;
    }
    to {
      opacity: 1;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .skeleton {
      animation: none;
    }
  }
</style>
