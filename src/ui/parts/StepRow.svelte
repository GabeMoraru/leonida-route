<!-- One step in a list: a done check, then the title (opens the step) with who plays it and its missable state.
     Fixed furniture: check, number, title and player each keep their column in every row. Story missions print in full
     ink and side work in muted, so the spine of the route reads at a glance; what the story has passed prints faint. -->
<script lang="ts">
  import {currentStoryStep, isStepDone, progressDocument, toggleStepDone} from '../../app/progress.svelte.ts';
  import {popIn, popOut, pulse} from '../../kit/transitions.ts';
  import {WHO_CHIP, isTimed, shortTitle, type Step} from '../../model/guide.ts';
  import {isPassed, missStateOf} from '../../model/story.ts';
  import {maskSpoilers} from '../../model/text.ts';
  import Icon from './Icon.svelte';
  import Rich from './Rich.svelte';
  import {openStepFromTitle} from './transitionNames.ts';

  let {
    step,
    morph = true,
    number,
    showMissableTag = true,
  }: {
    step: Step;
    morph?: boolean;
    number?: number;
    /** off where the list itself is the missables (the Missables sheet): the tag would only repeat it */
    showMissableTag?: boolean;
  } = $props();
  const done = $derived(isStepDone(step.id));
  const here = $derived(currentStoryStep().id === step.id);
  const passed = $derived(!done && isPassed(progressDocument.value, step));
  const miss = $derived(missStateOf(progressDocument.value, step));
  /** the missable state worth a tag here, if any (a missable already done keeps its line: Safe) */
  const missTag = $derived(miss && (showMissableTag || miss.kind === 'missed' || done) ? miss.kind : null);
</script>

<div
  class={['stepRow', step.type, done && 'done', passed && 'passed', number != null && 'numbered']}
  data-step={step.id}
>
  <button
    class="check"
    aria-label="Done: {maskSpoilers(shortTitle(step), step.id)}"
    aria-pressed={done}
    onclick={() => toggleStepDone(step)}
  >
    <span class="box" {@attach pulse(done)}><svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg></span>
  </button>
  <button
    class="open"
    onclick={(event) => openStepFromTitle(morph ? event.currentTarget.querySelector('.title') : null, step.id)}
  >
    {#if number != null}<span class="serial number">{String(number).padStart(2, '0')}</span>{/if}
    <span class="title"><Rich text={step.t} ownerId={step.id} emphasis={false} /></span>
    {#if here || missTag || step.unv}
      <span class="meta">
        {#if here}<span class="tag hereTag" in:popIn out:popOut>You are here</span>{/if}
        {#if missTag}
          <span
            class={[
              'tag',
              missTag === 'done' ? 'done' : missTag !== 'missed' && 'missable',
              missTag === 'this-mission' && 'urgent',
            ]}
            {@attach pulse(missTag)}
          >
            {#if missTag === 'missed'}Missed{:else if missTag === 'done'}Safe{:else}<Icon
                name={isTimed(step) ? 'clock' : 'warning'}
              />{isTimed(step) ? 'Timed' : 'Missable'}{/if}
          </span>
        {/if}
        {#if step.unv}<span class="tag">Unverified</span>{/if}
      </span>
    {/if}
  </button>
  <span class={['who', step.who]}>{WHO_CHIP[step.who]}</span>
  <span class="chevron" aria-hidden="true"><Icon name="chevron" /></span>
</div>

<style>
  .stepRow {
    display: flex;
    /* everything lines up with the title's first line, so a tag that comes or goes moves nothing beside it */
    align-items: flex-start;
    min-height: 52px;
    padding-left: var(--space-1);
  }
  /* the 44px check, centered on the first line */
  .check {
    margin-top: var(--space-1);
  }
  .open {
    flex: 1;
    min-width: 0;
    min-height: 52px;
    display: grid;
    align-content: start;
    gap: 5px 0;
    padding: 15px var(--space-2) 13px 0;
    border: 0;
    background: transparent;
    text-align: left;
  }
  .numbered .open {
    grid-template-columns: 1.875rem minmax(0, 1fr);
  }
  .title {
    justify-self: start;
    font: var(--font-headline);
    color: var(--color-text-muted);
    transition: color var(--duration-base) var(--ease-out);
  }
  .story .title {
    color: var(--color-text);
  }
  .number {
    /* the title's line height, so both sit on the first line */
    line-height: 1.375rem;
    color: var(--color-text-faint);
  }
  .passed .title,
  .done .title {
    color: var(--color-text-faint);
  }
  .done .title {
    text-decoration: line-through;
    text-decoration-color: color-mix(in srgb, var(--color-success) 60%, transparent);
    text-decoration-thickness: 2px;
  }
  .meta {
    grid-column: -2 / -1;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }
  .who {
    flex: none;
    margin-top: 1rem;
    justify-content: center;
    width: 2.375rem;
    padding: 0;
    transition:
      color var(--duration-base) var(--ease-out),
      background-color var(--duration-base) var(--ease-out),
      box-shadow var(--duration-base) var(--ease-out);
  }
  /* behind the player: the chip keeps its place and its letter, not its ink */
  .passed .who,
  .done .who {
    color: var(--color-text-muted);
    background: none;
    box-shadow: inset 0 0 0 1px var(--color-line-strong);
  }
  .hereTag {
    color: var(--color-on-accent);
    background: var(--color-accent);
    box-shadow: none;
  }
  .chevron {
    display: grid;
    place-items: center;
    height: 52px;
    padding: 0 var(--space-3) 0 var(--space-2);
    color: var(--color-text-faint);
  }
  .chevron :global(svg) {
    width: 16px;
    height: 16px;
  }
  .open:active .title {
    color: var(--color-accent);
  }
</style>
