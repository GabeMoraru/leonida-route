<!-- One play spot of the checklist ticket: a collectible set. Its stub prints the set's own symbol until the first
     find, then the found count big in lime over "of target" and a meter. A complete spot is stamped: its numeral field turns lime with a check. Fixed furniture: same
     columns always. With `expanded` it is a disclosure (the card sets) and its chevron turns down when open. -->
<script lang="ts">
  import {popIn, popOut, pulse} from '../../../kit/transitions.ts';
  import Icon from '../Icon.svelte';
  import SetSymbol from './SetSymbol.svelte';

  let {
    name,
    found,
    target,
    rowId,
    symbol,
    expanded,
    onopen,
  }: {
    name: string;
    found: number;
    target: number;
    rowId: string;
    /** whose mark to print (setSymbols.ts): a set's id, or "cards" */
    symbol: string;
    expanded?: boolean;
    onopen: () => void;
  } = $props();
  const complete = $derived(target > 0 && found >= target);
</script>

<button
  class={['spot', complete && 'complete', found === 0 && 'untouched']}
  data-row={rowId}
  aria-expanded={expanded}
  onclick={onopen}
>
  <span class="numeralField" aria-hidden="true">
    {#if complete}
      <svg class="stamp" viewBox="0 0 24 24" in:popIn out:popOut><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
    {:else if found === 0}
      <span class="symbol" in:popIn out:popOut><SetSymbol setId={symbol} /></span>
    {:else}
      <span class="serial found" {@attach pulse(found)} in:popIn out:popOut>{found}</span>
    {/if}
  </span>
  <span class="text">
    <span class="name">{name}</span>
    <span class="sub serial">{found ? `of ${target}` : `${target} to find`}</span>
    {#if found}<span class="meter" style:--fraction={Math.min(1, found / target)}><span></span></span>{/if}
  </span>
  <span class={['go', expanded && 'turned']} aria-hidden="true"><Icon name="chevron" /></span>
</button>

<style>
  .spot {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    width: 100%;
    min-height: 68px;
    padding: var(--space-3) var(--space-3) var(--space-3) 0;
    border: 0;
    background: transparent;
    text-align: left;
    transition: background-color var(--duration-fast) var(--ease-out);
  }
  .spot:active {
    background: var(--color-surface-pressed);
  }
  .numeralField {
    display: grid;
    place-items: center;
    align-self: stretch;
    /* grows with the text size, but leaves the name its room */
    width: clamp(58px, 3.625rem, 88px);
    margin: calc(var(--space-3) * -1) 0;
    color: var(--color-success);
    background: color-mix(in srgb, var(--color-success) 9%, var(--color-surface));
    transition:
      background-color var(--duration-base) var(--ease-out),
      color var(--duration-base) var(--ease-out);
  }
  .found {
    font: 900 var(--font-size-display-xl) / 1 var(--font-family-display);
  }
  /* lime means found: until the first find the symbol prints in pale ink on plain stock */
  .untouched .numeralField {
    color: var(--color-text);
    background: var(--color-surface-raised);
  }
  .complete .numeralField {
    background: var(--color-success);
  }
  .stamp {
    width: 28px;
    height: 28px;
    fill: none;
    stroke: var(--color-on-success);
    stroke-width: 3;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .numeralField > :global(*) {
    grid-area: 1 / 1;
  }
  .text {
    flex: 1;
    min-width: 0;
    display: grid;
    gap: 5px;
  }
  .name {
    font: var(--font-title);
    font-size: var(--font-size-display-l);
    letter-spacing: var(--tracking-display);
    text-transform: uppercase;
    text-wrap: balance;
    /* a long set name ("Magazines, books & comics + Book Swaps") keeps its end on a second line */
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    overflow: hidden;
  }
  .sub {
    color: var(--color-text-muted);
  }
  .complete .sub {
    color: var(--color-success);
  }
  .go {
    display: grid;
    color: var(--color-text-faint);
    transition: transform var(--duration-base) var(--ease-out);
  }
  .go.turned {
    transform: rotate(90deg);
  }
  .go :global(svg) {
    width: 16px;
    height: 16px;
  }
</style>
