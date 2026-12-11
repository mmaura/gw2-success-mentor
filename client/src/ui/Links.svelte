<script lang="ts">
  import type { Content } from "../app/content.ts";
  import { busOf, name, wikiOf } from "../app/view.ts";
  import { LANGUAGE, t } from "../i18n/i18n.ts";

  let { content, id }: { content: Content; id: string } = $props();
  const wiki = $derived(wikiOf(content, id, LANGUAGE));
  const bus = $derived(busOf(content, id, LANGUAGE));
  const about = $derived(name(content, `objectives.${id}`));
  const wikiLabel = $derived(wiki && `${t(`wiki.${wiki.language}`)} : ${about}`);
  const busLabel = $derived(`${t("bus")} : ${about}`);
</script>

<!-- Dessins du projet : aucun logo de tiers. -->
<div class="links">
  {#if wiki}
    <a href={wiki.url} target="_blank" rel="noopener noreferrer" aria-label={wikiLabel} title={wikiLabel}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1 5h5M8 5h6M18 5h5M3.5 5 9 19 14 8M11 5l5.5 14L20.5 5" /></svg>
    </a>
  {/if}
  {#if bus}
    <a href={bus} target="_blank" rel="noopener noreferrer" aria-label={busLabel} title={busLabel}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h14a2 2 0 0 1 2 2v11H3V6a2 2 0 0 1 2-2zM3 11h18M9 4v7M15 4v7" /><circle cx="7.5" cy="18" r="2" /><circle cx="16.5" cy="18" r="2" /></svg>
    </a>
  {/if}
</div>
