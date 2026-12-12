<script lang="ts">
  import { App } from "../app/app.svelte.ts";
  import { t } from "../i18n/i18n.ts";
  import Codex from "./Codex.svelte";
  import Favorites from "./Favorites.svelte";
  import Goal from "./Goal.svelte";
  import Header from "./Header.svelte";
  import Journal from "./Journal.svelte";
  import KeyForm from "./KeyForm.svelte";
  import Now from "./Now.svelte";
  import Ask from "./Ask.svelte";
  import Vault from "./Vault.svelte";

  const app = new App();
  let tab = $state<"now" | "codex" | "vault" | "journal">("now");
  let replacing = $state(false);
  void app.start();
</script>

<main class:wide={tab === "codex"}>
  {#if app.status === "loading"}
    <p class="quiet" role="status">{t("app.loading")}</p>
  {:else if app.status === "broken"}
    <p role="alert">{t("app.broken")}</p>
    <button onclick={() => location.reload()}>{t("app.retry")}</button>
  {:else}
    {#if app.volatile}<p class="notice">{t("app.volatile")}</p>{/if}
    {#if app.error}<p class="notice" role="alert">{app.error}</p>{/if}
    {#if app.extra.length > 0}
      <p class="notice">{t("key.excess", { list: app.extra.join(", ") })} <button onclick={() => (app.extra = [])}>{t("key.hide")}</button></p>
    {/if}
    {#if !app.hasKey || replacing}
      <KeyForm {app} cancel={app.hasKey ? () => (replacing = false) : undefined} saved={() => (replacing = false)} />
    {:else}
      <Header {app} />
      <nav class="tabs">
        {#each ["now", "codex", "vault", "journal"] as const as x (x)}<button aria-pressed={tab === x} onclick={() => (tab = x)}>{t(`tab.${x}`)}</button>{/each}
      </nav>
      {#if app.result && app.content && tab === "codex"}
        <Codex {app} content={app.content} objectives={app.result.situation.objectives} />
      {:else if app.content && tab === "vault"}
        <Vault {app} content={app.content} />
      {:else if app.content && tab === "journal"}
        <Journal {app} content={app.content} />
      {:else if app.result && app.content}
        <Goal {app} goal={app.result.goal} />
        <Now {app} content={app.content} result={app.result} />
        {#if app.result.question}
          {#key app.result.question.id}<Ask {app} content={app.content} question={app.result.question} />{/key}
        {/if}
        <Favorites {app} content={app.content} objectives={app.result.situation.objectives} actions={app.result.situation.actions} />
      {/if}
      <footer>
        <button class="link" onclick={() => (replacing = true)}>{t("key.replace")}</button>
        <button class="link" onclick={() => app.forgetKey()}>{t("key.forget")}</button>
      </footer>
    {/if}
  {/if}
</main>
<div class="toasts" role="status">
  {#if app.undo}
    <p>{app.undo.text} <button onclick={app.takeBack}>{t("undo")}</button></p>
  {/if}
</div>
