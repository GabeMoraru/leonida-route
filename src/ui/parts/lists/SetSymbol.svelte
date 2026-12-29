<!-- A checklist's own mark (setSymbols.ts), in the ink and at the size (`--symbol-size`) of where it is printed. -->
<script lang="ts">
  import {CARD_SET_LETTERS, SET_SYMBOL_PATHS} from './setSymbols.ts';

  let {setId}: {setId: string} = $props();
  const letters = $derived(CARD_SET_LETTERS[setId]);
</script>

<svg viewBox="0 0 24 24" aria-hidden="true">
  {#if letters}
    <rect x="3.5" y="2" width="17" height="20" rx="2.5" />
    <!-- sized in the 24-unit box: the letters scale with the symbol, not with the text size -->
    <text x="12" y="12.4" font-size={letters.length > 2 ? 9 : 11}>{letters}</text>
  {:else}
    <path d={SET_SYMBOL_PATHS[setId]} />
  {/if}
</svg>

<style>
  svg {
    display: block;
    width: var(--symbol-size, 32px);
    height: var(--symbol-size, 32px);
    fill: none;
    stroke: currentColor;
    stroke-width: 1.6;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  text {
    font-family: var(--font-family-display);
    font-weight: 900;
    text-anchor: middle;
    dominant-baseline: central;
    fill: currentColor;
    stroke: none;
  }
</style>
