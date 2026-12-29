<!-- How to play the step, start to finish, without opening anything else: what it opens after (ticked once done), then
     what to do place by place. A place with a street view unfolds its map right there. -->
<script lang="ts">
  import {lazyData, loadStreetViews} from '../../../app/lazyData.svelte.ts';
  import {progressDocument} from '../../../app/progress.svelte.ts';
  import {shortTitle, stepById, type Step} from '../../../model/guide.ts';
  import {directionStopsOf, mapStopsOf, markNumberOf} from '../../../model/stepMap.ts';
  import {maskSpoilers} from '../../../model/text.ts';
  import Icon from '../Icon.svelte';
  import Rich from '../Rich.svelte';
  import {glideOnReflow} from '../glideOnReflow.ts';
  import {unfold} from '../unfold.ts';
  import StreetView from './StreetView.svelte';

  let {step}: {step: Step} = $props();
  $effect(() => void loadStreetViews());

  const openedBy = $derived(
    (step.directions?.after ?? []).map((id) => ({...stepById(id), done: id in progressDocument.value.done})),
  );
  const mapStops = $derived(mapStopsOf(step));
  const views = $derived(lazyData.streetViews?.STREET_VIEWS[step.id] ?? []);
  const stops = $derived(
    directionStopsOf(step).map((stop) => ({
      ...stop,
      view: views.find((view) => (view.focus === 'pin' ? 0 : view.focus) === stop.place),
    })),
  );
  const nameOf = (place: number) => mapStops.find((stop) => stop.place === place)?.name ?? '';
  let openMaps = $state<Record<number, boolean>>({});
</script>

{#if step.directions}
  <section class="directions">
    <h2 class="sectionLabel">Directions</h2>
    {#if openedBy.length || step.directions.wait}
      <div class="opens">
        {#if openedBy.length}
          <p>
            Opens after
            {#each openedBy as opener, index (opener.id)}
              <span class={['opener', opener.done && 'done']}>
                {maskSpoilers(shortTitle(opener), opener.id)}{#if opener.done}<Icon name="check" /><span
                    class="visuallyHidden"
                  >
                    (done)
                  </span>{/if}{index < openedBy.length - 1 ? ',' : ''}
              </span>
            {/each}
          </p>
        {/if}
        {#if step.directions.wait}<p><Rich text={step.directions.wait} ownerId={step.id} emphasis={false} /></p>{/if}
      </div>
    {/if}

    <ol class="stops" {@attach glideOnReflow}>
      {#each stops as { number, name, view, lines }, index (index)}
        <li>
          {#snippet heading()}
            {#if number}<i class="number">{number}</i>{/if}<span class="name">{name}</span>
          {/snippet}
          <h3>
            {#if view}
              <button
                class="stopHead"
                aria-expanded={!!openMaps[index]}
                aria-label="{number ? number + '. ' : ''}{name}: map"
                onclick={() => (openMaps[index] = !openMaps[index])}
              >
                {@render heading()}
                <span class="mapMark"><Icon name="map" /><span class="turn"><Icon name="chevronDown" /></span></span>
              </button>
            {:else}
              <span class="stopHead">{@render heading()}</span>
            {/if}
          </h3>
          <div class="stopBody" {@attach glideOnReflow}>
            {#if view && openMaps[index]}
              <div class="map" transition:unfold>
                <StreetView
                  {view}
                  title={name}
                  pinLabel={nameOf(0)}
                  spotLabel={nameOf}
                  markNumber={(place) => markNumberOf(mapStops, place)}
                />
              </div>
            {/if}
            <ul class="bullets">
              {#each lines as line, lineIndex (lineIndex)}<li><Rich text={line} ownerId={step.id} /></li>{/each}
            </ul>
          </div>
        </li>
      {/each}
    </ol>
  </section>
{/if}

<style>
  .opens {
    display: grid;
    gap: var(--space-1);
    margin-bottom: var(--space-3);
    font: var(--font-footnote);
    color: var(--color-text-muted);
  }
  .opens p {
    margin: 0;
  }
  .opener {
    font-weight: 650;
    color: var(--color-text);
  }
  .opener :global(svg) {
    display: inline;
    width: 14px;
    height: 14px;
    margin-left: 3px;
    vertical-align: -2px;
    color: var(--color-success);
  }
  .stops {
    display: grid;
    gap: var(--space-4);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  h3 {
    margin: 0;
  }
  .stopHead {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    width: 100%;
    min-height: var(--tap-min);
    padding: 0;
    border: 0;
    font: var(--font-headline);
    color: var(--color-text);
    text-align: left;
    background: none;
  }
  button.stopHead:active {
    color: var(--color-text-muted);
  }
  /* the place's number, in the same print as under Map */
  .number {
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
  .name {
    flex: 1;
    min-width: 0;
    overflow-wrap: break-word;
  }
  .mapMark {
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: 2px;
    color: var(--color-text-muted);
  }
  .mapMark :global(svg) {
    width: 18px;
    height: 18px;
  }
  .turn {
    display: inline-grid;
    transition: transform var(--duration-base) var(--ease-out);
  }
  [aria-expanded='true'] .turn {
    transform: rotate(180deg);
  }
  .stopBody {
    position: relative;
  }
  .map {
    position: relative;
    aspect-ratio: 4 / 3;
    margin-bottom: var(--space-3);
    border-radius: var(--radius-large);
    overflow: hidden;
    isolation: isolate;
  }
  .visuallyHidden {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
</style>
