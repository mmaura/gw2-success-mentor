<script lang="ts" module></script>

<script lang="ts">
  import type { App } from "../app/app.svelte.ts";
  import { day, hour, t } from "../i18n/i18n.ts";
  import Goal from "./Goal.svelte";

  export type Page = "now" | "codex" | "vault" | "journal";
  const PAGES: Page[] = ["now", "codex", "vault", "journal"];

  let { app, page = $bindable(), replace }: { app: App; page: Page; replace: () => void } = $props();
  let dialog: HTMLDialogElement;
  const at = $derived(app.reading?.at);
  const updated = $derived(app.updated === undefined ? undefined : Date.parse(app.updated));

  const when = (x: number): string => (day(x) === day(app.now) ? t("read.at", { hour: hour(x) }) : t("read.on", { date: day(x), hour: hour(x) }));
  function go(x: Page): void {
    page = x;
    dialog.close();
  }
</script>

<div class="bar">
  <button class="open" aria-haspopup="dialog" onclick={() => dialog.showModal()}><span aria-hidden="true">☰</span> {t("menu")}</button>
  <strong>{t(`tab.${page}`)}</strong>
</div>
<!-- Un clic sur le fond (hors du panneau) le ferme ; Échap aussi, nativement. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog class="menu" bind:this={dialog} aria-label={t("menu")} onclick={(e) => e.target === dialog && dialog.close()}>
  <div class="panel">
    <button class="link close" onclick={() => dialog.close()}>{t("menu.close")}</button>
    <nav aria-label={t("menu.pages")}>
      {#each PAGES as x (x)}<button aria-current={page === x ? "page" : undefined} onclick={() => go(x)}>{t(`tab.${x}`)}</button>{/each}
    </nav>
    <Goal {app} />
    <section class="updates" aria-labelledby="updates">
      <h2 id="updates">{t("menu.update")}</h2>
      <div class="read">
        <span><strong>{t("read.title")}</strong><small>{at === undefined ? t("read.never") : when(at)}</small></span>
        <button disabled={app.busy} onclick={() => app.refresh()}>{app.busy ? t("read.running") : t("read.again")}</button>
      </div>
      <div class="fetch">
        <span><strong>{t("data.title")}</strong><small>{updated === undefined || Number.isNaN(updated) ? t("data.unknown") : t("data.at", { date: day(updated), hour: hour(updated) })}</small></span>
        <button disabled={app.fetching} onclick={() => app.reload()}>{app.fetching ? t("data.running") : t("data.again")}</button>
      </div>
    </section>
    <section class="keys" aria-labelledby="keys">
      <h2 id="keys">{t("menu.key")}</h2>
      <div class="row">
        <button class="link" onclick={() => { dialog.close(); replace(); }}>{t("key.replace")}</button>
        <button class="link" onclick={() => { dialog.close(); app.forgetKey(); }}>{t("key.forget")}</button>
      </div>
    </section>
  </div>
</dialog>
