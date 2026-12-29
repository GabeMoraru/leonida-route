<!-- One chapter of the route: its ink band with the count, what happens, then each group as a section with its steps in
     play order. Opens scrolled to the current mission when the player is in this chapter. A section already finished
     starts folded to its heading. A chapter behind the player can be ticked off in one tap. -->
<script lang="ts">
  import {centerInScroller} from '../parts/centerInScroller.ts';
  import {chapterInk} from '../parts/chapterInk.ts';
  import {navigator} from '../../app/navigation.svelte.ts';
  import {currentStoryStep, progressDocument, tickOffPlayed} from '../../app/progress.svelte.ts';
  import {pulse, reveal as revealList, rise} from '../../kit/transitions.ts';
  import {untrack} from 'svelte';
  import Screen from '../../kit/ui/Screen.svelte';
  import {CHAPTERS, STEPS, groupNameBeside, stepsOfChapter} from '../../model/guide.ts';
  import {countDone} from '../../model/story.ts';
  import {storyChapterByNumber} from '../../model/storyArc.ts';
  import {toBullets} from '../../model/text.ts';
  import Icon from '../parts/Icon.svelte';
  import {glideOnReflow} from '../parts/glideOnReflow.ts';
  import {unfold} from '../parts/unfold.ts';
  import Rich from '../parts/Rich.svelte';
  import StepRow from '../parts/StepRow.svelte';

  let {chapterKey}: {chapterKey: string} = $props();
  const chapter = $derived(CHAPTERS.find((each) => each.key === chapterKey) ?? CHAPTERS[0]);
  const ink = $derived(chapterInk(chapter.number));
  const sections = $derived(
    chapter.groups.map((group) => {
      const steps = STEPS.filter((step) => step.g === group.id);
      return {group, steps, ...countDone(progressDocument.value, steps)};
    }),
  );
  const story = $derived(chapter.number == null ? null : storyChapterByNumber(chapter.number));
  const passed = $derived(
    chapter.number != null && chapter.number < (currentStoryStep().chapter ?? 0) && chapter.number !== 99,
  );

  const chapterCount = $derived(countDone(progressDocument.value, stepsOfChapter(chapter)));
  const openSteps = $derived(stepsOfChapter(chapter).filter((step) => !(step.id in progressDocument.value.done)));
  const openMissions = $derived(openSteps.filter((step) => step.type === 'story'));
  let undoTickOff = $state<(() => void) | null>(null);
  const tickOff = (steps: typeof openSteps) => (undoTickOff = tickOffPlayed(steps));

  // folded from the start, never under the thumb that ticks the last step off
  const folded = $state(
    Object.fromEntries(untrack(() => sections.map(({group, done, total}) => [group.id, done === total]))),
  );

  /** brings the current mission's row into view on open (only then: marking it done must not scroll the list) */
  function scrollToCurrent(list: HTMLElement) {
    const currentStepId = untrack(() => currentStoryStep().id);
    centerInScroller(list.querySelector(`[data-step="${CSS.escape(currentStepId)}"]`));
  }
</script>

<Screen id="chapter" title={chapter.title} largeTitle onback={() => navigator.pop()}>
  <div class="column" style:--ink={ink} {@attach glideOnReflow}>
    <div class="band guilloche">
      <span class="tally">
        <span class="serial big" {@attach pulse(chapterCount.done)}>{chapterCount.done}</span><span class="serial of">
          /{chapterCount.total}
        </span>
        steps
      </span>
      <span
        class="meter"
        style:--meter-ink="var(--ink)"
        style:--fraction={chapterCount.done / (chapterCount.total || 1)}
        aria-hidden="true"
      >
        <span></span>
      </span>
    </div>
    {#if story}
      <ul class="bullets recap">
        {#each toBullets(story.recap).items as line (line)}
          <li><Rich text={line} ownerId="chapter-{chapter.key}" emphasis={false} /></li>
        {/each}
      </ul>
    {/if}
    {#if passed && (openSteps.length || undoTickOff)}
      <div class="played" role="status">
        {#if undoTickOff}
          <p in:rise={{y: 6}}>Ticked off.</p>
          <button
            class="linkButton"
            id="undoTickOff"
            in:rise={{y: 6}}
            onclick={() => {
              undoTickOff?.();
              undoTickOff = null;
            }}
          >
            Undo
          </button>
        {:else}
          <p in:rise={{y: 6}}>You're past this chapter. Tick off what you played:</p>
          <div class="playedActions" in:rise={{y: 6}}>
            {#if openMissions.length}
              <button
                class="button"
                id="tickOffMissions"
                {@attach pulse(openMissions.length)}
                onclick={() => tickOff(openMissions)}
              >
                {openMissions.length} mission{openMissions.length === 1 ? '' : 's'}
              </button>
            {/if}
            {#if openSteps.length > openMissions.length}
              <button
                class="button"
                id="tickOffAll"
                {@attach pulse(openSteps.length)}
                onclick={() => tickOff(openSteps)}
              >
                All {openSteps.length} steps
              </button>
            {/if}
          </div>
        {/if}
      </div>
    {/if}

    <div class="sections" {@attach scrollToCurrent}>
      {#each sections as { group, steps, done, total } (group.id)}
        {const name = $derived(groupNameBeside(group, chapter.title))}
        <section class="section" {@attach glideOnReflow}>
          {#if done === total}
            <h2 class="foldLabel" in:rise={{y: 6}}>
              <button aria-expanded={!folded[group.id]} onclick={() => (folded[group.id] = !folded[group.id])}>
                <span class="tick"><Icon name="check" /></span>{name ?? group.name}
                <span class="count serial">{done}/{total}</span>
                <span class={['turn', !folded[group.id] && 'open']}><Icon name="chevronDown" /></span>
              </button>
            </h2>
          {:else if name}
            <h2 class="sectionLabel">{name} <span class="count" {@attach pulse(done)}>{done}/{total}</span></h2>
          {/if}
          {#if done < total || !folded[group.id]}
            <div class="body" in:unfold out:unfold>
              {#if group.note}<p class={['note', !name && 'unheaded']}>{group.note}</p>{/if}
              <div class="rows ticket" {@attach revealList} {@attach glideOnReflow}>
                {#each steps as step (step.id)}
                  <div class="rowWrap"><StepRow {step} number={step.index + 1} /></div>
                {/each}
              </div>
            </div>
          {/if}
        </section>
      {/each}
    </div>
  </div>
</Screen>

<style>
  .band {
    display: grid;
    grid-template-columns: auto 1fr;
    align-items: center;
    gap: var(--space-4);
    margin: 0 calc(var(--page-gutter) * -1) var(--space-4);
    padding: var(--space-3) var(--page-gutter);
  }
  .tally {
    font: var(--font-callout);
    white-space: nowrap;
  }
  .big {
    display: inline-block;
    font: 900 var(--font-size-display-3xl) / 1 var(--font-family-display);
  }
  .of {
    color: var(--color-text-muted);
  }
  .band .meter {
    background: color-mix(in srgb, var(--color-background) 70%, transparent);
  }
  .recap {
    gap: var(--space-1);
  }
  .recap > li {
    color: var(--color-text-muted);
  }
  .played {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2) var(--space-3);
    min-height: 88px;
    margin-top: var(--space-4);
    font: var(--font-callout);
    color: var(--color-text-muted);
  }
  .played p {
    margin: 0;
  }
  .playedActions {
    display: flex;
    flex: 1 1 100%;
    gap: var(--space-2);
  }
  .playedActions .button {
    flex: 1;
  }
  .section {
    position: relative;
  }
  /* a finished section: its heading is the whole row, and opens it again */
  .foldLabel {
    margin: var(--space-3) 0 0;
  }
  .foldLabel button {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    width: 100%;
    min-height: 48px;
    padding: 0 var(--space-3) 0 var(--space-4);
    border: 0;
    border-radius: var(--radius-medium);
    background: var(--color-surface);
    font: var(--font-callout);
    color: var(--color-text-muted);
    text-align: left;
  }
  .foldLabel button:active {
    background: var(--color-surface-pressed);
  }
  .foldLabel + .body {
    padding-top: var(--space-2);
  }
  .foldLabel .count {
    margin-left: auto;
  }
  .foldLabel .tick {
    display: grid;
    color: var(--color-success);
  }
  .foldLabel :global(svg) {
    width: 18px;
    height: 18px;
  }
  .turn {
    display: grid;
    transition: transform var(--duration-base) var(--ease-out);
  }
  .turn.open {
    transform: rotate(180deg);
  }
  .note {
    margin: calc(var(--space-1) * -1) 0 var(--space-2);
    font: var(--font-footnote);
    color: var(--color-text-muted);
  }
  .note.unheaded {
    margin-top: var(--space-4);
  }
  .rows {
    border-radius: var(--radius-large);
  }
  .rowWrap + .rowWrap {
    box-shadow: inset 0 0.5px 0 var(--color-line);
  }
</style>
