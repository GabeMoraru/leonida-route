<!-- A collectible set and the map: the switch that shows its unfound items there, and the way to the map. -->
<script lang="ts">
  import {showTab} from '../../../app/navigation.svelte.ts';
  import {preferencesDocument} from '../../../app/progress.svelte.ts';
  import {haptic} from '../../../kit/haptics.ts';
  import Icon from '../Icon.svelte';
  import Switch from '../sheets/Switch.svelte';

  let {setId}: {setId: string} = $props();

  function setMapLayer(shown: boolean) {
    const others = preferencesDocument.value.mapCollectibleSets.filter((id) => id !== setId);
    preferencesDocument.value.mapCollectibleSets = shown ? [...others, setId] : others;
    haptic();
  }
</script>

<ul class="group mapCard">
  <li>
    <Switch
      id="toggleMapLayer"
      label="Show unfound on the map"
      checked={preferencesDocument.value.mapCollectibleSets.includes(setId)}
      onchange={setMapLayer}
    />
  </li>
  <li>
    <button class="groupRow" id="openMap" onclick={() => showTab('map')}>
      Open map<span class="detail"><Icon name="chevron" /></span>
    </button>
  </li>
</ul>

<style>
  .mapCard {
    margin: var(--space-6) 0 0;
  }
  .detail :global(svg) {
    display: block;
    width: 16px;
    height: 16px;
  }
</style>
