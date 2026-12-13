<script lang="ts">
  import type { App } from "../app/app.svelte.ts";
  import type { Content } from "../app/content.ts";
  import { vaultSteps } from "../app/view.ts";
  import { t } from "../i18n/i18n.ts";
  import Acclaim from "./Acclaim.svelte";

  /** Une ligne par objectif de la chambre forte que font avancer ces actions ; déjà fait : en vert, coché. */
  let { app, content, actions }: { app: App; content: Content; actions: readonly string[] } = $props();
  const steps = $derived(vaultSteps(content, app.result?.situation.objectives, actions));
  const known = (n: number | null): string => (n === null ? "?" : String(n));
</script>

{#each steps as s (s.id)}
  {#if s.done}
    <small class="vault-step done">{t("vault.step.done", { label: s.label, title: s.title })}</small>
  {:else}
    <small class="vault-step" title={t("vault.step.about")}>{s.target === 1 ? t("vault.step.one", { label: s.label, title: s.title }) : t("vault.step", { label: s.label, title: s.title, from: known(s.from), to: known(s.to), target: String(s.target) })}{#if s.upTo}{" "}<span title={t("vault.step.upto.about")}>{t("vault.step.upto")}</span>{/if}{#if s.acclaim > 0}&nbsp;<Acclaim {content} n={s.acclaim} />{/if} {t("vault.step.end")}</small>
  {/if}
{/each}
