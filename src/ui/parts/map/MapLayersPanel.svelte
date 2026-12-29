<!-- What the map prints: the route's pins (the list's filters, shared; whether pins off the way ahead print faint),
     the collectible sets and place layers drawn as silver diamonds (unfound only), under the key to the pins. -->
<script lang="ts">
  import {lazyData, loadCollectibles, loadPlaces} from '../../../app/lazyData.svelte.ts';
  import {preferencesDocument, progressDocument} from '../../../app/progress.svelte.ts';
  import {haptic} from '../../../kit/haptics.ts';
  import {pulse} from '../../../kit/transitions.ts';
  import {STEP_TYPES, WHO_LABEL} from '../../../model/guide.ts';
  import {filtersActive} from '../../../model/mapLayers.ts';
  import MapDrawer from './MapDrawer.svelte';
  import MapKey from './MapKey.svelte';
  import {radioGroupKeys} from '../radioGroupKeys.ts';

  let {
    stepsShown,
    stepsTotal,
    onclose,
  }: {
    stepsShown: number;
    stepsTotal: number;
    onclose: () => void;
  } = $props();
  void loadCollectibles();
  void loadPlaces();

  const preferences = $derived(preferencesDocument.value);
  const WHO_OPTIONS = [
    {value: 'all', label: WHO_LABEL.any},
    {value: 'J', label: 'Jason'},
    {value: 'L', label: 'Lucia'},
  ] as const;
  const sets = $derived.by(() => {
    const data = lazyData.collectibles;
    if (!data) return null;
    const found = progressDocument.value.found;
    return data.COLLECTIBLE_SETS.map((set) => ({
      id: set.id,
      label: data.isCardSet(set) ? 'Cards · ' + data.setLabel(set) : set.label,
      left: (data.COLLECTIBLES_BY_SET.get(set.id) ?? []).filter((item) => !found[item.id]).length,
      on: preferences.mapCollectibleSets.includes(set.id),
    }));
  });

  const placeGroups = $derived.by(() => {
    const data = lazyData.places;
    if (!data) return null;
    const found = progressDocument.value.found;
    return data.PLACE_GROUPS.map((group) => ({
      ...group,
      layers: data.PLACE_LAYERS.filter((layer) => layer.group === group.id).map((layer) => {
        const count = data.PLACES.filter((place) => place.set === layer.id && !found[place.id]).length;
        return {
          ...layer,
          on: preferences.mapCollectibleSets.includes(layer.id),
          detail: count + (layer.once ? ' left' : ''),
        };
      }),
    }));
  });

  function toggleSet(setId: string) {
    const list = preferencesDocument.value.mapCollectibleSets;
    const at = list.indexOf(setId);
    if (at >= 0) list.splice(at, 1);
    else list.push(setId);
    haptic();
  }
  function resetFilters() {
    Object.assign(preferencesDocument.value, {types: [], who: 'all', hideDone: false, onlyMissables: false});
    haptic();
  }
</script>

{#snippet toggleRow(id: string, label: string, on: boolean, onclick: () => void, detail?: string)}
  <button class="check toggleRow" {id} role="checkbox" aria-checked={on} {onclick}>
    <span class="box"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg></span>
    <span class="label">{label}</span>
    {#if detail}<span class="detail serial" {@attach pulse(detail)}>{detail}</span>{/if}
  </button>
{/snippet}

<MapDrawer id="mapLayers" heading="Layers" {onclose}>
  <MapKey />
  <h2 class="sectionLabel">
    Route pins <span class="count" {@attach pulse(stepsShown)}>{stepsShown} of {stepsTotal}</span>
  </h2>
  {#if preferences.types.length}
    <p class="note">Only {preferences.types.map((type) => STEP_TYPES[type].label).join(', ')}</p>
  {/if}
  {@render toggleRow('mapFadeOffWay', 'Fade pins off the way ahead', preferences.mapFadeOffWayAhead, () => {
    preferencesDocument.value.mapFadeOffWayAhead = !preferences.mapFadeOffWayAhead;
    haptic();
  })}
  {@render toggleRow('mapHideDone', 'Hide done', preferences.hideDone, () => {
    preferencesDocument.value.hideDone = !preferences.hideDone;
    haptic();
  })}
  {@render toggleRow('mapOnlyMissables', 'Missables only', preferences.onlyMissables, () => {
    preferencesDocument.value.onlyMissables = !preferences.onlyMissables;
    haptic();
  })}
  <div class="segmented playingAs" role="radiogroup" {@attach radioGroupKeys} aria-label="Playing as">
    {#each WHO_OPTIONS as option (option.value)}
      <button
        role="radio"
        aria-checked={preferences.who === option.value}
        onclick={() => {
          preferencesDocument.value.who = option.value;
          haptic();
        }}
      >
        {option.label}
      </button>
    {/each}
  </div>
  {#if filtersActive(preferences)}
    <button class="linkButton reset" id="mapResetFilters" onclick={resetFilters}>Show every pin</button>
  {/if}

  <h2 class="sectionLabel">Collectibles <span class="count">unfound only</span></h2>
  {#if sets}
    {#each sets as set (set.id)}
      {@render toggleRow('mapSet-' + set.id, set.label, set.on, () => toggleSet(set.id), set.left + ' left')}
    {/each}
  {:else}
    <p class="note">Loading sets…</p>
  {/if}

  {#each placeGroups ?? [] as group (group.id)}
    <h2 class="sectionLabel">{group.label}</h2>
    {#each group.layers as layer (layer.id)}
      {@render toggleRow('mapSet-' + layer.id, layer.label, layer.on, () => toggleSet(layer.id), layer.detail)}
    {/each}
  {/each}
</MapDrawer>

<style>
  .note {
    margin: 0 0 var(--space-2);
    font: var(--font-footnote);
    color: var(--color-text-muted);
  }
  .toggleRow.check {
    display: flex;
    justify-content: flex-start;
    gap: var(--space-3);
    width: 100%;
    height: auto;
    min-height: var(--tap-min);
    text-align: left;
    color: var(--color-text);
    font: var(--font-callout);
  }
  .toggleRow .box {
    width: 22px;
    height: 22px;
    border-radius: var(--radius-small);
  }
  /* on, not done: pale print, the lime check means found or finished */
  .toggleRow[aria-checked='true'] .box {
    color: var(--color-background);
    border-color: var(--color-text);
    background: var(--color-text);
  }
  .label {
    flex: 1;
    min-width: 0;
  }
  .detail {
    color: var(--color-text-muted);
  }
  .playingAs {
    margin: var(--space-2) 0;
  }
  .playingAs button {
    min-height: var(--tap-min);
  }
  .reset {
    display: block;
    font: var(--font-callout);
  }
</style>
