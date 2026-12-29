<!-- A list of spoilers under a heading, each line with foil of its own, so a scratch uncovers only what was rubbed.
     Once a line is scratched, a quiet "Cover again" by the heading lays the foil back over all of them. -->
<script lang="ts">
  import type {Snippet} from 'svelte';
  import {coverAgain, isAnyScratched} from '../../../app/progress.svelte.ts';
  import {popIn, popOut, rise} from '../../../kit/transitions.ts';
  import {lineSpoilerKey} from '../../../model/spoilers.ts';
  import Foil from '../Foil.svelte';

  let {
    listKey,
    lines,
    captions = [],
    heading,
  }: {
    listKey: string;
    lines: string[];
    /** a spoiler-safe word over some lines, by index: what its foil hides */
    captions?: string[];
    heading: Snippet;
  } = $props();
  let timesCovered = $state(0);

  function cover() {
    coverAgain(listKey);
    timesCovered++;
  }
</script>

<div class="top">
  {@render heading()}
  {#if isAnyScratched(listKey)}
    <button class="linkButton cover" data-cover={listKey} in:popIn out:popOut onclick={cover}>Cover again</button>
  {/if}
</div>
{#key timesCovered}
  <ul class="bullets spoilers" in:rise={{y: 8}}>
    {#each lines as line, index (line)}
      <li>
        {#if captions[index]}<span class="caption">{captions[index]}</span>{/if}
        <Foil text={line} spoilerKey={lineSpoilerKey(listKey, line)} />
      </li>
    {/each}
  </ul>
{/key}

<style>
  .top {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-3);
  }
  /* quiet: yellow is for the one main action. Its 44px target adds no height to the heading's line */
  .cover {
    flex: none;
    margin: -16px 0;
    font: var(--font-footnote);
    color: var(--color-text-muted);
    text-decoration-color: var(--color-line-strong);
  }
  .spoilers > li::before {
    background: var(--foil-mid);
  }
  .caption {
    display: block;
    font: var(--font-footnote);
    color: var(--color-text-muted);
  }
</style>
