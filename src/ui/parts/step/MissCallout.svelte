<!-- What becomes missable and when, in coral: the most important thing on a step after its ticket, loud only once the
     deadline is close (a few story missions away, or a timed one playable now). The state line says where the player stands (done, past it, grab it now, or which mission closes it and how far away that is). -->
<script lang="ts">
  import {openStep} from '../../../app/navigation.svelte.ts';
  import {progressDocument} from '../../../app/progress.svelte.ts';
  import {isTimed, shortTitle, type Step} from '../../../model/guide.ts';
  import {rise} from '../../../kit/transitions.ts';
  import {DEADLINE_IS_CLOSE_AT, isAvailable, missStateOf, storyStepsUntil} from '../../../model/story.ts';
  import {maskSpoilers} from '../../../model/text.ts';
  import Icon from '../Icon.svelte';
  import Rich from '../Rich.svelte';
  import WarningStub from './WarningStub.svelte';

  let {step}: {step: Step} = $props();
  const miss = $derived(missStateOf(progressDocument.value, step));
  const loud = $derived(
    (miss?.kind === 'this-mission' && storyStepsUntil(progressDocument.value, step) <= DEADLINE_IS_CLOSE_AT) ||
      (miss?.kind === 'closes' &&
        (miss.storyStepsAway <= DEADLINE_IS_CLOSE_AT || (isTimed(step) && isAvailable(progressDocument.value, step)))),
  );
</script>

{#if miss && step.miss}
  <div class="missCallout">
    <WarningStub
      label={isTimed(step) ? 'Timed · missable' : 'Missable'}
      icon={isTimed(step) ? 'clock' : 'warning'}
      note={miss.kind === 'closes' && miss.soon ? 'Before the next point of no return' : undefined}
      ink={miss.kind === 'done' ? 'safe' : miss.kind === 'missed' ? 'gone' : 'missable'}
      {loud}
    >
      <p class="text"><Rich text={step.miss} ownerId={step.id} /></p>
      {#if miss.kind === 'done'}
        <p in:rise={{y: 6}} class="state"><Icon name="check" />Done: nothing to worry about.</p>
      {:else if miss.kind === 'missed'}
        <p in:rise={{y: 6}} class="state">
          You're past {maskSpoilers(shortTitle(miss.closer), miss.closer.id)}: this has probably closed.
        </p>
      {:else if miss.kind === 'this-mission'}
        <p in:rise={{y: 6}} class="state strong">Grab it during this mission.</p>
      {:else if miss.kind === 'closes'}
        <button in:rise={{y: 6}} class="closer" onclick={() => openStep(miss.closer.id)}>
          <span class="closerTitle">Closes at {maskSpoilers(shortTitle(miss.closer), miss.closer.id)}</span>
          <span class="distance serial">
            {miss.storyStepsAway
              ? `${miss.storyStepsAway} story mission${miss.storyStepsAway > 1 ? 's' : ''} away`
              : "that's your current mission"}
          </span>
          <Icon name="chevron" />
        </button>
      {/if}
    </WarningStub>
  </div>
{/if}

<style>
  .missCallout {
    margin-top: var(--space-4);
  }
  .text {
    margin: 0;
    font: var(--font-callout);
    line-height: 1.45;
    color: var(--color-text);
  }
  .state {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: var(--space-2) 0 0;
    font: var(--font-footnote);
    color: var(--color-text-muted);
  }
  .state.strong {
    font-weight: 650;
    color: var(--warning-ink);
  }
  .state :global(svg) {
    width: 16px;
    height: 16px;
    color: var(--color-success);
  }
  .closer {
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: center;
    column-gap: var(--space-2);
    width: 100%;
    min-height: 52px;
    margin-top: var(--space-3);
    padding: var(--space-2) var(--space-3);
    border: 0;
    border-radius: var(--radius-medium);
    background: color-mix(in srgb, var(--color-background) 45%, transparent);
    text-align: left;
    transition: background-color var(--duration-fast) var(--ease-out);
  }
  .closer:active {
    background: color-mix(in srgb, var(--color-background) 70%, transparent);
  }
  .closerTitle {
    grid-column: 1;
    font: var(--font-headline);
    color: var(--color-text);
  }
  .distance {
    grid-column: 1;
    margin-top: 2px;
    font-size: var(--font-size-footnote);
    color: var(--warning-ink);
  }
  .closer :global(svg) {
    grid-column: 2;
    grid-row: 1 / span 3;
    width: 16px;
    height: 16px;
    color: var(--color-text-faint);
  }
</style>
