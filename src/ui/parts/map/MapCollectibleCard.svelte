<!-- A collectible's or a place's ticket on the map: its set, name, region and note; Found, and a collectible's set page
     (a place no one picks up has neither). -->
<script lang="ts">
  import {lazyData} from '../../../app/lazyData.svelte.ts';
  import {navigator} from '../../../app/navigation.svelte.ts';
  import {progressDocument, toggleFound} from '../../../app/progress.svelte.ts';
  import {pulse} from '../../../kit/transitions.ts';
  import type {Collectible} from '../../../model/types.ts';
  import {toBullets} from '../../../model/text.ts';
  import Icon from '../Icon.svelte';
  import Rich from '../Rich.svelte';
  import MapDrawer from './MapDrawer.svelte';

  let {item, onclose}: {item: Collectible; onclose: () => void} = $props();
  const placeLayer = $derived(lazyData.places?.PLACE_LAYERS.find((layer) => layer.id === item.set));
  const setLabel = $derived(
    (placeLayer ?? lazyData.collectibles?.COLLECTIBLE_SETS.find((set) => set.id === item.set))?.label ?? '',
  );
  const found = $derived(!!progressDocument.value.found[item.id]);
  const notes = $derived(toBullets(item.note).items.slice(0, 3));
</script>

<MapDrawer swapKey={item.id} id="mapCollectibleCard" ink="var(--foil-mid)" heading={setLabel} {onclose}>
  <h2 class="title">{item.name}</h2>
  {#if item.region}<p class="region"><Icon name="pin" />{item.region}</p>{/if}
  {#if item.unv}<p class="region"><span class="tag">Unverified</span>On one community map only</p>{/if}
  {#if notes.length}
    <ul class="bullets">
      {#each notes as note, index (index)}<li><Rich text={note} ownerId={item.set} /></li>{/each}
    </ul>
  {/if}
  {#if !placeLayer || placeLayer.once}
    <div class="actions">
      <button
        class={['button', found && 'isFound']}
        id="mapToggleFound"
        aria-pressed={found}
        onclick={() => toggleFound(item.id)}
        {@attach pulse(found)}
      >
        <Icon name="check" />{found ? 'Found' : 'Mark found'}
      </button>
      {#if !placeLayer}
        <button class="button" id="mapOpenSet" onclick={() => navigator.push({screen: 'set', setId: item.set})}>
          Set<Icon name="chevron" />
        </button>
      {/if}
    </div>
  {/if}
</MapDrawer>

<style>
  .title {
    margin: 0 0 var(--space-2);
    font: var(--font-title);
    letter-spacing: var(--tracking-display);
    text-transform: uppercase;
    text-wrap: balance;
  }
  .region {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 0 0 var(--space-2);
    font: var(--font-callout);
    color: var(--color-text-muted);
  }
  .region :global(svg) {
    width: 16px;
    height: 16px;
  }
  .bullets {
    margin-bottom: var(--space-3);
  }
  .actions {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: var(--space-2);
    margin-top: var(--space-3);
  }
  .isFound {
    color: var(--color-success);
  }
</style>
