<!-- Who the guide's facts, coordinates and maps come from. The one page with outside links: steps have none. -->
<script lang="ts">
  const CREDITS = [
    {
      label: 'Missions and side quests',
      note: 'Facts checked against these guides, written in our own words.',
      links: [
        ['IGN', 'https://www.ign.com/wikis/gta-6'],
        ['PowerPyx', 'https://www.powerpyx.com'],
        ['Video Games Chronicle', 'https://www.videogameschronicle.com'],
        ['KeenGamer', 'https://www.keengamer.com'],
        ['GTA Wiki', 'https://gta.wiki'],
      ],
    },
    {
      label: 'Places and maps',
      note: 'Pins from these maps. Street names from gtadb.org, CC BY 4.0.',
      links: [
        ['vice-city.app', 'https://vice-city.app'],
        ['gtadb.org', 'https://map.gtadb.org'],
        ['GTA Boss', 'https://www.gtaboss.gg'],
      ],
    },
  ] as const;
</script>

<div class="credits">
  {#each CREDITS as { label, note, links } (label)}
    <p class="groupLabel">{label}</p>
    <ul class="group">
      <li class="groupRow note">{note}</li>
      {#each links as [name, url] (url)}
        <li><a class="groupRow" href={url} target="_blank" rel="noopener">{name}</a></li>
      {/each}
    </ul>
  {/each}
  <p class="note last">
    Also gaming.net, finalboss.io, games.gg, playday.one, allthings.how, GTA BOOM and others. Videos play from their
    makers' YouTube channels. Game imagery © Rockstar Games. A fan project, not affiliated with Rockstar Games.
  </p>
</div>

<style>
  /* the sheet is printed on surface stock: its groups sit one layer up */
  .credits :global(.group) {
    background: var(--color-surface-raised);
  }
  .note {
    font: var(--font-footnote);
    color: var(--color-text-muted);
  }
  a.groupRow {
    color: var(--color-text);
    text-decoration: none;
  }
  .last {
    margin: 0 var(--space-4) var(--space-4);
  }
</style>
