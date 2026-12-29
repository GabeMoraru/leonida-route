<!-- The Map tab's floating controls: "Filters on" while the filters hide steps, then Up next (the whole map, once there)
     and layers, which lift above an open drawer. -->
<script lang="ts">
  import {popIn, popOut} from '../../../kit/transitions.ts';
  import Icon from '../Icon.svelte';

  let {
    filtering,
    stepsShown,
    stepsTotal,
    showingUpNext,
    layersOpen,
    lift,
    onopenlayers,
    ontogglelayers,
    onlocate,
  }: {
    filtering: boolean;
    stepsShown: number;
    stepsTotal: number;
    showingUpNext: boolean;
    layersOpen: boolean;
    /** how far the buttons rise to clear the drawer, in px */
    lift: number;
    onopenlayers: () => void;
    ontogglelayers: () => void;
    onlocate: () => void;
  } = $props();
</script>

{#if filtering}
  <button class="floating filtersOn" id="mapFiltersOn" onclick={onopenlayers} in:popIn out:popOut>
    <Icon name="filter" />Filters on<span class="serial">{stepsShown} of {stepsTotal}</span>
  </button>
{/if}

<div class="fabs" style:--lift="{lift}px">
  <button
    class="floating fab"
    id="mapLocate"
    aria-label={showingUpNext ? 'Show the whole map' : 'Show Up next'}
    onclick={onlocate}
  >
    {#key showingUpNext}
      <span class="fabIcon" in:popIn out:popOut><Icon name={showingUpNext ? 'map' : 'locate'} /></span>
    {/key}
  </button>
  <button
    class={['floating', 'fab', layersOpen && 'open']}
    id="mapLayersButton"
    aria-label="Layers"
    aria-expanded={layersOpen}
    onclick={ontogglelayers}
  >
    <Icon name="layers" />
  </button>
</div>

<style>
  .filtersOn {
    position: absolute;
    top: calc(var(--top-clear) + var(--space-2));
    left: calc(var(--page-gutter) + var(--safe-left));
    z-index: 11;
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    min-height: var(--tap-min);
    padding: 0 var(--space-4) 0 var(--space-3);
    border-radius: var(--radius-pill);
    font: var(--font-callout);
    font-weight: 600;
  }
  /* the map's floating controls: solid raised stock, not glass (the tab bar is the one glass surface, and a blur over
     a panning map re-renders every frame) */
  .floating {
    border: 0;
    color: var(--color-text);
    background: var(--color-surface-raised);
    box-shadow: var(--shadow-floating);
    transition:
      background-color var(--duration-fast) var(--ease-out),
      color var(--duration-fast) var(--ease-out);
  }
  .floating:active {
    background: var(--color-surface-pressed);
  }
  .filtersOn :global(svg) {
    width: 18px;
    height: 18px;
    color: var(--color-accent);
  }
  .filtersOn .serial {
    color: var(--color-text-muted);
  }
  .fabs {
    position: absolute;
    right: calc(var(--page-gutter) + var(--safe-right));
    bottom: calc(var(--bottom-clear) + var(--space-3));
    z-index: 11;
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    transform: translateY(calc(-1 * var(--lift)));
    transition: transform var(--duration-base) var(--ease-out);
  }
  .fab {
    display: grid;
    grid-template: 1fr / 1fr;
    place-items: center;
    width: 48px;
    height: 48px;
    padding: 0;
    border-radius: 50%;
  }
  .fabIcon {
    grid-area: 1 / 1;
    display: grid;
  }
  .fab.open {
    color: var(--color-background);
    background: var(--color-text);
  }
</style>
