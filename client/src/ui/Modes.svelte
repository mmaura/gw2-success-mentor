<script lang="ts">
  import type { App } from "../app/app.svelte.ts";
  import { FAMILIES } from "../app/filters.ts";
  import { GOALS, MODES } from "../app/state.ts";
  import { routineLeft } from "../app/vault.ts";
  import { modeIcon } from "../app/view.ts";
  import { day, t } from "../i18n/i18n.ts";
  import Icon from "./Icon.svelte";

  let { app }: { app: App } = $props();
  const priced = $derived(app.content?.pricedAt);
  const goal = $derived(app.saved.goal ?? "points");
  const hidden = $derived(new Set(app.saved.hidden ?? []));
  const left = $derived(app.content && app.mode !== "routine" ? routineLeft(app.content, app.reading) : 0);
</script>

<!-- Modes de jeu (D88) : toujours visibles, un clic pour changer. -->
<nav class="modes" aria-label={t("mode")}>
  {#each MODES as x (x)}
    {@const icon = app.content && modeIcon(app.content, x)}
    <button aria-pressed={app.mode === x} title={t(`mode.${x}.about`)} onclick={() => app.playMode(x)}>{#if icon}<Icon src={icon} size={22} />{:else if x === "objective"}<span class="star" aria-hidden="true"></span>{/if}{t(`mode.${x}`)}</button>
  {/each}
</nav>
<!-- Filtres : familles d'action, cochées par défaut ; « en cours » de « Dans l'heure », décoché par défaut. -->
<fieldset class="filters-bar">
  <legend>{t("filters")}</legend>
  {#each FAMILIES as f (f)}<label><input type="checkbox" checked={!hidden.has(f)} onchange={() => app.toggleFamily(f)} />{t(`family.${f}`)}</label>{/each}
  <label><input type="checkbox" checked={app.saved.running === true} onchange={app.toggleRunning} />{t("filters.running")}</label>
</fieldset>
{#if left > 0}
  <p class="quiet routine-left">{t("mode.routine.left", { n: left })} <button class="link" onclick={() => app.playMode("routine")}>{t("mode.routine.go")}</button></p>
{/if}
{#if app.mode === "rewards"}
  <div class="goal row">
    {#each GOALS as x (x)}<button aria-pressed={goal === x} onclick={() => app.playFor(x)}>{t(`goal.${x}`)}</button>{/each}
    {#if goal === "coins" && priced}<small>{t("goal.prices", { date: day(Date.parse(`${priced}T12:00`)) })}</small>{/if}
  </div>
{/if}
