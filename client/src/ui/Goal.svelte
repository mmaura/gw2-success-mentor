<script lang="ts">
  import type { App } from "../app/app.svelte.ts";
  import { GOALS } from "../app/state.ts";
  import { day, t } from "../i18n/i18n.ts";

  let { app }: { app: App } = $props();
  const priced = $derived(app.content?.pricedAt);
</script>

<section class="goal" aria-labelledby="goal">
  <h2 id="goal">{t("goal")}</h2>
  <div class="row">
    <button aria-pressed={app.saved.goal === undefined} onclick={() => app.playFor(undefined)}>{t("goal.all")}</button>
    {#each GOALS as x (x)}<button aria-pressed={app.saved.goal === x} onclick={() => app.playFor(x)}>{t(`goal.${x}`)}</button>{/each}
  </div>
  {#if app.saved.goal === "coins" && priced}<small>{t("goal.prices", { date: day(Date.parse(`${priced}T12:00`)) })}</small>{/if}
</section>
