<script lang="ts">
  import type { Content } from "../app/content.ts";
  import { closingOf, leftText } from "../app/view.ts";
  import { t } from "../i18n/i18n.ts";

  /** Horloge devant un objectif périodique dont il reste moins de `CLOSING_SHARE` de la période ; le temps restant en bulle. */
  let { content, ids, now }: { content: Content; ids: readonly string[]; now: number } = $props();
  const until = $derived(ids.map((id) => closingOf(content, id, now)).filter((x) => x !== undefined).sort((a, b) => a - b)[0]);
  const label = $derived(until === undefined ? "" : t("closing", { left: leftText(until - now) }));
</script>

<!-- Dessin du projet : aucune icône officielle d'horloge. -->
{#if until !== undefined}<span class="clock" role="img" aria-label={label} title={label}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13" r="8" /><path d="M12 9v4l3 2M9 2h6M12 2v3" /></svg></span>{/if}
