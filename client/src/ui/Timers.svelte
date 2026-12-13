<script lang="ts">
  import type { App } from "../app/app.svelte.ts";
  import { timersAt } from "../app/calendar.ts";
  import type { Content } from "../app/content.ts";
  import type { Waypoint } from "../app/view.ts";
  import { t } from "../i18n/i18n.ts";
  import SlotRow from "./Slot.svelte";

  /** Page « Horaires » (D98) : world boss, méta-événements et convergences, en cours ou prochaine ouverture. */
  let { app, content }: { app: App; content: Content } = $props();
  const groups = $derived(timersAt(content, app.now));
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

{#if groups.length === 0}
  <p class="quiet">{t("timers.none")}</p>
{/if}
{#each groups as g (g.kind)}
  <section class="card timers" aria-labelledby={`timers-${g.kind}`}>
    <h2 id={`timers-${g.kind}`}>{t(`timers.${g.kind}`)}</h2>
    <ul class="slots">
      {#each g.slots as s (s.event)}<SlotRow {app} {content} {s} rewards {copy} />{/each}
    </ul>
  </section>
{/each}
<p class="quiet" role="status">{copied}</p>
<small>{t("timers.scope")}</small>
