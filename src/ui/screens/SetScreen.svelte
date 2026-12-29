<!-- One collectible set: found/target in big serial numerals, what 100% needs, reward and tips as bullets, the map
     layer switch, one search, then the items grouped by region (first-appearance order), 60 at a time. A region with
     something left opens the map over it. -->
<script lang="ts">
  import {lazyData, loadCollectibles} from '../../app/lazyData.svelte.ts';
  import {navigator} from '../../app/navigation.svelte.ts';
  import {progressDocument} from '../../app/progress.svelte.ts';
  import {popIn, popOut, pulse, rise} from '../../kit/transitions.ts';
  import Screen from '../../kit/ui/Screen.svelte';
  import {COLLECTIBLE_PAGE_SIZE, countFound, groupByRegion, pageOfItems} from '../../model/checklists.ts';
  import {toBullets} from '../../model/text.ts';
  import Icon from '../parts/Icon.svelte';
  import Rich from '../parts/Rich.svelte';
  import Walkthrough from '../parts/Walkthrough.svelte';
  import CollectibleRow from '../parts/lists/CollectibleRow.svelte';
  import SetMapCard from '../parts/lists/SetMapCard.svelte';
  import SearchField from '../parts/lists/SearchField.svelte';
  import TallyHeader from '../parts/lists/TallyHeader.svelte';
  import {showUnfoundOnMap} from '../parts/lists/showUnfoundOnMap.ts';

  let {setId}: {setId: string} = $props();
  void loadCollectibles();

  const collectibles = $derived(lazyData.collectibles);
  const set = $derived(collectibles?.COLLECTIBLE_SETS.find((each) => each.id === setId) ?? null);
  const items = $derived((set && collectibles?.COLLECTIBLES_BY_SET.get(set.id)) || []);
  const found = $derived(countFound(progressDocument.value.found, items));
  const itemsByRegion = $derived(new Map(groupByRegion(items).map((group) => [group.region, group.items])));

  let query = $state('');
  let limit = $state(COLLECTIBLE_PAGE_SIZE);
  let expandedItemId = $state<string | null>(null);
  const page = $derived(pageOfItems(items, query, limit));
  /** each shown region with its whole tally (not just the shown page) */
  const shownRegions = $derived(
    page.regions.map((region) => {
      const regionItems = itemsByRegion.get(region.region) ?? region.items;
      const unfound = regionItems.filter((item) => !progressDocument.value.found[item.id]);
      return {...region, unfound, found: regionItems.length - unfound.length, total: regionItems.length};
    }),
  );

  const facts = $derived(
    set
      ? [
          set.needed ? {text: `${set.needed} needed for 100%`} : null,
          set.total ? {text: `${set.total} in game`} : null,
          items.length !== set.total ? {text: `${items.length} listed here`} : null,
        ].filter((fact) => fact != null)
      : [],
  );
  const tipBullets = $derived(set ? set.tips.flatMap((tip) => toBullets(tip).items) : []);
  const rewardBullets = $derived(set ? toBullets(set.reward).items : []);
  const sources = $derived(
    (set?.src ?? []).flatMap((url) => {
      try {
        return [{url, host: new URL(url).hostname.replace(/^www\./, '')}];
      } catch {
        return [];
      }
    }),
  );

  const toggleExpanded = (itemId: string) => (expandedItemId = expandedItemId === itemId ? null : itemId);
</script>

<Screen
  id="set"
  title={set && collectibles ? collectibles.setLabel(set) : 'Collectibles'}
  largeTitle
  onback={() => navigator.pop()}
>
  {#if !collectibles}
    <p class="quiet" aria-busy="true">Loading the set…</p>
  {:else if !set}
    <p class="quiet">This set isn't in the guide any more.</p>
  {:else}
    <TallyHeader value={found} target={collectibles.targetOf(set)} verb="found" {facts} symbol={set.id} />

    {#if rewardBullets.length}
      <h2 class="sectionLabel">Reward</h2>
      <ul class="bullets">
        {#each rewardBullets as bullet, index (index)}<li><Rich text={bullet} ownerId={set.id} /></li>{/each}
      </ul>
    {/if}
    {#if tipBullets.length}
      <h2 class="sectionLabel">Tips</h2>
      <ul class="bullets">
        {#each tipBullets as bullet, index (index)}<li><Rich text={bullet} ownerId={set.id} /></li>{/each}
      </ul>
    {/if}

    <Walkthrough id={set.id} />

    <SetMapCard setId={set.id} />

    <h2 class="sectionLabel">
      Items<span class="count" {@attach pulse(found)}>{found}/{items.length} found</span>
    </h2>
    <SearchField bind:query label="Search this set" placeholder="Search {items.length} by name, place or note" />

    {#each shownRegions as region (region.region)}
      <section class="region" in:rise>
        <div class="regionHead">
          <h3 class="sectionLabel regionLabel">
            {region.region}<span
              class={['count', region.found === region.total && 'complete']}
              {@attach pulse(region.found)}
            >
              {region.found}/{region.total}
            </span>
          </h3>
          <span class="mapSlot">
            {#if region.unfound.length}
              <button
                class="regionMap"
                aria-label="Show what is left in {region.region} on the map"
                in:popIn
                out:popOut
                onclick={() => showUnfoundOnMap(set.id, region.unfound)}
              >
                <Icon name="map" />
              </button>
            {/if}
          </span>
        </div>
        <div class="ticket">
          {#each region.items as item (item.id)}
            <div class="rowWrap" in:rise>
              <CollectibleRow
                {item}
                expanded={expandedItemId === item.id}
                ontoggleexpanded={() => toggleExpanded(item.id)}
              />
            </div>
          {/each}
        </div>
      </section>
    {:else}
      <p class="quiet" in:rise>Nothing matches “{query}”.</p>
    {/each}

    {#if page.hiddenCount}
      <button class="button more" id="showMoreItems" onclick={() => (limit += COLLECTIBLE_PAGE_SIZE)}>
        Show {Math.min(COLLECTIBLE_PAGE_SIZE, page.hiddenCount)} more<span class="serial">{page.hiddenCount} left</span>
      </button>
    {/if}

    {#if sources.length}
      <p class="sources">
        Sources
        {#each sources as source (source.url)}<a href={source.url} target="_blank" rel="noopener">
            {source.host}
          </a>{/each}
      </p>
    {/if}
  {/if}
</Screen>

<style>
  .quiet {
    margin: var(--space-4) 0;
    font: var(--font-callout);
    color: var(--color-text-muted);
  }
  .region {
    content-visibility: auto;
    contain-intrinsic-size: auto 300px;
  }
  .regionHead {
    display: flex;
    align-items: center;
    min-height: var(--tap-min);
    margin-top: var(--space-3);
  }
  .regionLabel {
    flex: 1;
    min-width: 0;
    margin: 0;
  }
  /* in the rows' map column: the region's map button stands over theirs. The slot stays when the button goes, so the
     count keeps its place */
  .mapSlot {
    flex: none;
    width: var(--tap-min);
    margin-left: var(--space-2);
  }
  .regionMap {
    display: grid;
    place-items: center;
    width: var(--tap-min);
    height: var(--tap-min);
    padding: 0;
    border: 0;
    border-radius: var(--radius-small);
    color: var(--color-text-muted);
    background: transparent;
    transition: background-color var(--duration-fast) var(--ease-out);
  }
  .regionMap:active {
    background: var(--color-surface-pressed);
  }
  .count.complete {
    color: var(--color-success);
  }
  .rowWrap + .rowWrap {
    box-shadow: inset 0 0.5px 0 var(--color-line);
  }
  .more {
    width: 100%;
    margin-top: var(--space-4);
  }
  .more .serial {
    color: var(--color-text-muted);
  }
  .sources {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: var(--space-1) var(--space-3);
    margin: var(--space-6) 0 0;
    font: var(--font-footnote);
    color: var(--color-text-faint);
  }
  .sources a {
    display: inline-flex;
    align-items: center;
    min-height: var(--tap-min);
    color: var(--color-text-muted);
    text-underline-offset: 3px;
  }
</style>
