<script lang="ts">
  import { App } from "../app/app.svelte.ts";
  import { t } from "../i18n/i18n.ts";
  import Calendar from "./Calendar.svelte";
  import Codex from "./Codex.svelte";
  import Favorites from "./Favorites.svelte";
  import Header from "./Header.svelte";
  import Journal from "./Journal.svelte";
  import KeyForm from "./KeyForm.svelte";
  import Menu, { type Page } from "./Menu.svelte";
  import Modes from "./Modes.svelte";
  import Now from "./Now.svelte";
  import Ask from "./Ask.svelte";
  import ReadState from "./ReadState.svelte";
  import Timers from "./Timers.svelte";
  import Vault from "./Vault.svelte";
  import VaultTodo from "./VaultTodo.svelte";

  const app = new App();
  let page = $state<Page>("now");
  let replacing = $state(false);
  void app.start();

  /** Ce que la dernière lecture a appris (D89). */
  function told(news: NonNullable<typeof app.news>): string {
    const list = [
      ...(news.changes > 0 ? [t("read.changes", { n: news.changes })] : []),
      ...(news.vault > 0 ? [t("read.vault", { n: news.vault })] : []),
    ];
    return list.length === 0 ? t("read.nothing") : t("read.news", { list: list.join(", ") });
  }
</script>

<main class:wide={page === "codex"} class:split={page === "now"}>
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
      <div class="bar">
        <Menu {app} bind:page replace={() => (replacing = true)} />
        <Header {app} />
        <ReadState {app} />
      </div>
      <h1 class="page">{t(`tab.${page}`)}</h1>
      {#if page === "now"}<Modes {app} />{/if}
      {#if app.result && app.content && page === "codex"}
        <Codex {app} content={app.content} objectives={app.result.situation.objectives} />
      {:else if app.content && page === "vault"}
        <Vault {app} content={app.content} />
      {:else if app.content && page === "timers"}
        <Timers {app} content={app.content} />
      {:else if app.content && page === "journal"}
        <Journal {app} content={app.content} />
      {:else if app.content}
        <div class="zones">
          <div class="todo">
            {#if app.result}
              {@const goal = app.result.goal}
              {#if goal && goal.worth.size === 0}<p class="notice" role="status">{t(`goal.none.${goal.value}`)}</p>{/if}
              <Now {app} content={app.content} result={app.result} />
              {#if app.mode === "farm"}<Calendar {app} content={app.content} farm />{/if}
              <VaultTodo {app} content={app.content} open={() => (page = "vault")} />
              {#if app.result.question}
                {#key app.result.question.id}<Ask {app} content={app.content} question={app.result.question} />{/key}
              {/if}
              <Favorites {app} content={app.content} objectives={app.result.situation.objectives} actions={app.result.situation.actions} />
            {/if}
          </div>
          <Calendar {app} content={app.content} />
        </div>
      {/if}
    {/if}
  {/if}
</main>
<div class="toasts" role="status">
  {#if app.news}<p>{told(app.news)}</p>{/if}
  {#if app.undo}
    <p>{app.undo.text} <button onclick={app.takeBack}>{t("undo")}</button></p>
  {/if}
</div>
