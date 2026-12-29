<!-- The trophy list: earned of 55 in big serial numerals, one search, then a section per tier (Platinum, Gold,
     Silver, Bronze) with its earned count. Trophies already earned when the screen opened come last in their tier; one
     earned here keeps its place, so the same check takes it back. -->
<script lang="ts">
  import {untrack} from 'svelte';
  import {navigator} from '../../app/navigation.svelte.ts';
  import {progressDocument} from '../../app/progress.svelte.ts';
  import {pulse, rise} from '../../kit/transitions.ts';
  import Screen from '../../kit/ui/Screen.svelte';
  import {earnedLast, trophiesByTier} from '../../model/checklists.ts';
  import {TROPHIES} from '../../model/guide.ts';
  import {glideOnReflow} from '../parts/glideOnReflow.ts';
  import SearchField from '../parts/lists/SearchField.svelte';
  import TallyHeader from '../parts/lists/TallyHeader.svelte';
  import TrophyRow from '../parts/lists/TrophyRow.svelte';
  import {forgetTrophyList, trophyList} from '../parts/lists/trophyList.svelte.ts';
  import {TIER_INK} from '../parts/lists/tierInk.ts';

  // back from one of its steps the list is as it was left; any other visit starts afresh
  untrack(() => (trophyList.waiting ? (trophyList.waiting = false) : forgetTrophyList()));
  const inListOrder = untrack(() => (trophyList.inOrder ??= earnedLast(TROPHIES, progressDocument.value.trophies)));
  const earned = $derived(TROPHIES.filter((trophy) => progressDocument.value.trophies[trophy.id]).length);
  const missableLeft = $derived(
    TROPHIES.filter((trophy) => trophy.missable && !progressDocument.value.trophies[trophy.id]).length,
  );
  const sections = $derived(trophiesByTier(inListOrder, progressDocument.value.trophies, trophyList.query));
  const facts = $derived([
    {text: `${TROPHIES.filter((trophy) => trophy.hidden).length} hidden`},
    ...(missableLeft ? [{text: `${missableLeft} missable left`, warn: true}] : []),
  ]);
</script>

<Screen id="trophies" title="Trophies" largeTitle onback={() => navigator.pop()}>
  <TallyHeader value={earned} target={TROPHIES.length} verb="earned" {facts} symbol="trophies" />
  <SearchField bind:query={trophyList.query} label="Search trophies" placeholder="Search by name, description or tip" />

  <div {@attach glideOnReflow}>
    {#each sections as section (section.tier)}
      <section class="tier" style:--tier-ink={TIER_INK[section.tier]} in:rise>
        <h2 class="sectionLabel">
          <span class="inkDot" aria-hidden="true"></span>{section.tier}<span
            class="count"
            {@attach pulse(section.earned)}
          >
            {section.earned}/{section.trophies.length}
          </span>
        </h2>
        <div class="ticket" {@attach glideOnReflow}>
          {#each section.trophies as trophy (trophy.id)}
            <div class="rowWrap" in:rise><TrophyRow {trophy} /></div>
          {/each}
        </div>
      </section>
    {:else}
      <p class="quiet" in:rise>Nothing matches “{trophyList.query}”.</p>
    {/each}
  </div>
</Screen>

<style>
  .inkDot {
    width: 8px;
    height: 8px;
    border-radius: var(--radius-2xs);
    align-self: center;
    background: var(--tier-ink);
    rotate: 45deg;
  }
  .sectionLabel {
    color: var(--tier-ink);
  }
  .sectionLabel .count {
    color: var(--color-text-muted);
  }
  .rowWrap + .rowWrap {
    box-shadow: inset 0 0.5px 0 var(--color-line);
  }
  .quiet {
    margin: var(--space-4) 0;
    font: var(--font-callout);
    color: var(--color-text-muted);
  }
</style>
