<!-- Where a step happens, two levels deep: the street-level crop (default, when the step has one) or the region on
     the poster; the location in words, the exact-spot link, the big map. Above it, one chip per place the step sends
     you to: each opens that place's own street view. -->
<script lang="ts">
  import {loadStreetViews, lazyData} from '../../../app/lazyData.svelte.ts';
  import {showStepOnMap} from '../../../app/navigation.svelte.ts';
  import {rise} from '../../../kit/transitions.ts';
  import {pointOf, shortTitle, type Step} from '../../../model/guide.ts';
  import {districtNameOf, hasRegionMap, mapStopsOf, markNumberOf} from '../../../model/stepMap.ts';
  import Icon from '../Icon.svelte';
  import {glideOnReflow} from '../glideOnReflow.ts';
  import PlaceChips from './PlaceChips.svelte';
  import RegionMap from './RegionMap.svelte';
  import StreetView from './StreetView.svelte';
  import {radioGroupKeys} from '../radioGroupKeys.ts';

  let {step}: {step: Step} = $props();

  $effect(() => void loadStreetViews());
  const loading = $derived(!lazyData.streetViews);
  const views = $derived(lazyData.streetViews?.STREET_VIEWS[step.id] ?? []);
  let chosenLevel = $state<'street' | 'region'>('street');
  let viewIndex = $state(0);
  const level = $derived(views.length && chosenLevel === 'street' ? 'street' : 'region');
  const view = $derived(views[viewIndex] ?? views[0]);
  const position = $derived(step.position);
  const spots = $derived(position?.spots ?? []);
  const pinLabel = $derived(position?.label ?? shortTitle(step));
  const spotLabel = (spotNumber: number) => spots[spotNumber - 1]?.[2] ?? 'Spot ' + spotNumber;
  const shown = $derived(loading || views.length > 0 || hasRegionMap(step));

  const cleanTitle = $derived(
    step.t
      .replace(/[⏳:→·]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim(),
  );
  // the step's link opens its first place (or all of them, linkAll): any other place is searched by its own name
  const shownSpot = $derived(level === 'street' && view && view !== views[0] && view.focus !== 'pin' ? view.focus : 0);
  const exactLink = $derived(
    position?.link && (position.linkAll || !shownSpot)
      ? {url: position.link, label: position.linkAll ? 'All spots' : 'Exact spot'}
      : {
          url:
            'https://www.google.com/search?q=' +
            encodeURIComponent(`GTA 6 ${shownSpot ? spotLabel(shownSpot) : cleanTitle} location map`),
          label: position?.pos ? 'Search guides' : 'Find the spot',
        },
  );
  const stops = $derived(mapStopsOf(step));
  const markNumber = (place: number) => markNumberOf(stops, place);
  const precisionOf = (focus: 'pin' | number) =>
    position?.approx?.includes(focus === 'pin' ? 0 : focus)
      ? 'approximate spot'
      : focus === 'pin'
        ? 'exact start'
        : null;
  // the location line says what the map shows: it changes with the level and the street view
  const locationKey = $derived(level === 'street' && view ? view.img : 'region');

  // a chip or the picker already names the place on show; numbered chips that share one name don't
  const namedAbove = $derived(
    stops.length > 1 && views.length > 1 && new Set(spots.map((spot) => spot[2])).size === spots.length,
  );

  // named above, with no street nearby and no word on its precision: nothing left to say
  const locationSaid = $derived(level !== 'street' || !view || !namedAbove || !!view.road || !!precisionOf(view.focus));

  function showView(index: number) {
    viewIndex = index;
    chosenLevel = 'street';
  }
</script>

{#if shown}
  <section class="stepMap" {@attach glideOnReflow}>
    <div class="head">
      <h2 class="sectionLabel">Map</h2>
      {#if views.length}
        <div
          class="segmented levels"
          role="radiogroup"
          {@attach radioGroupKeys}
          aria-label="Map detail"
          in:rise={{y: 6}}
        >
          {#each [['street', 'Street'], ['region', 'Region']] as const as [key, label] (key)}
            <button role="radio" aria-checked={level === key} onclick={() => (chosenLevel = key)}>{label}</button>
          {/each}
        </div>
      {/if}
    </div>

    <PlaceChips {step} {views} shownView={level === 'street' ? viewIndex : null} onshow={showView} />

    <div class={['box', loading && 'skeleton']}>
      {#if !loading}
        {#key level === 'street' ? view.img : 'region'}
          <div class="layer" transition:rise={{y: 0, duration: 260}}>
            {#if level === 'street'}
              <StreetView {view} title={pinLabel} {pinLabel} {spotLabel} {markNumber} />
            {:else}
              <RegionMap {step} />
            {/if}
          </div>
        {/key}
      {/if}
    </div>

    {#if locationSaid}
      {#key locationKey}
        <p class="location" in:rise={{y: 4}}>
          {#if level === 'street' && view}
            {#if !namedAbove}
              <span class="label"><Icon name="pin" />{view.focus === 'pin' ? pinLabel : spotLabel(view.focus)}</span>
            {/if}
            {#if view.road}<span>near {view.road}</span>{/if}
            {#if precisionOf(view.focus)}<span>{precisionOf(view.focus)}</span>{/if}
          {:else if position?.pos}
            <span class="label"><Icon name="pin" />{pinLabel}</span><span>{precisionOf('pin')}</span>
          {:else if spots.length}
            <span class="label">{spots.length} spot{spots.length > 1 ? 's' : ''}</span>
          {:else}
            <span class="label approximate">Approx. area: {districtNameOf(step)}</span><span>exact spot unknown</span>
          {/if}
        </p>
      {/key}
    {/if}

    <div class="mapActions">
      {#if pointOf(step)}
        <button class="button" id="showStepOnMap" onclick={() => showStepOnMap(step.id)}>
          <Icon name="map" />Big map
        </button>
      {/if}
      <a class="button" href={exactLink.url} target="_blank" rel="noopener">
        {exactLink.label}<Icon name="external" />
      </a>
    </div>
  </section>
{/if}

<style>
  .stepMap {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-2);
    margin-top: var(--space-3);
  }
  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    min-height: 48px;
  }
  .head .sectionLabel {
    margin: 0;
  }
  .levels {
    min-width: 180px;
  }
  .levels button {
    min-height: 44px;
  }
  .box {
    position: relative;
    aspect-ratio: 4 / 3;
    border-radius: var(--radius-large);
    overflow: hidden;
    isolation: isolate;
    background: var(--color-surface-raised);
    box-shadow:
      var(--shadow-raised),
      inset 0 0 0 1px var(--color-line);
  }
  .box::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: inherit;
    box-shadow: inset 0 0 0 1px var(--color-line-strong);
    pointer-events: none;
  }
  .layer {
    position: absolute;
    inset: 0;
  }
  /* loading the street views: a quiet sheen crosses the empty box */
  .skeleton {
    background:
      linear-gradient(
          100deg,
          transparent 30%,
          color-mix(in srgb, var(--color-text) 6%, transparent) 50%,
          transparent 70%
        )
        0 0 / 250% 100%,
      var(--color-surface-raised);
    animation: sheen 1.2s var(--ease-out) infinite;
  }
  @keyframes sheen {
    from {
      background-position-x: 120%;
    }
    to {
      background-position-x: -120%;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .skeleton {
      animation: none;
    }
  }
  .location {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 2px var(--space-2);
    margin: var(--space-1) 0 0;
    font: var(--font-footnote);
    color: var(--color-text-muted);
  }
  /* the place on its own line, its details below it, separated by dots between them only */
  .location .label {
    flex-basis: 100%;
  }
  .location > span:not(.label) + span::before {
    content: '·';
    margin-right: var(--space-2);
    color: var(--color-text-faint);
  }
  .label {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font: var(--font-callout);
    font-weight: 600;
    color: var(--color-text);
  }
  .label :global(svg) {
    width: 16px;
    height: 16px;
    color: var(--color-accent);
  }
  .approximate {
    color: var(--color-text-muted);
  }
  .mapActions {
    display: grid;
    /* side by side; one above the other in large text */
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 9rem), 1fr));
    gap: var(--space-2);
  }
  .mapActions .button {
    min-height: 44px;
    white-space: normal;
    text-align: center;
    padding: 0 var(--space-3);
    font: var(--font-callout);
    font-weight: 600;
    text-decoration: none;
  }
  .mapActions :global(svg) {
    width: 18px;
    height: 18px;
  }
  .mapActions a :global(svg) {
    color: var(--color-text-muted);
  }
</style>
