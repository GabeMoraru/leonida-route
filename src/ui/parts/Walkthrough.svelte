<!-- For whoever is stuck: one quiet row that unfolds the YouTube walkthrough of a step or collectible set, or searches
     YouTube when it has none (`searchFor`). Inside, in-game stills of the video. The first still plays it
     from the start; each later one from its own moment. A story mission's later stills wait under foil to rub off
     (`coverLaterStills`), remembered like any scratched foil. Stills and player need a connection: a still that can't
     load leaves a printed plate, which still plays. -->
<script lang="ts">
  import {isRevealed, reveal} from '../../app/progress.svelte.ts';
  import {haptic} from '../../kit/haptics.ts';
  import {reducedMotion} from '../../kit/motion.ts';
  import {rise} from '../../kit/transitions.ts';
  import {addReloadGuard} from '../../kit/update.ts';
  import {clockTime, secondsAtStill, stillUrl, videosFor, type WalkthroughVideo} from '../../model/videos.ts';
  import Icon from './Icon.svelte';
  import {createFoilScratch} from './foilScratch.ts';
  import {glideOnReflow} from './glideOnReflow.ts';
  import {unfold} from './unfold.ts';

  let {
    id,
    coverLaterStills = false,
    searchFor,
  }: {
    id: string;
    coverLaterStills?: boolean;
    /** the title to search for without a video */ searchFor?: string;
  } = $props();
  let open = $state(false);
  const searchUrl = $derived(
    'https://www.youtube.com/results?search_query=' +
      encodeURIComponent('GTA 6 ' + searchFor?.replace(/[⏳:→·]/g, ' ').replace(/\s+/g, ' ')),
  );
  const videos = $derived(videosFor(id));
  // each video under its own foil: a step of several missions never shows the next one's scenes (`id:stills` is an
  // older save's key for them all)
  const coverKeyOf = (video: WalkthroughVideo) => `${id}:stills:${video.id}`;
  const isCovered = (video: WalkthroughVideo) =>
    coverLaterStills && !isRevealed(id + ':stills') && !isRevealed(coverKeyOf(video));
  const laterStillsOf = (video: WalkthroughVideo) =>
    ([2, 3] as const).map((still) => ({still, from: secondsAtStill(video, still)}));
  let playing = $state.raw<{video: WalkthroughVideo; from: number} | null>(null);

  /** the stills that could not load (no connection, or taken down) */
  let missingStills = $state<Record<string, true>>({});

  /** revealed from the keyboard: the focus moves on to the first still that was under the foil */
  let revealedByKeyboard = false;
  const foilOver = (video: WalkthroughVideo) => (cover: HTMLElement) => {
    const scratch = createFoilScratch(cover, {
      onProgressTick: () => haptic(),
      onUncover: () => (cover.dataset.uncover = ''),
      onCleared: () => reveal(coverKeyOf(video)),
      reduced: reducedMotion.matches,
    });
    const onKeydown = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      revealedByKeyboard = true;
      scratch.sweep();
    };
    cover.addEventListener('keydown', onKeydown);
    return () => {
      cover.removeEventListener('keydown', onKeydown);
      scratch.dispose();
    };
  };
  function takeKeyboardFocus(laterStills: HTMLElement) {
    if (!revealedByKeyboard) return;
    revealedByKeyboard = false;
    laterStills.querySelector('button')?.focus({preventScroll: true});
  }

  function toggle() {
    open = !open;
    playing = null;
  }

  // taps inside the player never reach the app, which would take a watched video for an idle screen and reload
  $effect(() => {
    if (!playing) return;
    const remove = addReloadGuard(() => true);
    return () => void remove();
  });
</script>

{#snippet picture(video: WalkthroughVideo, still: 1 | 2 | 3)}
  {#if !missingStills[stillUrl(video, still)]}
    <img
      src={stillUrl(video, still)}
      alt=""
      loading="lazy"
      decoding="async"
      onerror={() => (missingStills[stillUrl(video, still)] = true)}
    />
  {/if}
{/snippet}

{#snippet laterStills(video: WalkthroughVideo)}
  {#each laterStillsOf(video) as { still, from } (still)}
    <button class="still guilloche" aria-label="Play from {clockTime(from)}" onclick={() => (playing = {video, from})}>
      {@render picture(video, still)}
      <span class="time">{clockTime(from)}</span>
    </button>
  {/each}
{/snippet}

{#if videos.length}
  <section class="walkthrough" {@attach glideOnReflow}>
    <button class="stuck" aria-expanded={open} onclick={toggle}>
      <Icon name="play" />Stuck? Watch it on video
      <span class="turn"><Icon name="chevronDown" /></span>
    </button>
    {#if open}
      <div class="videos" transition:unfold>
        {#each videos as video (video.id)}
          <figure>
            <div class="screen">
              {#if playing?.video === video}
                {#key playing.from}
                  <iframe
                    in:rise|global={{y: 0}}
                    src="https://www.youtube-nocookie.com/embed/{video.id}?autoplay=1&playsinline=1&rel=0&start={playing.from}"
                    title="Walkthrough by {video.by}"
                    allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
                    allowfullscreen
                  ></iframe>
                {/key}
              {:else}
                <button
                  class="still guilloche"
                  aria-label="Play the walkthrough{video.label ? `: ${video.label}` : ''}"
                  onclick={() => (playing = {video, from: 0})}
                >
                  {@render picture(video, 1)}
                  <span class="play"><Icon name="play" filled /></span>
                  <span class="time">{clockTime(video.seconds)}</span>
                </button>
              {/if}
            </div>
            {#if isCovered(video)}
              <div
                class="cover"
                role="button"
                tabindex="0"
                aria-label="Later scenes, hidden: they show how the mission goes. Scratch or press to see them"
                {@attach foilOver(video)}
              >
                <div class="later" inert>{@render laterStills(video)}</div>
                <span class="coverLabel" aria-hidden="true">Rub to see later scenes</span>
              </div>
            {:else}
              <div class="later" {@attach takeKeyboardFocus}>{@render laterStills(video)}</div>
            {/if}
            <figcaption>
              {#if video.label}<strong>{video.label}</strong>{/if}
              <a href="https://www.youtube.com/watch?v={video.id}" target="_blank" rel="noopener">
                {video.by} on YouTube<Icon name="external" />
              </a>
            </figcaption>
          </figure>
        {/each}
      </div>
    {/if}
  </section>
{:else if searchFor}
  <section class="walkthrough">
    <a class="stuck" href={searchUrl} target="_blank" rel="noopener">
      <Icon name="play" />Stuck? Search YouTube
      <span class="turn"><Icon name="external" /></span>
    </a>
  </section>
{/if}

<style>
  .walkthrough {
    position: relative;
    margin-top: var(--space-4);
  }
  /* quiet: the directions are the way to play it, this is the way out */
  .stuck {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    width: 100%;
    min-height: var(--tap-min);
    padding: 0;
    border: 0;
    font: var(--font-footnote);
    color: var(--color-text-muted);
    text-align: left;
    text-decoration: none;
    background: none;
  }
  .stuck:active {
    color: var(--color-text);
  }
  .stuck :global(svg) {
    width: 16px;
    height: 16px;
  }
  .turn {
    display: inline-grid;
    margin-left: auto;
    transition: transform var(--duration-base) var(--ease-out);
  }
  [aria-expanded='true'] .turn {
    transform: rotate(180deg);
  }
  figure {
    display: grid;
    gap: var(--space-2);
    margin: 0;
  }
  figure + figure {
    margin-top: var(--space-4);
  }
  .screen,
  .still {
    position: relative;
    aspect-ratio: 16 / 9;
    border-radius: var(--radius-medium);
    overflow: hidden;
  }
  .still {
    --ink: var(--color-text-faint);
    display: block;
    width: 100%;
    padding: 0;
    border: 0;
    color: var(--color-text);
  }
  img,
  iframe {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    border: 0;
    object-fit: cover;
  }
  .still:active img {
    opacity: 0.75;
  }
  .play {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    width: 60px;
    height: 60px;
    margin: auto;
    border-radius: 50%;
    /* a dark disc: yellow is Mark done's alone */
    color: var(--color-text);
    background: color-mix(in srgb, var(--color-background) 82%, transparent);
    box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--color-text) 60%, transparent);
  }
  .time {
    position: absolute;
    right: var(--space-2);
    bottom: var(--space-2);
    padding: 2px 6px;
    border-radius: var(--radius-xs);
    font: var(--font-caption);
    font-variant-numeric: tabular-nums;
    background: var(--color-background);
  }
  .later {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-2);
  }
  .cover {
    position: relative;
    border-radius: var(--radius-medium);
    /* flat silver until the canvas paints the foil */
    background: var(--foil-mid);
    overflow: clip;
  }
  .cover:global(.painted) {
    background: transparent;
  }
  .cover:not(:global(.painted)) .later {
    visibility: hidden;
  }
  .cover :global(canvas) {
    position: absolute;
    z-index: 1;
    /* sideways rubs scratch; a vertical drag still scrolls the page */
    touch-action: pan-y;
  }
  /* printed on the foil: gone with the first rub */
  .coverLabel {
    position: absolute;
    inset: 0;
    z-index: 2;
    display: grid;
    place-items: center;
    padding: var(--space-2);
    font: var(--font-serial);
    letter-spacing: var(--tracking-caps);
    text-align: center;
    text-transform: uppercase;
    color: var(--color-background);
    pointer-events: none;
    transition: opacity var(--duration-fast) var(--ease-out);
  }
  .cover:global([data-uncover]) .coverLabel {
    opacity: 0;
  }
  figcaption {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0 var(--space-3);
    font: var(--font-footnote);
  }
  figcaption a {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    min-height: var(--tap-min);
    color: var(--color-text-muted);
    text-underline-offset: 3px;
  }
  figcaption a :global(svg) {
    width: 16px;
    height: 16px;
  }
</style>
