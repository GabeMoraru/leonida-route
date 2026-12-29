<!-- One chip per place a step's Where sends you to, with Where's numbers: each opens that place's own street view. A
     place whose exact spot nobody knows yet is listed too, and says so. Long lists are a picker instead. -->
<script lang="ts">
  import type {Step} from '../../../model/guide.ts';
  import {mapStopsOf} from '../../../model/stepMap.ts';
  import type {StreetView} from '../../../model/types.ts';

  let {
    step,
    views,
    shownView,
    onshow,
  }: {step: Step; views: StreetView[]; shownView: number | null; onshow: (viewIndex: number) => void} = $props();

  const spots = $derived(step.position?.spots ?? []);
  const stops = $derived(mapStopsOf(step));
  const viewOf = (place: number | null) => views.findIndex((view) => (view.focus === 'pin' ? 0 : view.focus) === place);
  // spots that all share one name (possible spawns) print as numbers only: the location line names the chosen one
  const spotsShareOneName = $derived(spots.length > 1 && new Set(spots.map((spot) => spot[2])).size === 1);
  const chips = $derived(
    stops.map((stop) => ({...stop, viewIndex: viewOf(stop.place), numberOnly: spotsShareOneName && !!stop.place})),
  );
</script>

{#if spots.length > 8}
  <label class="viewPicker">
    <span>Street view of</span>
    <select value={shownView ?? 0} onchange={(event) => onshow(Number(event.currentTarget.value))}>
      {#each stops as stop, index (index)}
        <option value={viewOf(stop.place)}>{stop.number ? stop.number + '. ' : ''}{stop.name}</option>
      {/each}
    </select>
  </label>
{:else if stops.length > 1}
  <div class="spots">
    {#each chips as { number, name, place, approximate, viewIndex, numberOnly }, index (index)}
      <!-- the only street view is already on screen: its chip would be a dead control -->
      {#if viewIndex > -1 && views.length > 1}
        <button
          class={['spotChip', numberOnly && 'numberOnly']}
          aria-label={numberOnly ? `${number}. ${name}` : undefined}
          aria-pressed={shownView === viewIndex}
          onclick={() => onshow(viewIndex)}
        >
          {#if number}<i>{number}</i>{:else}<i class="pinMark"></i>{/if}
          {#if !numberOnly}<span>
              {name}{#if approximate}<small> (approx.)</small>{/if}
            </span>{/if}
        </button>
      {:else}
        <span class="spotChip still">
          <i>{number}</i><span>
            {name}{#if place === null}<small>· exact spot unknown</small>{/if}
          </span>
        </span>
      {/if}
    {/each}
  </div>
{/if}

<style>
  .spots {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
  .spotChip {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 44px;
    max-width: 100%;
    padding: 4px var(--space-3) 4px 6px;
    border: 0;
    border-radius: var(--radius-pill);
    font: var(--font-footnote);
    font-weight: 600;
    color: var(--color-text);
    background: var(--color-surface);
    box-shadow: inset 0 0 0 1px var(--color-line-strong);
    text-align: left;
    transition:
      box-shadow var(--duration-fast) var(--ease-out),
      background-color var(--duration-fast) var(--ease-out);
  }
  .spotChip.numberOnly {
    justify-content: center;
    min-width: 44px;
    padding: 4px 6px;
  }
  .spotChip small {
    margin-left: 4px;
    font: var(--font-caption);
    color: var(--color-text-muted);
  }
  .spotChip.still {
    min-height: 36px;
    padding-block: 6px;
    border-radius: var(--radius-large);
    color: var(--color-text-muted);
    box-shadow: inset 0 0 0 1px var(--color-line);
  }
  .spotChip i {
    display: grid;
    place-items: center;
    flex: none;
    min-width: 1.5rem;
    height: 1.5rem;
    padding: 0 4px;
    border-radius: var(--radius-pill);
    font: 800 var(--font-size-display-xs) / 1 var(--font-family-display);
    font-style: normal;
    color: var(--color-background);
    background: var(--color-text-muted);
  }
  .spotChip .pinMark {
    border-radius: 50% 50% 50% 0;
    transform: rotate(-45deg) scale(0.8);
    background: var(--color-accent);
  }
  /* the place on show: a pale ring, and its number in the ink of its pin on the map */
  .spotChip[aria-pressed='true'] {
    background: var(--color-surface-raised);
    box-shadow: inset 0 0 0 2px var(--color-text);
  }
  .spotChip[aria-pressed='true'] i:not(.pinMark) {
    background: var(--color-accent);
    color: var(--color-on-accent);
  }
  .spotChip:active {
    background: var(--color-surface-pressed);
  }
  .viewPicker {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
    font: var(--font-footnote);
    color: var(--color-text-muted);
  }
  .viewPicker select {
    flex: 1 1 12rem;
    min-width: 0;
    max-width: 100%;
    min-height: 44px;
    padding: 0 var(--space-3);
    border: 0;
    border-radius: var(--radius-medium);
    /* body, not callout: iOS zooms into a field under 16px, and pinch zoom is on (index.html) */
    font: var(--font-body);
    color: var(--color-text);
    background: var(--color-surface-raised);
    box-shadow: inset 0 0 0 1px var(--color-line-strong);
  }
</style>
