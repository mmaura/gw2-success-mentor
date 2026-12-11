<script lang="ts">
  import type { Content } from "../app/content.ts";
  import { gainsOf } from "../app/view.ts";
  import Gain from "./Gain.svelte";

  /** Un succès, ou plusieurs dont on ajoute les gains. */
  let { content, ids }: { content: Content; ids: readonly string[] } = $props();
  const gains = $derived(gainsOf(content, ids));
</script>

{#if gains.length > 0}<span class="gains">{#each gains as gain, i (i)}<Gain {content} {gain} />{/each}</span>{/if}
