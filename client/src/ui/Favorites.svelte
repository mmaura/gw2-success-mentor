<script lang="ts">
  import type { ActionState, ObjectiveStates } from "../../../engine/src/index.ts";
  import type { App } from "../app/app.svelte.ts";
  import type { Content } from "../app/content.ts";
  import { cardOf } from "../app/view.ts";
  import { t } from "../i18n/i18n.ts";

  import Festival from "./Festival.svelte";
  import Gains from "./Gains.svelte";
  import Icon from "./Icon.svelte";
  import Story from "./Story.svelte";
  import Star from "./Star.svelte";

  let { app, content, objectives, actions }: { app: App; content: Content; objectives: ObjectiveStates; actions: ActionState[] } = $props();
  let query = $state("");
  const mine = $derived(app.saved.favorites.map((id) => cardOf(content, objectives, id)));
  const found = $derived(app.search(query).map((id) => cardOf(content, objectives, id)));
  const served = $derived(new Set(actions.flatMap((a) => a.favorites)));
</script>

<section class="card" aria-labelledby="favorites">
  <h2 id="favorites">{t("favorites")}</h2>
  {#if mine.length === 0}<p class="quiet">{t("favorites.none")}</p>{/if}
  <ul class="stars">
    {#each mine as c (c.id)}
      <li>
        <Star {app} id={c.id} name={c.name} /><Icon src={c.icon} size={32} label={c.name} />
        <span>{c.name}{#if !c.done && !served.has(c.id)}<small>{t("favorites.unproposed")}</small>{/if}<Festival {content} id={c.id} now={app.now} /></span>
        <Gains {content} ids={[c.id]} /><Story {content} id={c.id} />
        <span class="quiet">{c.done ? t("favorites.done") : c.progress}</span>
      </li>
    {/each}
  </ul>
  <label for="search">{t("favorites.search")}</label>
  <input id="search" type="search" placeholder={t("favorites.hint")} autocomplete="off" bind:value={query} />
  {#if query.trim().length > 1}
    {#if found.length === 0}<p class="quiet">{t("favorites.nothing")}</p>{/if}
    <ul class="stars">
      {#each found as c (c.id)}
        <li><Star {app} id={c.id} name={c.name} /><Icon src={c.icon} size={32} label={c.name} /><span>{c.name}<small>{c.category}</small></span><Gains {content} ids={[c.id]} /><Story {content} id={c.id} /><span class="quiet">{c.done ? t("favorites.done") : c.progress}</span></li>
      {/each}
    </ul>
  {/if}
</section>
