<!-- The last ticket in the book, once every step is done: the count, the stamp, the day it happened, and the one thing
     that may still be open (trophies). -->
<script lang="ts">
  import {navigator} from '../../app/navigation.svelte.ts';
  import {progressDocument} from '../../app/progress.svelte.ts';
  import {STEPS, TROPHIES} from '../../model/guide.ts';
  import Icon from './Icon.svelte';
  import {chapterInk} from './chapterInk.ts';

  const finishedAt = $derived(Math.max(0, ...Object.values(progressDocument.value.done)));
  const stepsDone = $derived(Object.keys(progressDocument.value.done).length);
  const earned = $derived(Object.keys(progressDocument.value.trophies).length);
</script>

<article class="ticket stubTicket finished" style:--ink={chapterInk(null)}>
  <div class="ticketBody">
    <header class="ticketBand guilloche">
      <span class="serial">Route complete</span>
      <!-- marks without a time (ticked off afterwards, imported) are no date -->
      {#if finishedAt > 1}<span class="serial">
          {new Date(finishedAt).toLocaleDateString(undefined, {day: 'numeric', month: 'short', year: 'numeric'})}
        </span>{/if}
    </header>
    <div class="words">
      <h2>Leonida<br />is yours</h2>
      <p><span class="serial">{stepsDone}/{STEPS.length}</span> steps done</p>
      <span class="stamp stampInk" aria-hidden="true">Complete</span>
    </div>
  </div>
  <div class="ticketStub">
    <button class="button" id="openTrophies" onclick={() => navigator.push({screen: 'trophies'})}>
      <Icon name="trophy" />Trophies <span class="serial">{earned}/{TROPHIES.length}</span>
    </button>
  </div>
</article>

<style>
  .finished {
    margin-bottom: var(--space-6);
  }
  .words {
    position: relative;
    padding: var(--space-5) var(--space-4);
  }
  h2 {
    margin: 0 0 var(--space-2);
    font: 900 var(--font-size-display-4xl) / 0.92 var(--font-family-display);
    text-transform: uppercase;
  }
  p {
    margin: 0;
    font: var(--font-callout);
    color: var(--color-text-muted);
  }
  p .serial {
    color: var(--color-text);
  }
  .stamp {
    position: absolute;
    right: var(--space-4);
    bottom: var(--space-5);
    padding: 2px 10px;
    font-size: var(--font-size-display-xl);
    line-height: 1.1;
    transform: rotate(-9deg);
  }
  .ticketStub {
    display: grid;
  }
</style>
