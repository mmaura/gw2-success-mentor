<script lang="ts">
  import type { Recommendation } from "../../../engine/src/index.ts";
  import type { App } from "../app/app.svelte.ts";
  import { GOALS } from "../app/state.ts";
  import { day, t } from "../i18n/i18n.ts";

  let { app, goal }: { app: App; goal: Recommendation["goal"] } = $props();
  const priced = $derived(app.content?.pricedAt);
</script>

<section class="goal" aria-labelledby="goal">
  <div class="row">
    <span id="goal" class="quiet">{t("goal")}</span>
    <button aria-pressed={app.saved.goal === undefined} onclick={() => app.playFor(undefined)}>{t("goal.all")}</button>
    {#each GOALS as x (x)}<button aria-pressed={app.saved.goal === x} onclick={() => app.playFor(x)}>{t(`goal.${x}`)}</button>{/each}
  </div>
  {#if goal && goal.worth.size === 0}<p class="notice" role="status">{t(`goal.none.${goal.value}`)}</p>{/if}
  {#if goal?.value === "coins" && priced}<small>{t("goal.prices", { date: day(Date.parse(`${priced}T12:00`)) })}</small>{/if}
</section>
