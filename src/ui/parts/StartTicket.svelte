<!-- The first launch: before the book opens on its first ticket it asks where the player is in the story (a friend may
     join at Chapter 3), and lets them rub one patch of real foil, so the shield explains itself. Any answer counts as
     use, so it is asked once. -->
<script lang="ts">
  import {setStoryStep} from '../../app/progress.svelte.ts';
  import {FIRST_STORY_STEP} from '../../model/story.ts';
  import {STEPS} from '../../model/guide.ts';
  import {rise} from '../../kit/transitions.ts';
  import {openStoryPicker} from '../sheets/index.ts';
  import Foil from './Foil.svelte';
  import {chapterInk} from './chapterInk.ts';
</script>

<article class="ticket stubTicket start" style:--ink={chapterInk(0)} out:rise>
  <div class="ticketBody">
    <header class="ticketBand guilloche">
      <span class="serial">Every mission, in order</span>
      <span class="serial">{STEPS.length} tickets</span>
    </header>
    <div class="words">
      <h2>Where are you in the story?</h2>
      <p>Story outcomes stay under foil: <Foil text="rub it off" spoilerKey="start:sample" /></p>
    </div>
  </div>
  <div class="ticketStub">
    <button class="button primary" id="startAtTheBeginning" onclick={() => setStoryStep(FIRST_STORY_STEP.id)}>
      Just starting
    </button>
    <button class="button" id="startMidStory" onclick={openStoryPicker}>Pick my mission</button>
  </div>
</article>

<style>
  .start {
    margin-bottom: var(--space-3);
  }
  .words {
    display: grid;
    gap: var(--space-2);
    padding: var(--space-4) var(--space-4) var(--space-5);
  }
  h2 {
    margin: 0;
    font: var(--font-ticket);
    letter-spacing: var(--tracking-display);
    text-transform: uppercase;
    text-wrap: balance;
  }
  p {
    margin: 0;
    font: var(--font-callout);
    color: var(--color-text-muted);
  }
  .ticketStub {
    display: grid;
    gap: var(--space-2);
  }
</style>
