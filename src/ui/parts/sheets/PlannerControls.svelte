<!-- The planner's three quiet controls: time, who is playing, day or night. Each change is saved, then told. -->
<script lang="ts">
  import {preferencesDocument} from '../../../app/progress.svelte.ts';
  import {haptic} from '../../../kit/haptics.ts';
  import {WHO_LABEL} from '../../../model/guide.ts';
  import {PLANNER_MINUTES, type PlannerChoice} from '../../../model/planner.ts';
  import {radioGroupKeys} from '../radioGroupKeys.ts';

  let {onchange}: {onchange: () => void} = $props();
  const preferences = $derived(preferencesDocument.value);

  const CONTROLS = [
    {key: 'minutes', label: 'Time', options: PLANNER_MINUTES},
    {
      key: 'who',
      label: 'Playing as',
      options: [
        ['any', WHO_LABEL.any],
        ['J', WHO_LABEL.J],
        ['L', WHO_LABEL.L],
      ],
    },
    {
      key: 'timeOfDay',
      label: 'In game',
      options: [
        ['any', 'Any time'],
        ['day', 'Day'],
        ['night', 'Night'],
      ],
    },
  ] as const;
  function choose(key: keyof PlannerChoice, value: string | number) {
    if (preferences.planner[key] === value) return;
    (preferences.planner as Record<keyof PlannerChoice, string | number>)[key] = value;
    onchange();
    haptic();
  }
</script>

<div class="controls">
  {#each CONTROLS as control (control.key)}
    <span class="controlLabel" id="plannerLabel-{control.key}">{control.label}</span>
    <div class="segmented" role="radiogroup" {@attach radioGroupKeys} aria-labelledby="plannerLabel-{control.key}">
      {#each control.options as [value, label] (value)}
        <button
          role="radio"
          id="planner-{control.key}-{value}"
          aria-checked={preferences.planner[control.key] === value}
          onclick={() => choose(control.key, value)}
        >
          {label}
        </button>
      {/each}
    </div>
  {/each}
</div>

<style>
  .controls {
    display: grid;
    grid-template-columns: auto 1fr;
    align-items: center;
    gap: var(--space-2) var(--space-3);
  }
  .controlLabel {
    font: var(--font-caption);
    letter-spacing: var(--tracking-caps);
    text-transform: uppercase;
    color: var(--color-text-muted);
  }
  .controls .segmented button {
    min-height: var(--tap-min);
  }
</style>
