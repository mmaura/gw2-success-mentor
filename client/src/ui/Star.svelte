<script lang="ts">
  import type { App } from "../app/app.svelte.ts";
  import { t } from "../i18n/i18n.ts";

  let { app, id, name }: { app: App; id: string; name: string } = $props();
  const on = $derived(app.saved.favorites.includes(id));
</script>

<button class="star" aria-pressed={on} aria-label={t(on ? "favorites.remove" : "favorites.add", { name })} title={t(on ? "favorites.remove" : "favorites.add", { name })} onclick={() => app.toggleFavorite(id)}>{on ? "★" : "☆"}</button>
