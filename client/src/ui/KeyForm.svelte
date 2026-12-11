<script lang="ts">
  import type { App } from "../app/app.svelte.ts";
  import { t } from "../i18n/i18n.ts";

  let { app, cancel, saved }: { app: App; cancel: (() => void) | undefined; saved: () => void } = $props();
  let key = $state("");

  async function submit(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    if (await app.saveKey(key)) {
      key = "";
      saved();
    }
  }
</script>

<section class="card">
  <h1>{t("key.title")}</h1>
  <p>{t("key.about")}</p>
  <ol>
    <li><a href="https://account.arena.net/applications" target="_blank" rel="noopener noreferrer">{t("key.step1")}</a></li>
    <li>{t("key.step2")}</li>
    <li>{t("key.step3")}</li>
  </ol>
  <form onsubmit={submit}>
    <label for="key">{t("key.label")}</label>
    <input id="key" type="password" autocomplete="off" spellcheck="false" required bind:value={key} />
    <div class="row">
      <button class="main" disabled={app.busy}>{app.busy ? t("key.checking") : t("key.submit")}</button>
      {#if cancel}<button type="button" onclick={cancel}>{t("key.cancel")}</button>{/if}
    </div>
  </form>
  <p class="quiet">{t("key.privacy")}</p>
</section>
