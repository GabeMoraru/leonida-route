<!-- The key to the map's print: what each pin is, then the chapter inks. Tops the layers panel, and opens by itself
     once, on the first visit. The samples copy MapPin's marks at a reading size. -->
<script lang="ts">
  import {CHAPTERS} from '../../../model/guide.ts';
  import {chapterInk} from '../chapterInk.ts';

  // one swatch per ink: the Prologue shares Chapter 1's, post-game and any-time steps share the gold
  const INK_SWATCHES = [
    {label: '1', chapter: 1},
    {label: '2', chapter: 2},
    {label: '3', chapter: 3},
    {label: '4', chapter: 4},
    {label: '5', chapter: 5},
    {label: 'Any time', chapter: null},
  ].filter(({chapter}) => CHAPTERS.some((each) => each.number === chapter));
</script>

<ul class="key">
  <li><span class="sample current">1</span>Up next</li>
  <li><span class="sample stop">2</span>Stops after it</li>
  <li><span class="sample missable"></span>Missable</li>
  <li><span class="sample tear"></span>Point of no return</li>
  <li><span class="sample count">5</span>Several places</li>
  <li><span class="sample area"></span>Area only</li>
</ul>
<p class="inks">
  <span class="inksLabel">Chapter</span>
  {#each INK_SWATCHES as swatch (swatch.label)}
    <span class="ink"><span class="sample" style:--ink={chapterInk(swatch.chapter)}></span>{swatch.label}</span>
  {/each}
</p>

<style>
  .key {
    display: grid;
    grid-template-columns: 5fr 6fr;
    gap: var(--space-2) var(--space-3);
    /* the drawer's own ink is its band's */
    --ink: var(--ink-chapter-3);
    margin: 0;
    padding: 0;
    list-style: none;
    font: var(--font-callout);
    color: var(--color-text);
  }
  .key li {
    display: grid;
    grid-template-columns: 24px minmax(0, 1fr);
    align-items: center;
    justify-items: start;
    gap: var(--space-2);
    min-height: 24px;
  }
  .key .sample {
    justify-self: center;
  }
  .inks {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-1) 10px;
    margin: var(--space-3) 0 0;
    font: var(--font-footnote);
    color: var(--color-text-muted);
  }
  .inksLabel {
    color: var(--color-text);
  }
  .ink {
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }
  .sample {
    flex: none;
    display: grid;
    place-items: center;
    width: 12px;
    height: 12px;
    border-radius: 50%;
    font: var(--font-serial);
    font-size: var(--font-size-display-xs);
    background: var(--ink);
  }
  .current,
  .stop,
  .count {
    width: 22px;
    height: 22px;
    color: var(--color-background);
  }
  .current {
    color: var(--color-on-accent);
    background: var(--color-accent);
  }
  .count {
    color: var(--color-text);
    background: var(--color-surface-raised);
    box-shadow: inset 0 0 0 1.5px var(--color-line-strong);
  }
  .missable {
    box-shadow:
      0 0 0 2px var(--color-surface),
      0 0 0 4.5px var(--color-missable);
  }
  .tear {
    width: 20px;
    height: 20px;
    background: none;
    border: 2.5px dotted var(--color-missable);
  }
  .area {
    background: none;
    box-shadow: inset 0 0 0 3px var(--ink);
  }
</style>
