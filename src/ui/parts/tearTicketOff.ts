/* The Up next ticket torn out of its book: the stub rips along its holes from the left, hangs by its last fibres and
   falls; paper flecks burst from each hole as it lets go; the body lifts off the top, and the next ticket is already
   lying underneath. Transforms and opacity only, so it holds 60 fps on a phone. Never called under reduced motion. An
   Undo part-way brings the same ticket back: UpNextTicket.svelte cancels these animations and it is whole again. */
import {DURATION, EASE} from '../../kit/motion.ts';

export const TEAR_MS = 520;
const FLECKS = 18;
/** the share of the tear by which the rip has run from the left end of the seam to the right */
const RIPPED_AT = 0.4;

export function tearTicketOff(ticket: HTMLElement) {
  const body = ticket.querySelector<HTMLElement>('.ticketBody')!;
  const stub = ticket.querySelector<HTMLElement>('.ticketStub')!;
  stub.style.transformOrigin = '100% 0';
  stub.animate(
    [
      {transform: 'none', opacity: 1, easing: EASE.out},
      {transform: 'translateY(4px) rotate(-5deg)', opacity: 1, offset: RIPPED_AT, easing: EASE.in},
      {opacity: 1, offset: 0.8},
      {transform: 'translate(-18px, 190px) rotate(-19deg)', opacity: 0},
    ],
    {duration: TEAR_MS, fill: 'forwards'},
  );
  body.animate(
    [
      {transform: 'none', opacity: 1},
      {transform: 'translateY(-3px) rotate(0.6deg)', opacity: 1, offset: RIPPED_AT, easing: EASE.in},
      {opacity: 1, offset: 0.85},
      {transform: 'translateY(-105%) rotate(-5deg)', opacity: 0},
    ],
    {duration: TEAR_MS, fill: 'forwards'},
  );
  burstFlecks(ticket, stub.offsetTop);
}

/** bits of paper thrown from the holes, one after another as the rip passes them */
function burstFlecks(ticket: HTMLElement, seamTop: number): void {
  for (let index = 0; index < FLECKS; index++) {
    const along = (index + Math.random()) / FLECKS;
    const fleck = document.createElement('span');
    fleck.className = 'fleck';
    fleck.setAttribute('aria-hidden', 'true');
    fleck.style.left = `${along * 100}%`;
    fleck.style.top = `${seamTop}px`;
    ticket.append(fleck);
    const drift = (Math.random() - 0.35) * 70,
      hop = 14 + Math.random() * 30,
      turn = (Math.random() - 0.5) * 720;
    const fall = fleck.animate(
      [
        {transform: 'none', opacity: 1, easing: EASE.out},
        {
          transform: `translate(${drift * 0.6}px, ${-hop}px) rotate(${turn / 2}deg)`,
          opacity: 1,
          offset: 0.4,
          easing: EASE.in,
        },
        {transform: `translate(${drift}px, ${60 + hop}px) rotate(${turn}deg)`, opacity: 0},
      ],
      {duration: DURATION.slow, delay: along * TEAR_MS * RIPPED_AT, fill: 'backwards'},
    );
    const sweepUp = () => fleck.remove();
    fall.finished.then(sweepUp, sweepUp);
  }
}
