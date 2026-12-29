<!-- A warning as a ticket with its stub on top: the stub names it, across a perforation the body explains it. Quiet by
     default (an inked stub on dark stock); `loud` prints the stub solid and tints the whole ticket, for a deadline that
     is close. The ink says what it is: coral while it can be missed, lime once safe, grey once gone. -->
<script lang="ts">
  import type {Snippet} from 'svelte';
  import type {IconName} from '../icons.ts';
  import Icon from '../Icon.svelte';

  let {
    label,
    icon,
    note,
    ink = 'missable',
    loud = false,
    children,
  }: {
    label: string;
    icon: IconName;
    note?: string;
    ink?: 'missable' | 'safe' | 'gone';
    loud?: boolean;
    children: Snippet;
  } = $props();
</script>

<aside class={['warningStub', ink, loud && 'loud']} aria-label={label}>
  <p class="stub">
    <span class="label"><Icon name={icon} />{label}</span>
    {#if note}<span class="note">{note}</span>{/if}
  </p>
  <div class="body">{@render children()}</div>
</aside>

<style>
  .warningStub {
    --warning-ink: var(--color-missable);
    border-radius: var(--radius-large);
    background: var(--color-surface);
    overflow: clip;
    transition: background-color var(--duration-base) var(--ease-out);
  }
  .safe {
    --warning-ink: var(--color-success);
  }
  .gone {
    --warning-ink: var(--color-text-muted);
  }
  .loud {
    background: color-mix(in srgb, var(--warning-ink) 20%, var(--color-surface));
  }
  .stub {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 2px var(--space-3);
    min-height: 40px;
    margin: 0;
    padding: var(--space-2) var(--space-4);
    /* the perforation: the page's own ground showing through a row of holes */
    border-bottom: 3px dotted var(--color-background);
    color: var(--warning-ink);
    background: color-mix(in srgb, var(--warning-ink) 16%, var(--color-surface));
    transition:
      background-color var(--duration-base) var(--ease-out),
      color var(--duration-base) var(--ease-out);
  }
  .loud .stub {
    color: var(--color-on-accent);
    background: var(--warning-ink);
  }
  .label {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font: var(--font-serial);
    letter-spacing: var(--tracking-caps);
    text-transform: uppercase;
  }
  .label :global(svg) {
    width: 18px;
    height: 18px;
  }
  .note {
    font: var(--font-caption);
  }
  .body {
    padding: var(--space-3) var(--space-4) var(--space-4);
  }
</style>
