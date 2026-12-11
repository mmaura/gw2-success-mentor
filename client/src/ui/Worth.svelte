<script lang="ts">
  import type { Worth } from "../../../engine/src/index.ts";
  import type { Content } from "../app/content.ts";
  import { iconUrl, worthOf } from "../app/view.ts";
  import Icon from "./Icon.svelte";

  let { content, goal, worth }: { content: Content; goal: string; worth: Worth } = $props();
  const gain = $derived(worthOf(goal, worth));
  const icon = $derived(content.icons.achievement_points);
</script>

{#if gain.short && icon}<span class="worth" role="img" aria-label={gain.text} title={gain.text}>{gain.short}<Icon src={iconUrl(icon)} size={32} /></span>{:else}{gain.text}{/if}
