<script lang="ts">
  import type { App } from "../app/app.svelte.ts";
  import { farmSlots, slotsAt } from "../app/calendar.ts";
  import type { Content } from "../app/content.ts";
  import type { Waypoint } from "../app/view.ts";
  import { t } from "../i18n/i18n.ts";
  import SlotRow from "./Slot.svelte";

  /** `farm` : liste du mode *Farm* (D88), dans l'ordre du moteur, sur trois heures, tout montré. */
  let { app, content, farm = false }: { app: App; content: Content; farm?: boolean } = $props();
  const SHOWN = 2;
  // Filtres sous les modes : familles décochées écartées ; en cours cachés dans « Dans l'heure » sauf demande.
  const hidden = $derived(new Set(app.saved.hidden ?? []));
  const found = $derived(farm ? farmSlots(content, app.result?.situation.actions ?? [], app.now) : slotsAt(content, app.now));
  const slots = $derived(found.filter((s) => !hidden.has(s.family) && (farm || app.saved.running || !s.running)));
  const key = $derived(farm ? "farm" : "soon");
  let all = $state(false);
  let copied = $state("");

  async function copy(w: Waypoint): Promise<void> {
    try {
      await navigator.clipboard.writeText(w.code);
      copied = t("now.copied");
    } catch {
      copied = t("now.uncopied", { code: w.code });
    }
  }
</script>

<section class="card" class:soon={!farm} class:farm class:all={all || farm} aria-labelledby={key}>
  <h2 id={key}>{t(`${key}.title`)}</h2>
  {#if slots.length === 0}
    <p class="quiet">{t(`${key}.none`)}</p>
  {:else}
    <ul class="slots">
      {#each slots as s (s.event)}<SlotRow {app} {content} {s} rewards={farm} {copy} />{/each}
    </ul>
    {#if !farm && slots.length > SHOWN}
      <button class="link others" onclick={() => (all = !all)}>{all ? t("soon.less") : t("soon.more", { n: slots.length - SHOWN })}</button>
    {/if}
    <p class="quiet" role="status">{copied}</p>
    {#if slots.some((s) => s.probable)}<small>{t("soon.probable")}</small>{/if}
  {/if}
  <small>{t(`${key}.scope`)}</small>
</section>
