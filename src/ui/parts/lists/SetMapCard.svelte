<!-- A collectible set and the map: the switch that shows its unfound items there, and the way to the map. -->
<script lang="ts">
  import {showTab} from '../../../app/navigation.svelte.ts';
  import {preferencesDocument} from '../../../app/progress.svelte.ts';
  import {haptic} from '../../../kit/haptics.ts';
  import Icon from '../Icon.svelte';

  let {setId}: {setId: string} = $props();

  const shownOnMap = $derived(preferencesDocument.value.mapCollectibleSets.includes(setId));
  function toggleMapLayer() {
    const layers = preferencesDocument.value.mapCollectibleSets;
    preferencesDocument.value.mapCollectibleSets = shownOnMap
      ? layers.filter((id) => id !== setId)
      : [...layers, setId];
    haptic();
  }
</script>

<ul class="group mapCard">
  <li>
    <button class="groupRow" id="toggleMapLayer" role="switch" aria-checked={shownOnMap} onclick={toggleMapLayer}>
      <Icon name="layers" />Show unfound on the map
      <span class={['switch', shownOnMap && 'on']} aria-hidden="true"><span class="knob"></span></span>
    </button>
  </li>
  <li>
    <button class="groupRow" id="openMap" onclick={() => showTab('map')}>
      <Icon name="map" />Open map<span class="detail"><Icon name="chevron" /></span>
    </button>
  </li>
</ul>

<style>
  .mapCard {
    margin: var(--space-6) 0 0;
  }
  .mapCard :global(svg) {
    color: var(--color-text-muted);
  }
  .switch {
    position: relative;
    flex: none;
    width: 51px;
    height: 31px;
    margin-left: auto;
    border-radius: var(--radius-pill);
    background: var(--color-surface-pressed);
    transition: background-color var(--duration-base) var(--ease-out);
  }
  .switch.on {
    background: var(--color-success);
  }
  .knob {
    position: absolute;
    top: 2px;
    left: 2px;
    width: 27px;
    height: 27px;
    border-radius: 50%;
    background: var(--color-text);
    box-shadow: var(--shadow-raised);
    transition: translate var(--duration-base) var(--ease-spring);
  }
  .on .knob {
    translate: 20px 0;
  }
</style>
