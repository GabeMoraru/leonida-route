<!-- The ticket for the one thing to do next: chapter band, step number, title, who and where, and the main action.
     Marking it done slams a DONE stamp onto the ticket and tears it out along its perforation (tearTicketOff.ts), and
     the next ticket is lying underneath (the torn one leaves the flow, so what follows slides only by the difference in
     height). -->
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
  import {tearTicketOff, TEAR_MS} from './tearTicketOff.ts';
  import {takeKeepGoingName} from './transitionNames.ts';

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

  // the ticket settling into place, if one is: a queued stamp waits for it to land
  let arrival: Animation | undefined;

  const currentTicket = () => stack.querySelector<HTMLElement>('.upNext:not([inert])');

  // a ticket brought back while it was tearing off (Undo) is the same element, still stamped and in pieces: mend it
  $effect(() => {
    void step.id;
    for (const piece of currentTicket()?.querySelectorAll('.stamp, .ticketBody, .ticketStub, .fleck') ?? [])
      for (const animation of piece.getAnimations()) animation.cancel();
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
    // set by the next ticket's settleIntoPlace during the tick
    await (arrival as Animation | undefined)?.finished;
    if (currentTicket()) void stampDone();
  }

  /** a ticket after the first was lying under the one torn off: it settles up into place */
  const settleIntoPlace = (ticket: HTMLElement) => {
    if (firstTicketShown)
      arrival = arrive(ticket, [{transform: 'translateY(8px) scale(0.965)'}, {transform: 'none'}], {
        duration: DURATION.slow,
        easing: EASE.out,
      });
    firstTicketShown = true;
  };

  /** exit: the ticket is torn out of the book, out of the stack's flow (the next one takes its place at once, so what
      follows slides by the difference in height only: .upNext[inert]); under reduced motion it goes at once */
  const tearAway = (ticket: Element): TransitionConfig => {
    if (reducedMotion.matches) return {duration: 0};
    tearTicketOff(ticket as HTMLElement);
    // the ticket itself only waits for its pieces, on the same clock as they fly (a real animation, not a timer)
    return {duration: TEAR_MS, css: () => 'pointer-events:none'};
  };
</script>

<div class="stack" bind:this={stack}>
  {#key step.id}
    <article
      class="ticket stubTicket upNext"
      style:--ink={chapterInk(chapter.number)}
      data-step={step.id}
      {@attach settleIntoPlace}
      {@attach takeKeepGoingName}
      out:tearAway
    >
      <div class="ticketBody">
        <UpNextFace {step} {miss} />
        <span class="stamp stampInk" aria-hidden="true">Done</span>
      </div>
      <div class="ticketStub actions">
        {#if stillOpenBefore}
          <TearStrip id="markUpNextDone" openCount={stillOpenBefore} onTorn={stampDone} />
        {:else}
          <button class="button primary markDone" id="markUpNextDone" onclick={stampDone}>
            <Icon name="check" />Mark done
          </button>
        {/if}
      </div>
    </article>
  {/key}
</div>

<style>
  .stack {
    position: relative;
    display: grid;
    margin-bottom: calc(var(--space-3) + 6px);
  }
  .upNext {
    grid-area: 1 / 1;
  }
  /* torn off (Svelte makes a leaving element inert): out of the flow, over the next ticket lying underneath. Not an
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
  .ticketBody {
    position: relative;
  }
  .actions {
    display: grid;
  }
  /* the next tickets in the book, showing under this one's foot */
  .stack::before {
    content: '';
    position: absolute;
    inset: auto var(--space-2) -6px;
    height: 24px;
    border-radius: 0 0 var(--radius-large) var(--radius-large);
    background: var(--color-surface-raised);
  }
  /* paper thrown from the holes (tearTicketOff.ts) */
  .upNext :global(.fleck) {
    position: absolute;
    z-index: 3;
    width: 5px;
    height: 4px;
    border-radius: var(--radius-2xs);
    background: var(--color-text);
    pointer-events: none;
  }
</style>
