<!-- What the Up next ticket prints: the chapter band with its serial, then title, who, where and what closes, all one
     button into the step. UpNextTicket stamps it, tears it off and holds the actions. -->
<script lang="ts">
  import {
    STEPS,
    WHO_CHIP,
    areaNameOf,
    chapterOfGroup,
    groupNameBeside,
    isTimed,
    shortTitle,
    type Step,
  } from '../../model/guide.ts';
  import {missHeadline, type missStateOf} from '../../model/story.ts';
  import {toBullets} from '../../model/text.ts';
  import Icon from './Icon.svelte';
  import Rich from './Rich.svelte';
  import {openStepFromTitle} from './transitionNames.ts';

  let {step, miss}: {step: Step; miss: ReturnType<typeof missStateOf>} = $props();
  /** past this a title takes the smaller size: four lines of it still leave the action on an SE's first screen */
  const LONG_TITLE_LENGTH = 40;
  const chapter = $derived(chapterOfGroup(step.g));
  const groupName = $derived(groupNameBeside(step.group, chapter.title, shortTitle(step)));
  const firstStop = $derived(toBullets(step.where).items[0] ?? areaNameOf(step) ?? '');
</script>

<header class="ticketBand guilloche">
  <span class="bandText">
    <span class="chapter">{chapter.title}</span>
    <span class="groupName">Up next{groupName ? ' · ' + groupName : ''}</span>
  </span>
  <span class="serial">No. {String(step.index + 1).padStart(3, '0')}<span class="of">/{STEPS.length}</span></span>
</header>
<button class="body" onclick={(event) => openStepFromTitle(event.currentTarget.querySelector('.title'), step.id)}>
  <span class="heading">
    <h2 class={['title', step.t.length > LONG_TITLE_LENGTH && 'long']}>
      <Rich text={step.t} ownerId={step.id} emphasis={false} />
    </h2>
    <Icon name="chevron" />
  </span>
  <span class="facts">
    <span class={['who', step.who]}>{WHO_CHIP[step.who]}</span>
    {#if firstStop}<span class="where">
        <Icon name="pin" /><span class="whereText"><Rich text={firstStop} ownerId={step.id} /></span>
      </span>{/if}
  </span>
  {#if miss && miss.kind !== 'done' && miss.kind !== 'missed'}
    <span class="missLine">
      <Icon name={isTimed(step) ? 'clock' : 'warning'} />
      <span class="missText">
        {#if missHeadline(step)}<Rich text={missHeadline(step)} ownerId={step.id} />{:else}{miss.kind === 'this-mission'
            ? 'Missable during this mission'
            : 'Missable: do it now'}{/if}
      </span>
    </span>
  {/if}
</button>

<style>
  .chapter {
    font: var(--font-serial);
    letter-spacing: var(--tracking-caps);
    text-transform: uppercase;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .of {
    color: var(--color-text-muted);
  }
  .body {
    display: grid;
    gap: var(--space-2);
    width: 100%;
    padding: var(--space-4) var(--space-4) var(--space-3);
    border: 0;
    background: transparent;
    text-align: left;
  }
  .bandText {
    display: grid;
    gap: 3px;
    min-width: 0;
  }
  .groupName {
    font: var(--font-footnote);
    color: color-mix(in srgb, var(--color-text) 80%, var(--ink));
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  /* the whole body opens the step: the chevron says so, on the title's first line */
  .heading {
    display: flex;
    justify-content: space-between;
    gap: var(--space-3);
  }
  .heading > :global(svg) {
    flex: none;
    width: 20px;
    height: 20px;
    margin-top: 9px;
    color: var(--color-text-faint);
  }
  .title {
    margin: 0;
    font: var(--font-ticket);
    letter-spacing: var(--tracking-display);
    text-transform: uppercase;
    text-wrap: balance;
  }
  .title.long {
    font-size: var(--font-size-display-2xl);
  }
  .facts {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-width: 0;
    color: var(--color-text-muted);
    font: var(--font-callout);
  }
  .where {
    display: flex;
    align-items: flex-start;
    gap: 4px;
    min-width: 0;
  }
  /* two lines at most, cut at a word: the area name is never cut mid-word */
  .whereText {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    overflow: hidden;
  }
  .where :global(svg) {
    width: 16px;
    height: 16px;
    flex: none;
  }
  /* what closes, in its own words: one glance, two lines at most */
  .missLine {
    display: inline-flex;
    align-items: flex-start;
    gap: 6px;
    font: var(--font-headline);
    font-size: var(--font-size-callout);
    color: var(--color-missable);
  }
  .missLine :global(svg) {
    flex: none;
    width: 18px;
    height: 18px;
    margin-top: 1px;
  }
  .missText {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    overflow: hidden;
  }
</style>
