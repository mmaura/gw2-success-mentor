<script lang="ts">
  import type { Question } from "../../../engine/src/index.ts";
  import type { App } from "../app/app.svelte.ts";
  import type { Content } from "../app/content.ts";
  import { name } from "../app/view.ts";
  import { t } from "../i18n/i18n.ts";

  let { app, content, question: q }: { app: App; content: Content; question: Question } = $props();
  let owned = $state<string[]>([]);
  const reply = (unlocks: string[], value: (u: string) => boolean): void => app.answer(Object.fromEntries(unlocks.map((u) => [u, value(u)])));
</script>

<section class="card ask">
  <h2>
    {#if q.kind === "ACCESS"}{name(content, `unlocks.${q.unlock}`)}
    {:else if q.kind === "ACCESS_GROUP"}{name(content, `unlocks.${q.group}`)}
    {:else if q.kind === "NOT_CONFIRMED"}{name(content, `actions.${q.action}`)}{/if}
  </h2>
  <p>{t(`ask.${q.kind}`)}</p>
  {#if q.kind === "ACCESS_GROUP"}
    <ul class="checks">
      {#each q.unlocks as u (u)}<li><label><input type="checkbox" value={u} bind:group={owned} /> {name(content, `unlocks.${u}`)}</label></li>{/each}
    </ul>
  {/if}
  <div class="row">
    {#if q.kind === "ACCESS"}
      <button class="main" onclick={() => reply([q.unlock], () => true)}>{t("ask.yes")}</button>
      <button onclick={() => reply([q.unlock], () => false)}>{t("ask.no")}</button>
    {:else if q.kind === "ACCESS_GROUP"}
      <button class="main" onclick={() => reply(q.unlocks, (u) => owned.includes(u))} disabled={owned.length === 0}>{t("ask.send")}</button>
      <button onclick={() => reply(q.unlocks, () => true)}>{t("ask.all")}</button>
      <button onclick={() => reply(q.unlocks, () => false)}>{t("ask.nothing")}</button>
    {:else if q.kind === "CHARACTER"}
      {#each app.reading?.characters ?? [] as c (c)}<button onclick={() => app.playAs(c)}>{c}</button>{/each}
    {:else}
      <button class="main" onclick={() => app.withdraw(q.action)}>{t("ask.yes")}</button>
    {/if}
    <button onclick={() => app.postpone(q)}>{t("ask.later")}</button>
  </div>
</section>
