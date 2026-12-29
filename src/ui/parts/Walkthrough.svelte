<!-- In-game stills of a step or collectible set and the YouTube walkthrough they come from. The first still plays it
     from the start; each later one from its own moment. A story mission's later stills stay covered until tapped
     (`coverLaterStills`), remembered like scratched foil. Stills and player need a connection; the rest stays put. -->
<script lang="ts">
  import {isRevealed, reveal} from '../../app/progress.svelte.ts';
  import {rise} from '../../kit/transitions.ts';
  import {addReloadGuard} from '../../kit/update.ts';
  import {clockTime, secondsAtStill, stillUrl, videosFor, type WalkthroughVideo} from '../../model/videos.ts';
  import Icon from './Icon.svelte';

  let {id, coverLaterStills = false}: {id: string; coverLaterStills?: boolean} = $props();
  const videos = $derived(videosFor(id));
  const coverKey = $derived(id + ':stills');
  const covered = $derived(coverLaterStills && !isRevealed(coverKey));
  const laterStillsOf = (video: WalkthroughVideo) =>
    ([2, 3] as const).map((still) => ({still, from: secondsAtStill(video, still)}));
  let playing = $state.raw<{video: WalkthroughVideo; from: number} | null>(null);

  // taps inside the player never reach the app, which would take a watched video for an idle screen and reload
  $effect(() => {
    if (!playing) return;
    const remove = addReloadGuard(() => true);
    return () => void remove();
  });
</script>

{#if videos.length}
  <section class="walkthrough">
    <h2 class="sectionLabel">Watch</h2>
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
              class="still"
              aria-label="Play the walkthrough{video.label ? `: ${video.label}` : ''}"
              onclick={() => (playing = {video, from: 0})}
            >
              <img src={stillUrl(video, 1)} alt="" loading="lazy" decoding="async" />
              <span class="play"><Icon name="play" filled /></span>
              <span class="time">{clockTime(video.seconds)}</span>
            </button>
          {/if}
        </div>
        {#if covered}
          <button class="cover" onclick={() => reveal(coverKey)}>
            <Icon name="eye" />Show later stills (spoilers)
          </button>
        {:else}
          <div class="later" in:rise={{y: 0}}>
            {#each laterStillsOf(video) as { still, from } (still)}
              <button class="still" aria-label="Play from {clockTime(from)}" onclick={() => (playing = {video, from})}>
                <img src={stillUrl(video, still)} alt="" loading="lazy" decoding="async" />
                <span class="time">{clockTime(from)}</span>
              </button>
            {/each}
          </div>
        {/if}
        <figcaption>
          {#if video.label}<strong>{video.label}</strong>{/if}
          <a href="https://www.youtube.com/watch?v={video.id}" target="_blank" rel="noopener">
            {video.by} on YouTube<Icon name="external" />
          </a>
        </figcaption>
      </figure>
    {/each}
  </section>
{/if}

<style>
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
    background: var(--color-surface-raised);
    overflow: hidden;
  }
  .still {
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
    color: var(--color-on-accent);
    background: var(--color-accent);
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
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    min-height: var(--tap-min);
    border: 0;
    border-radius: var(--radius-medium);
    font: var(--font-callout);
    font-weight: 600;
    color: var(--color-background);
    background: linear-gradient(120deg, var(--foil-mid), var(--foil-light) 45%, var(--foil-mid));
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
