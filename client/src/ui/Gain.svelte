<script lang="ts">
  import type { Content } from "../app/content.ts";
  import { iconUrl, type Gain } from "../app/view.ts";
  import Icon from "./Icon.svelte";

  let { content, gain }: { content: Content; gain: Gain } = $props();
  const market = $derived(gain.sale ? content.icons.trading_post : undefined);
  // D82 : or estimé, marqué par l'icône du coffre dont il vient.
  const chest = $derived(gain.chest === undefined ? undefined : content.items[gain.chest]?.icon);
  const icon = $derived(content.icons[gain.icon]);
  // L'icône officielle des points a de larges marges.
  const points = $derived(gain.icon === "achievement_points");
</script>

{#if icon}<span class="worth" class:points role="img" aria-label={gain.text} title={gain.text}>{gain.short}<Icon src={iconUrl(icon)} size={points ? 32 : 18} />{#if market}<Icon src={iconUrl(market)} size={22} />{/if}{#if chest}<Icon src={iconUrl(chest)} size={22} />{/if}</span>{:else}{gain.text}{/if}
