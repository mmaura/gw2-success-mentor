<script lang="ts">
  import type { App } from "../app/app.svelte.ts";
  import type { Content } from "../app/content.ts";
  import { TRACKS, vaultView } from "../app/vault.ts";
  import { t } from "../i18n/i18n.ts";
  import Acclaim from "./Acclaim.svelte";
  import Clock from "./Clock.svelte";

  /** Objectifs de la chambre forte restant à faire ou à réclamer, dans « À faire » (D86). */
  let { app, content, open }: { app: App; content: Content; open: () => void } = $props();
  const view = $derived(vaultView(content, app.reading));
  const lines = $derived(view ? TRACKS.flatMap((track) => view.tracks[track].lines.filter((l) => l.state !== "CLAIMED").map((l) => ({ ...l, period: track }))) : []);
</script>

{#if view}
  <section class="card vault-todo" aria-labelledby="vault-todo">
    <h2 id="vault-todo">{t("vault.todo")}</h2>
    {#if lines.length === 0}
      <p class="quiet">{t("vault.done")}</p>
    {:else}
      <ul class="entries">
        {#each lines as line (line.id)}
          <li>
            {#if line.state === "TODO"}<Clock {content} ids={[line.id]} now={app.now} />{/if}<b class:gold={line.state === "CLAIM"}>{content.texts[`objectives.${line.id}.title`] ?? line.id}</b>
            {#if line.acclaim > 0}&nbsp;<Acclaim {content} n={line.acclaim} />{/if}
            <small>{t(`vault.${line.period}`)}{line.track ? ` · ${t(`vault.track.${line.track}`)}` : ""} · {line.current}/{line.complete}{line.state === "CLAIM" ? ` · ${t("vault.claim")}` : ""}</small>
          </li>
        {/each}
      </ul>
    {/if}
    <button class="link" onclick={open}>{t("vault.all")}</button>
  </section>
{/if}
