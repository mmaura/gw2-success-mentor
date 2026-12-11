<script lang="ts">
  import type { Content } from "../app/content.ts";
  import { festivalOf } from "../app/view.ts";

  /** Festival d'un succès (D83) : ouvert, désactivé, ou incertain. Rien pour un autre succès. */
  let { content, id, now }: { content: Content; id: string; now: number } = $props();
  const f = $derived(festivalOf(content, id, now));
</script>

{#if f}<small class="festival" class:closed={f.closed}>{f.text}</small>{/if}
