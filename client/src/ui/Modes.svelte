<script lang="ts">
  import type { App } from "../app/app.svelte.ts";
  import { GOALS, MODES } from "../app/state.ts";
  import { routineLeft } from "../app/vault.ts";
  import { day, t } from "../i18n/i18n.ts";

  let { app }: { app: App } = $props();
  const priced = $derived(app.content?.pricedAt);
  const goal = $derived(app.saved.goal ?? "points");
  const left = $derived(app.content && app.mode !== "routine" ? routineLeft(app.content, app.reading) : 0);
</script>

<!-- Modes de jeu (D88) : toujours visibles, un clic pour changer. -->
<nav class="modes" aria-label={t("mode")}>
  {#each MODES as x (x)}<button aria-pressed={app.mode === x} title={t(`mode.${x}.about`)} onclick={() => app.playMode(x)}>{t(`mode.${x}`)}</button>{/each}
</nav>
{#if left > 0}
  <p class="quiet routine-left">{t("mode.routine.left", { n: left })} <button class="link" onclick={() => app.playMode("routine")}>{t("mode.routine.go")}</button></p>
{/if}
{#if app.mode === "rewards"}
  <div class="goal row">
    {#each GOALS as x (x)}<button aria-pressed={goal === x} onclick={() => app.playFor(x)}>{t(`goal.${x}`)}</button>{/each}
    {#if goal === "coins" && priced}<small>{t("goal.prices", { date: day(Date.parse(`${priced}T12:00`)) })}</small>{/if}
  </div>
{:else if app.mode === "farm"}
  <p class="quiet">{t("mode.farm.soon")}</p>
{/if}
