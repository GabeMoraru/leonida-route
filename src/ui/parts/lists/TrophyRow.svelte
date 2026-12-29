<!-- One trophy: an earned check, its name with a cup in tier ink, hidden/missable badges, and the description (a hidden
     trophy's whole description stays under foil). The name opens the rest: the tip, and the route steps that earn it as
     chips (✓ when done; tap opens the step), those still to do first and three at a time. Text inside the name's button
     is spoiler-masked (a Foil is a button and can't nest). It unfolds in columns with glideOnReflow (TrophiesScreen.svelte), so what is below slides. -->
<script lang="ts">
  import {openStep} from '../../../app/navigation.svelte.ts';
  import {isStepDone, progressDocument, toggleTrophy} from '../../../app/progress.svelte.ts';
  import {popIn, pulse} from '../../../kit/transitions.ts';
  import {shortTitle, STEP_BY_ID} from '../../../model/guide.ts';
  import {maskSpoilers} from '../../../model/text.ts';
  import type {Trophy} from '../../../model/types.ts';
  import Foil from '../Foil.svelte';
  import Icon from '../Icon.svelte';
  import Rich from '../Rich.svelte';
  import {unfold} from '../unfold.ts';
  import {trophyList} from './trophyList.svelte.ts';
  import {TIER_INK} from './tierInk.ts';

  let {trophy}: {trophy: Trophy} = $props();
  const earned = $derived(!!progressDocument.value.trophies[trophy.id]);
  const SHOWN_STEPS = 3;
  const expanded = $derived(!!trophyList.unfolded[trophy.id]);
  const allStepsShown = $derived(!!trophyList.allStepsShown[trophy.id]);
  function openStepFromList(stepId: string) {
    trophyList.waiting = true;
    openStep(stepId);
  }
  function toggleExpanded() {
    if (expanded) delete trophyList.unfolded[trophy.id];
    else trophyList.unfolded[trophy.id] = true;
  }
  const steps = $derived(
    trophy.steps
      .flatMap((stepId) => STEP_BY_ID.get(stepId) ?? [])
      .sort((a, b) => Number(isStepDone(a.id)) - Number(isStepDone(b.id))),
  );
  // "1 more" would take the room of the step itself
  const shownSteps = $derived(allStepsShown || steps.length <= SHOWN_STEPS + 1 ? steps : steps.slice(0, SHOWN_STEPS));
  const opens = $derived(steps.length > 0 || !!trophy.tip);
</script>

{#snippet name()}
  <span class="name">
    <span class="title"><Icon name="trophy" />{maskSpoilers(trophy.name, trophy.id)}</span>
    {#if trophy.missable}<span class="tag missable"><Icon name="warning" />Missable</span>{/if}
    {#if trophy.hidden}<span class="tag">Hidden</span>{/if}
  </span>
{/snippet}

<div class={['trophy', earned && 'earned']} data-trophy={trophy.id} style:--tier-ink={TIER_INK[trophy.tier]}>
  <button
    class="check"
    aria-label={earned ? `Mark ${trophy.name} not earned` : `Mark ${trophy.name} earned`}
    aria-pressed={earned}
    onclick={() => toggleTrophy(trophy.id)}
  >
    <span class="box" {@attach pulse(earned)}><svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg></span>
  </button>
  <div class="body">
    {#if opens}
      <button class="open" aria-expanded={expanded} onclick={toggleExpanded}>
        {@render name()}
        <span class="chevron" aria-hidden="true"><Icon name="chevronDown" /></span>
      </button>
    {:else}
      <div class="open">{@render name()}</div>
    {/if}
    {#if trophy.desc}
      <p class="desc">
        {#if trophy.hidden}<Foil text={trophy.desc} spoilerKey="trophy:{trophy.id}" />{:else}<Rich
            text={trophy.desc}
            ownerId={trophy.id}
          />{/if}
      </p>
    {/if}
    {#if opens && expanded}
      <div class="more" transition:unfold>
        {#if trophy.tip}<p class="tip"><Rich text={trophy.tip} ownerId={trophy.id} /></p>{/if}
        {#if steps.length}
          <div class="steps">
            {#each shownSteps as step (step.id)}
              <button
                class={['chip', isStepDone(step.id) && 'done']}
                in:popIn
                onclick={() => openStepFromList(step.id)}
              >
                {#if isStepDone(step.id)}<Icon name="check" />{/if}<span class="chipTitle">
                  {maskSpoilers(shortTitle(step), step.id)}
                </span>
              </button>
            {/each}
            {#if shownSteps.length < steps.length}
              <button class="chip moreSteps" onclick={() => (trophyList.allStepsShown[trophy.id] = true)}>
                {steps.length - shownSteps.length} more
              </button>
            {/if}
          </div>
        {/if}
      </div>
    {/if}
  </div>
</div>

<style>
  .trophy {
    display: flex;
    align-items: flex-start;
    padding: var(--space-1) var(--space-4) var(--space-3) var(--space-1);
  }
  .body {
    flex: 1;
    min-width: 0;
    display: grid;
    /* the column never grows to a long chip's text: the chip ellipsizes instead */
    grid-template-columns: minmax(0, 1fr);
  }
  /* the whole first line opens the row; its height puts the name level with the check */
  .open {
    display: flex;
    align-items: center;
    width: 100%;
    min-height: var(--tap-min);
    padding: var(--space-1) 0;
    border: 0;
    background: transparent;
    text-align: left;
  }
  .chevron {
    flex: none;
    margin-left: auto;
    padding-left: var(--space-2);
    color: var(--color-text-faint);
  }
  .chevron :global(svg) {
    display: block;
    width: 16px;
    height: 16px;
    transition: rotate var(--duration-base) var(--ease-out);
  }
  [aria-expanded='true'] .chevron :global(svg) {
    rotate: 180deg;
  }
  .more {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-2);
    padding-top: var(--space-2);
  }
  .name {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    font: var(--font-headline);
    color: var(--color-text);
    transition: color var(--duration-base) var(--ease-out);
  }
  .title {
    text-wrap: balance;
  }
  /* the cup rides the title's first line: a long name wraps under it instead of leaving it alone on a line */
  .title > :global(svg) {
    display: inline;
    width: 18px;
    height: 18px;
    margin-right: 6px;
    vertical-align: -3px;
    color: var(--tier-ink);
  }
  .earned .name,
  .earned .desc {
    color: var(--color-text-muted);
  }
  .earned .title > :global(svg) {
    fill: var(--tier-ink);
  }
  .desc,
  .tip {
    margin: 0;
    font: var(--font-callout);
    color: var(--color-text);
    transition: color var(--duration-base) var(--ease-out);
  }
  .tip {
    font: var(--font-footnote);
    color: var(--color-text-muted);
  }
  /* chips keep a 44px tap but print 32px tall, so a trophy with many steps stays a compact cloud */
  .steps {
    display: flex;
    flex-wrap: wrap;
    gap: 0 var(--space-2);
    margin: calc(var(--space-1) * -1) 0;
  }
  .chip {
    position: relative;
    isolation: isolate;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    max-width: 100%;
    min-height: var(--tap-min);
    padding: 0 var(--space-3);
    border: 0;
    font: var(--font-footnote);
    font-weight: 600;
    color: var(--color-text);
    background: transparent;
    transition: color var(--duration-base) var(--ease-out);
  }
  .chip::before {
    content: '';
    position: absolute;
    inset: 6px 0;
    z-index: -1;
    border-radius: var(--radius-small);
    background: var(--color-surface-raised);
    transition: background-color var(--duration-fast) var(--ease-out);
  }
  .chip:active::before {
    background: var(--color-surface-pressed);
  }
  .chip.moreSteps {
    color: var(--color-text-muted);
  }
  .chip.done {
    color: var(--color-success);
  }
  .chip :global(svg) {
    width: 14px;
    height: 14px;
    stroke-width: 3;
  }
  .chipTitle {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
