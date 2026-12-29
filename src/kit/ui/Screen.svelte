<!-- One full screen: it scrolls its own content under a TopBar (kit/ui/TopBar.svelte) and keeps clear of the status
     bar and the home indicator. With `largeTitle`, the title sits big at the top of the content and moves into the bar
     as it scrolls away, iOS style; on a root screen (no `onback`) it shares the actions' row. `onback` shows the back button and lets a swipe from the left edge (or Escape, on a
     keyboard, with no sheet open) go back.
     `immersive`: no bar and no padding (a full-bleed 3D or game screen); a scrim keeps the status bar readable.
     Both edges: nothing readable or tappable under the status bar's blur (--top-clear) or the home indicator
     (--bottom-clear); content scrolls under a frosted top bar and fades out at the foot. test/mobile.js checks. -->
<script lang="ts">
  import type {Snippet} from 'svelte';
  import {draggable} from '../gesture.ts';
  import {anySheetOpen} from '../sheets.svelte.ts';
  import appConfig from '../../../app.config.ts';
  import TopBar from './TopBar.svelte';

  let {
    id,
    title,
    largeTitle = false,
    onback,
    immersive = false,
    titleTransitionName,
    actions,
    children,
  }: {
    /** the screen's id: tests and View Transitions name it */
    id: string;
    title: string;
    largeTitle?: boolean;
    onback?: () => void;
    immersive?: boolean;
    /** a view-transition-name for the large title: the element that opened this screen, given the same name, morphs
        into it on push and back on pop (e.g. a list row's title) */
    titleTransitionName?: string;
    actions?: Snippet;
    children: Snippet;
  } = $props();

  // the bar's frost and title follow the scroll; written as a style property, no state change per frame
  let titleShown = $state(false);
  const LARGE_TITLE_SCROLL_PX = 44;
  function followScroll(scroller: HTMLElement) {
    let frame = 0;
    const update = () => {
      frame = 0;
      const top = scroller.scrollTop;
      scroller.parentElement!.style.setProperty('--scrolled', String(Math.min(1, Math.max(0, top / 24))));
      titleShown = !largeTitle || top > LARGE_TITLE_SCROLL_PX;
    };
    const onScroll = () => (frame ||= requestAnimationFrame(update));
    scroller.addEventListener('scroll', onScroll, {passive: true});
    update();
    return () => {
      scroller.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame);
    };
  }

  // a swipe that starts at the left edge and travels right goes back (Home Screen apps have no browser back gesture)
  const EDGE_PX = 24,
    SWIPE_PX = 70,
    FLING_PX_PER_MS = 0.5;
  const edgeSwipeBack = draggable({
    axis: 'x',
    startsAt: (event) => !!onback && event.clientX <= EDGE_PX,
    onEnd({deltaX, velocityX}) {
      if (deltaX > SWIPE_PX || (deltaX > 20 && velocityX > FLING_PX_PER_MS)) onback?.();
    },
  });
</script>

<svelte:head><title>{title === appConfig.name ? title : `${title} · ${appConfig.name}`}</title></svelte:head>
<svelte:window
  onkeydown={(event) => {
    if (event.key === 'Escape' && onback && !anySheetOpen() && !event.defaultPrevented) onback();
  }}
/>

<main
  class={['screen', immersive && 'immersive', largeTitle && !onback && 'rootTitle']}
  id="screen-{id}"
  data-screen={id}
  aria-label={title}
  {@attach edgeSwipeBack}
>
  {#if immersive}
    <div class="statusScrim" aria-hidden="true"></div>
    <div class="immersiveContent">{@render children()}</div>
  {:else}
    <TopBar {title} {titleShown} {onback} {actions} />
    <div class="scroller" {@attach followScroll}>
      {#if largeTitle}<h1 class="largeTitle" style:view-transition-name={titleTransitionName}>{title}</h1>{/if}
      {@render children()}
    </div>
    <div class="homeIndicatorFade" aria-hidden="true"></div>
  {/if}
</main>

<style>
  .screen {
    position: relative;
    height: var(--screen);
    overflow: clip;
    isolation: isolate;
  }
  .scroller {
    height: 100%;
    overflow-y: auto;
    overscroll-behavior-y: contain;
    padding: calc(var(--top-clear) + 52px) calc(var(--page-gutter) + var(--safe-right))
      calc(var(--bottom-clear) + var(--space-6)) calc(var(--page-gutter) + var(--safe-left));
    -webkit-overflow-scrolling: touch;
    /* a control reached by keyboard stops clear of both bars (--foot-bar: a screen's own pinned bar) */
    scroll-padding: calc(var(--top-clear) + 60px) 0 calc(var(--bottom-clear) + var(--foot-bar, 0px) + var(--space-6));
  }
  .largeTitle {
    margin: 0 0 var(--space-4);
    font: var(--font-large-title);
    letter-spacing: -0.01em;
    text-wrap: balance;
  }
  /* focused by code when its screen opens (kit/screenPlace.ts): a place to read from, not a control */
  .screen :global(h1:focus) {
    outline: none;
  }
  /* a root screen has no back button: its title sits on the actions' row instead of under an empty one */
  .rootTitle .scroller {
    padding-top: var(--top-clear);
  }
  .rootTitle .largeTitle {
    display: flex;
    align-items: center;
    min-height: 52px;
    margin-bottom: var(--space-3);
    padding-right: calc(2 * var(--tap-min) + var(--space-3));
  }
  /* the foot's scroll edge: content scrolling past the home indicator fades out instead of running under it */
  .homeIndicatorFade {
    position: absolute;
    inset: auto 0 0;
    height: calc(var(--bottom-clear) + var(--space-4));
    z-index: 10;
    pointer-events: none;
    background: linear-gradient(transparent, var(--color-background) 85%);
  }
  .immersiveContent {
    position: absolute;
    inset: 0;
  }
  /* under the status bar of an immersive screen: the background fades in so the clock and battery stay readable */
  .statusScrim {
    position: absolute;
    inset: 0 0 auto;
    height: calc(var(--top-clear) + 12px);
    z-index: 10;
    pointer-events: none;
    background: linear-gradient(color-mix(in srgb, var(--color-background) 75%, transparent), transparent);
  }
</style>
