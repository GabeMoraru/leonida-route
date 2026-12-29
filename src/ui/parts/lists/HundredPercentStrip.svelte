<!-- The 100% readout at the top of the Checklists tab, three stubs of one guilloche ticket: trophies earned and gang
     operations done, each the door to its list (a chevron says so), and between them the sets complete, a plain readout
     because the sets are the list right below. Large text sizes stack the stubs as rows. `setsComplete` is null while
     the collectibles chunk loads. -->
<script lang="ts">
  import {navigator} from '../../../app/navigation.svelte.ts';
  import {progressDocument} from '../../../app/progress.svelte.ts';
  import {pulse} from '../../../kit/transitions.ts';
  import {GANG_STEPS, TROPHIES} from '../../../model/guide.ts';
  import {countDone} from '../../../model/story.ts';
  import Icon from '../Icon.svelte';

  let {setsComplete, setsTotal}: {setsComplete: number | null; setsTotal: number | null} = $props();

  const trophiesEarned = $derived(TROPHIES.filter((trophy) => progressDocument.value.trophies[trophy.id]).length);
  const gang = $derived(countDone(progressDocument.value, GANG_STEPS));
</script>

{#snippet spot(value: number | null, total: number | null, label: string)}
  <span class="numerals">
    <span class="serial value" {@attach pulse(value)}>{value ?? '–'}</span><span class="serial total">
      /{total ?? '–'}
    </span>
  </span>
  <span class="label">{label}</span>
  <span class="meter" style:--fraction={value != null && total ? value / total : 0}><span></span></span>
{/snippet}
{#snippet go()}
  <span class="go" aria-hidden="true"><Icon name="chevron" /></span>
{/snippet}

<div class="frame">
  <div class="strip ticket guilloche" style:--ink="color-mix(in srgb, var(--color-success) 45%, var(--color-surface))">
    <button class="cell" id="openTrophies" onclick={() => navigator.push({screen: 'trophies'})}>
      {@render spot(trophiesEarned, TROPHIES.length, 'Trophies')}{@render go()}
    </button>
    <div class="cell" aria-live="polite">{@render spot(setsComplete, setsTotal, 'Sets done')}</div>
    <button class="cell" id="openGangOps" onclick={() => navigator.push({screen: 'chapter', chapterKey: 'any'})}>
      {@render spot(gang.done, gang.total, 'Gang ops')}{@render go()}
    </button>
  </div>
</div>

<style>
  .frame {
    container-type: inline-size;
    margin-bottom: var(--space-2);
  }
  .strip {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
  }
  .cell {
    position: relative;
    display: grid;
    align-content: center;
    gap: 6px;
    min-width: 0;
    min-height: 104px;
    padding: var(--space-3);
    border: 0;
    background: transparent;
    text-align: left;
    transition: background-color var(--duration-fast) var(--ease-out);
  }
  button.cell:active {
    background-color: color-mix(in srgb, var(--color-text) 10%, transparent);
  }
  .cell + .cell {
    background-image: radial-gradient(circle, var(--color-background) 2.2px, transparent 2.6px);
    background-size: 6px 10px;
    background-repeat: repeat-y;
    background-position: 0 50%;
  }
  .numerals {
    display: flex;
    align-items: baseline;
    white-space: nowrap;
  }
  .value {
    display: inline-block;
    font: 900 var(--font-size-display-3xl) / 0.9 var(--font-family-display);
    color: var(--color-text);
  }
  .total {
    font: 800 var(--font-size-display-m) / 1 var(--font-family-display);
    color: var(--color-text-muted);
  }
  .label {
    white-space: nowrap;
    font: var(--font-caption);
    letter-spacing: var(--tracking-caps);
    text-transform: uppercase;
    color: var(--color-text-muted);
  }
  .meter {
    height: 4px;
  }
  .go {
    position: absolute;
    top: var(--space-3);
    right: var(--space-2);
    color: var(--color-text-muted);
  }
  .go :global(svg) {
    display: block;
    width: 16px;
    height: 16px;
  }
  /* rem follows the text size: from about 120% up, three stubs side by side would clip their words */
  @container (width < 18rem) {
    .strip {
      grid-template-columns: 1fr;
    }
    .cell {
      grid-template-columns: 1fr auto;
      align-items: baseline;
      gap: var(--space-2);
      min-height: 0;
      padding: var(--space-4) var(--space-8) var(--space-4) var(--space-4);
    }
    .meter {
      grid-column: 1 / -1;
    }
    .cell + .cell {
      background-size: 10px 6px;
      background-repeat: repeat-x;
      background-position: 50% 0;
    }
    .go {
      top: 50%;
      translate: 0 -50%;
    }
  }
</style>
