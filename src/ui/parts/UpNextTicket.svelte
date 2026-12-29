<!-- The ticket for the one thing to do next: chapter band, step number, title, who and where, and the main action.
     Marking it done slams a DONE stamp onto the ticket, tears it off along its perforation, and the next ticket rises
     into the same place (the torn one leaves the flow, so what follows slides only by the difference in height). -->
<script lang="ts">
  import {chapterInk} from './chapterInk.ts';
  import {progressDocument, setStepDone} from '../../app/progress.svelte.ts';
  import {haptic} from '../../kit/haptics.ts';
  import {arrive, DURATION, EASE, reducedMotion} from '../../kit/motion.ts';
  import {tick} from 'svelte';
  import type {TransitionConfig} from 'svelte/transition';
  import {chapterOfGroup, type Step} from '../../model/guide.ts';
  import {missStateOf, openMissablesBefore} from '../../model/story.ts';
  import TearStrip from './TearStrip.svelte';
  import UpNextFace from './UpNextFace.svelte';
  import Icon from './Icon.svelte';
  import {stampLands} from './stampLands.ts';
  import {openStepFromTitle, takeKeepGoingName} from './transitionNames.ts';

  let {step, onstamped}: {step: Step; /** the ticket just torn off, marked done */ onstamped: (step: Step) => void} =
    $props();
  const chapter = $derived(chapterOfGroup(step.g));
  const miss = $derived(missStateOf(progressDocument.value, step));
  // a point of no return with missables still open: Mark done is torn off, not tapped
  const stillOpenBefore = $derived(openMissablesBefore(progressDocument.value, step).length);
  let stack: HTMLElement;
  let stamping = false;
  // Mark done taps that land while a stamp is still flying: each stamps the next ticket in turn
  let queuedStamps = 0;
  // the first ticket arrives with its screen; each one after rises into the place of the one torn off
  let firstTicketShown = false;

  // the ticket rising into place, if one is: a queued stamp waits for it to land
  let arrival: Animation | undefined;

  const currentTicket = () => stack.querySelector<HTMLElement>('.upNext:not([inert])');

  // a ticket brought back by Undo while it was tearing off is the same element, still stamped: clean it
  $effect(() => {
    void step.id;
    for (const stamp of currentTicket()?.querySelector('.stamp')?.getAnimations() ?? []) stamp.cancel();
  });

  /** the stamp slams down, the ticket takes the hit and, as it settles, tears off for the next one (about 0.5 s) */
  async function stampDone() {
    if (stamping) return void queuedStamps++;
    stamping = true;
    haptic();
    const ticket = currentTicket()!;
    await stampLands(ticket.querySelector('.stamp')!, ticket, -12);
    arrival = undefined;
    const stamped = step;
    setStepDone(stamped, true);
    onstamped(stamped);
    stamping = false;
    if (queuedStamps === 0) return;
    queuedStamps--;
    await tick();
    // set by the next ticket's riseIntoPlace during the tick
    await (arrival as Animation | undefined)?.finished;
    if (currentTicket()) void stampDone();
  }

  /** a ticket after the first rises into place; under reduced motion it fades up from 0.3 */
  const riseIntoPlace = (ticket: HTMLElement) => {
    if (firstTicketShown)
      arrival = arrive(
        ticket,
        [
          {opacity: 0, transform: 'translateY(36px)'},
          {opacity: 1, transform: 'none'},
        ],
        {
          duration: DURATION.base,
          easing: EASE.out,
        },
      );
    firstTicketShown = true;
  };

  /** exit: the ticket tears off upward along its perforation, out of the stack's flow (the next one takes its place
      at once, so what follows slides by the difference in height only: .upNext[inert]); under reduced motion it goes
      at once */
  const tearAway = (_ticket: Element): TransitionConfig => {
    if (reducedMotion.matches) return {duration: 0};
    return {
      duration: DURATION.base,
      easing: (t) => t * t,
      css: (_t, u) =>
        `opacity:${1 - u ** 3};transform:translateY(${-46 * u}px) rotate(${-4 * u}deg);transform-origin:0 0;filter:blur(${u * 2}px)`,
    };
  };
</script>

<div class="stack" bind:this={stack}>
  {#key step.id}
    <article
      class="ticket upNext"
      style:--ink={chapterInk(chapter.number)}
      data-step={step.id}
      {@attach riseIntoPlace}
      {@attach takeKeepGoingName}
      out:tearAway
    >
      <span class="stamp stampInk" aria-hidden="true">Done</span>
      <UpNextFace {step} {miss} />
      <div class="actions">
        {#if stillOpenBefore}
          <TearStrip id="markUpNextDone" openCount={stillOpenBefore} onTorn={stampDone} />
        {:else}
          <button class="button primary markDone" id="markUpNextDone" onclick={stampDone}>
            <Icon name="check" />Mark done
          </button>
        {/if}
        <button
          class="button details"
          id="openUpNext"
          aria-label="Open step"
          onclick={(event) =>
            openStepFromTitle(event.currentTarget.closest('.upNext')?.querySelector('.title'), step.id)}
        >
          <Icon name="chevron" />
        </button>
      </div>
    </article>
  {/key}
</div>

<style>
  .stack {
    position: relative;
    display: grid;
    margin-bottom: var(--space-3);
  }
  .upNext {
    grid-area: 1 / 1;
  }
  /* torn off (Svelte makes a leaving element inert): out of the flow, over the next ticket rising underneath. Not an
     inline style: an Undo during the tear brings this same element back, and it must take its place again */
  .upNext:global([inert]) {
    position: absolute;
    inset: 0 0 auto;
    z-index: 2;
  }
  /* a rubber stamp in lime ink: double rule, a little worn */
  .stamp {
    position: absolute;
    right: var(--space-4);
    top: 52px;
    z-index: 2;
    padding: 4px 14px;
    font-size: var(--font-size-display-2xl);
    line-height: 1;
    opacity: 0;
    pointer-events: none;
    mask-image: repeating-radial-gradient(circle at 30% 40%, black 0 2px, rgb(0 0 0 / 0.78) 2px 3px);
  }
  .actions {
    display: flex;
    gap: var(--space-2);
    padding: 0 var(--space-4) var(--space-4);
  }
  .markDone {
    flex: 1;
  }
  .details {
    width: 56px;
    padding: 0;
  }
</style>
