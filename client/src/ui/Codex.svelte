<script lang="ts">
  import type { ObjectiveStates } from "../../../engine/src/index.ts";
  import type { App } from "../app/app.svelte.ts";
  import { elementsOf, entriesOf, REWARDS, SCOPES, search, SORTS, STATUSES, treeOf, type Filter } from "../app/codex.ts";
  import type { Content } from "../app/content.ts";
  import { cardOf, name, requirementOf } from "../app/view.ts";
  import { t } from "../i18n/i18n.ts";
  import Festival from "./Festival.svelte";
  import Gains from "./Gains.svelte";
  import Icon from "./Icon.svelte";
  import Story from "./Story.svelte";
  import Star from "./Star.svelte";
  import Links from "./Links.svelte";

  let { app, content, objectives }: { app: App; content: Content; objectives: ObjectiveStates } = $props();
  const PAGE = 50;
  let filter = $state<Filter>({ query: "", scope: "all", status: "all", reward: "any", sort: "game" });
  let shown = $state(PAGE);
  let open = $state("");

  const entries = $derived(entriesOf(content));
  const tree = $derived(treeOf(content, entries, objectives));
  const found = $derived(search(entries, objectives, app.saved.favorites, filter));
  const bits = $derived(new Map((app.reading?.achievements ?? []).map((r) => [r.id, r.bits ?? []])));

  function pick(place: Pick<Filter, "group" | "category">): void {
    const { group: _g, category: _c, ...rest } = filter;
    filter = { ...rest, ...place };
  }
  /** Choisir un groupe l'ouvre ; seul un groupe déjà choisi se replie. */
  function pickGroup(event: MouseEvent & { currentTarget: HTMLElement }, group: string): void {
    const details = event.currentTarget.parentElement as HTMLDetailsElement;
    if (filter.group !== group && details.open) event.preventDefault();
    pick({ group });
  }
  const place = $derived(
    filter.group !== undefined ? name(content, `groups.${filter.group}`)
    : filter.category !== undefined ? name(content, `categories.${filter.category}`)
    : t("codex.everything"));
  $effect(() => {
    void JSON.stringify(filter);
    shown = PAGE;
  });
</script>

<div class="codex">
  <nav class="card" aria-label={t("codex.categories")}>
    <button class="leaf" aria-pressed={filter.group === undefined && filter.category === undefined} onclick={() => pick({})}>{t("codex.everything")}</button>
    {#each tree as g (g.id)}
      <details>
        <summary aria-current={filter.group === g.id} onclick={(e) => pickGroup(e, g.id)}>{g.name} <span class="quiet">{g.done}/{g.total}</span></summary>
        {#each g.categories as c (c.id)}
          <button class="leaf" aria-pressed={filter.category === c.id} onclick={() => pick({ category: c.id })}><Icon src={c.icon} size={28} label={c.name} /><span>{c.name}</span><span class="quiet">{c.done}/{c.total}</span></button>
        {/each}
      </details>
    {/each}
  </nav>

  <section class="card">
    <div class="filters">
      <label class="wide">{t("codex.search")}<input id="codex-search" type="search" placeholder={t("codex.hint")} autocomplete="off" bind:value={filter.query} /></label>
      <label>{t("codex.scope")}<select bind:value={filter.scope}>{#each SCOPES as x (x)}<option value={x}>{t(`codex.scope.${x}`)}</option>{/each}</select></label>
      <label>{t("codex.status")}<select bind:value={filter.status}>{#each STATUSES as x (x)}<option value={x}>{t(`codex.status.${x}`)}</option>{/each}</select></label>
      <label>{t("codex.reward")}<select bind:value={filter.reward}>{#each REWARDS as x (x)}<option value={x}>{t(`codex.reward.${x}`)}</option>{/each}</select></label>
      <label>{t("codex.sort")}<select bind:value={filter.sort}>{#each SORTS as x (x)}<option value={x}>{t(`codex.sort.${x}`)}</option>{/each}</select></label>
    </div>
    <p class="quiet" role="status">
      {place} · {found.length === 0 ? t("codex.none") : t("codex.found", { n: found.length })}
      {#if filter.sort === "nearest"}<small>{t("codex.difficulty")}</small>{/if}
    </p>
    <ul class="entries">
      {#each found.slice(0, shown) as e (e.id)}
        {@const o = objectives.get(e.id)}
        {@const c = cardOf(content, objectives, e.id)}
        <!-- Les pièces sont déjà dans les gains. -->
        {@const rewards = e.rewards.filter((r) => r.type !== "Coins")}
        <li class:done={c.done}>
          <div class="head">
            <Icon src={e.icon} size={44} label={e.name} />
            <div>
              <button class="name" aria-expanded={open === e.id} onclick={() => (open = open === e.id ? "" : e.id)}>{e.name}</button>
              <small>{c.category}</small> <Festival {content} id={e.id} now={app.now} /> <Gains {content} ids={[e.id]} />
              {#if o && !c.done && o.current !== null && o.target > 1}<progress max={o.target} value={o.current}></progress>{/if}
              {#if rewards.length > 0}
                <div class="rewards">{#each rewards as r, i (i)}<span><Icon src={r.icon} size={22} label={r.name} />{r.name}</span>{/each}</div>
              {/if}
            </div>
            <span class="quiet">{c.done ? t("codex.done") : c.progress}</span>
            <Story {content} id={e.id} />
            <Links {content} id={e.id} />
            <Star {app} id={e.id} name={e.name} />
          </div>
          {#if open === e.id}
            {@const api = content.objectives[e.id]?.api}
            {@const elements = elementsOf(content, e.id, (api !== undefined && bits.get(api)) || [], c.done)}
            {@const members = content.pack.objectives[e.id]?.members ?? []}
            <div class="more">
              {#if requirementOf(content, e.id)}<p class="detail">{requirementOf(content, e.id)}</p>{/if}
              {#if members.length > 0}
                <h3>{t("codex.members")}</h3>
                <ul>{#each members as m (m)}{@const mc = cardOf(content, objectives, m)}<li class="element" class:done={mc.done}><Icon src={mc.icon} size={24} label={mc.name} /><span>{mc.name}</span><Gains {content} ids={[m]} /><Story {content} id={m} /><span class="quiet">{mc.done ? t("codex.done") : mc.progress}</span></li>{/each}</ul>
              {/if}
              {#if elements.length > 0}
                <h3>{t("codex.elements")}</h3>
                <ul>{#each elements as x, i (i)}<li class="element" class:done={x.done}><span>{x.name}{#if x.hint}<small>{x.hint}</small>{/if}</span>{#if x.done}<span class="quiet">{t("codex.obtained")}</span>{/if}</li>{/each}</ul>
              {/if}
            </div>
          {/if}
        </li>
      {/each}
    </ul>
    {#if found.length > shown}<button onclick={() => (shown += PAGE)}>{t("codex.more")}</button>{/if}
  </section>
</div>
