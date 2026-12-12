<script lang="ts">
  import type { App } from "../app/app.svelte.ts";
  import { festivalsNow } from "../app/view.ts";
  import { t } from "../i18n/i18n.ts";

  let { app }: { app: App } = $props();
  const list = $derived(app.content ? festivalsNow(app.content, app.now) : []);
  const off = $derived(app.saved.festivalsOff ?? []);
</script>

<!-- Festivals ouverts : le joueur choisit ceux qu'il fait (D88). -->
{#if list.length > 0}
  <section class="festivals" aria-labelledby="festivals">
    <h2 id="festivals">{t("festivals")}</h2>
    {#each list as f (f.id)}
      <label><input type="checkbox" checked={!off.includes(f.id)} onchange={() => app.toggleFestival(f.id)} /> {t("festivals.do", { festival: f.name })}</label>
    {/each}
  </section>
{/if}
