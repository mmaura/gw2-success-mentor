<script lang="ts">
  import type { Recommendation } from "../../../engine/src/index.ts";
  import type { App } from "../app/app.svelte.ts";
  import type { Content } from "../app/content.ts";
  import { cardOf, doubtTexts, eventOf, focusText, iconUrl, isMap, labelOf, lineagesOf, name, passingText, placeName, waypointsOf, whyTexts, type Waypoint } from "../app/view.ts";
  import { hour, t } from "../i18n/i18n.ts";
  import Choice from "./Choice.svelte";
  import Gains from "./Gains.svelte";
  import Icon from "./Icon.svelte";
  import Worth from "./Worth.svelte";
  import Story from "./Story.svelte";
  import Star from "./Star.svelte";
  import Links from "./Links.svelte";
  import MapView from "./MapView.svelte";

  let { app, content, result }: { app: App; content: Content; result: Recommendation } = $props();
  const SHOWN = 6;
  const LINEAGES = 3;

  const next = $derived(result.next);
  const label = $derived(next ? labelOf(content, next.state) : null);
  const cards = $derived(label ? label.achievements.map((id) => cardOf(content, result.situation.objectives, id)) : []);
  const event = $derived(next ? eventOf(content, next.state.action) : undefined);
  const time = $derived(next?.why.find((w) => w.code === "EVENT_OPEN" || w.code === "EVENT_SOON"));
  const why = $derived(next ? whyTexts(content, next) : []);
  const doubts = $derived(next ? doubtTexts(content, next) : []);
  const waypoints = $derived(next ? waypointsOf(content, next.state.action) : { list: [], sorted: false });
  // Plusieurs étapes d'un même succès : une seule ligne.
  const nearby = $derived([...Map.groupBy(result.nearby, (a) => labelOf(content, a).title).values()].map((list) => ({ first: list[0]!, steps: list.length })));
  const upcoming = $derived(result.upcoming);
  const pin = $derived(content.icons.waypoint && iconUrl(content.icons.waypoint));
  // Un même chemin peut venir de plusieurs succès.
  const lineages = $derived([...new Map((label?.achievements ?? []).flatMap((id) => lineagesOf(content, id)).map((p) => [p.join(), p])).values()]);
  const worth = $derived(next && result.goal?.worth.get(next.state.action));
  let copied = $state("");

  const title = (id: string): string => name(content, `objectives.${id}`);

  async function copy(w: Waypoint): Promise<void> {
    try {
      await navigator.clipboard.writeText(w.code);
      copied = t("now.copied");
    } catch {
      copied = t("now.uncopied", { code: w.code });
    }
  }
  // Une nouvelle action efface l'annonce de copie.
  $effect(() => {
    void next?.state.action;
    copied = "";
  });
</script>

<section class="card now" aria-labelledby="now">
  <h2 id="now">{t("now")}</h2>
  {#if next && label}
    {#each cards as c (c.id)}
      <div class="head">
        <Icon src={c.icon} size={cards.length > 2 ? 40 : 56} label={c.name} />
        <div><h1 class:small={cards.length > 2}>{c.name}</h1><span class="quiet">{c.progress}{c.category ? ` · ${c.category}` : ""}</span> <Gains {content} ids={[c.id]} /></div>
        <Story {content} id={c.id} />
        <Links {content} id={c.id} />
        <Star {app} id={c.id} name={c.name} />
      </div>
    {:else}
      <h1>{label.title}</h1>
    {/each}
    {#if next.state.favorites.length > 0}
      <p class="gold">{focusText(content, app.mode, next.state.favorites)}</p>
      {#if next.state.passing.length > 0}<p class="passing">{passingText(content, next.state.passing)}</p>{/if}
    {/if}

    {#if result.goal && worth}<p class="gold"><Worth {content} goal={result.goal.value} {worth} action={next.state.action} /></p>{/if}

    {#if label.task}
      <div><h3>{t("now.task")}</h3><p class="task">{label.task}</p></div>
    {/if}

    {#if event}
      <div class="event">
        <div class="head">
          <Icon src={content.icons.special_event && iconUrl(content.icons.special_event)} size={32} label={t("event")} />
          <div>
            <h3>{t("event")}</h3>
            <b>{event.name}</b>
            <small>{time && "from" in time ? t(time.code === "EVENT_OPEN" ? "event.open" : "event.soon", { from: hour(time.from), until: hour(time.until) }) : t("event.unknown")}</small>
            {#if event.meta}<small>{t("event.meta", { name: event.meta })}</small>{/if}
          </div>
        </div>
        {#if event.before.length > 0}
          <p class="quiet">{t("event.chain")}</p>
          <ol class="chain">
            {#each event.before as step, i (i)}<li>{step}</li>{/each}
            <li aria-current="step"><b>{event.name}</b> <span class="gold">({t("event.this")})</span></li>
          </ol>
        {/if}
      </div>
    {/if}

    {#if label.missing.length > 0}
      <p>
        <span class="quiet">{t("now.missing")} :</span>
        {label.missing.slice(0, SHOWN).map((m) => m.name).join(", ")}
        {#if label.missing.length > SHOWN}{t("now.more", { n: label.missing.length - SHOWN })}{/if}
      </p>
      <details>
        <summary>{t("now.details")}</summary>
        <ul class="missing">{#each label.missing as m, i (i)}<li>{m.name}{#if m.hint}<small>{m.hint}</small>{/if}</li>{/each}</ul>
      </details>
    {/if}

    {#if isMap(next.place)}<p class="place">{placeName(content, next.place)}</p>{/if}
    {#if waypoints.target || waypoints.list.length > 0}
      {#key next.state.action}<MapView spot={waypoints} {pin} {copied} {copy} />{/key}
    {/if}
    {#if waypoints.list[0] && !waypoints.sorted}
      <div>
        <h3>{t("now.unsorted")}</h3>
        <div class="row">{#each waypoints.list as w (w.code)}<button class="icon" onclick={() => copy(w)}><Icon src={pin} size={24} label={t("waypoint")} />{w.name}</button>{/each}</div>
      </div>
    {:else if waypoints.list[0]}
      {@const [first, ...rest] = waypoints.list}
      <button class="icon" onclick={() => copy(first)}><Icon src={pin} size={24} label={t("waypoint")} />{t("now.copy", { name: first.name })}</button>
      {#if rest.length > 0}
        <details>
          <summary>{t("now.other")}</summary>
          <div class="row">{#each rest as w (w.code)}<button class="icon" onclick={() => copy(w)}><Icon src={pin} size={24} label={t("waypoint")} />{w.name}</button>{/each}</div>
        </details>
      {/if}
    {/if}
    <p class="quiet" role="status">{copied}</p>

    <div class="row">
      <button class="main" onclick={() => app.complete(next)}>{t("now.done")}</button>
      <button onclick={() => app.refuse(next.state)}>{t("now.later")}</button>
    </div>

    {#if lineages.length > 0}
      <div>
        <h3>{t("now.partOf")}</h3>
        <ul>
          {#each lineages.slice(0, LINEAGES) as path (path.join())}
            <li>{#each path as id, i (id)}{#if i > 0}<span class="quiet"> › </span>{/if}<span class:gold={app.saved.favorites.includes(id)}>{app.saved.favorites.includes(id) ? "★ " : ""}{title(id)}</span> <Gains {content} ids={[id]} />{/each}</li>
          {/each}
        </ul>
        {#if lineages.length > LINEAGES}<small>{t("now.more", { n: lineages.length - LINEAGES })}</small>{/if}
      </div>
    {/if}
    {#if why.length > 0}
      <div><h3>{t("now.why")}</h3><ul class="plain">{#each why as text, i (i)}<li>{text}</li>{/each}</ul></div>
    {/if}
    {#if doubts.length > 0}
      <div><h3 class="doubt">{t("now.doubt")}</h3><ul class="plain">{#each doubts as text, i (i)}<li>{text}</li>{/each}</ul></div>
    {/if}
  {:else}
    <p>{t("now.none")}</p>
    {#if upcoming}<p>{t("now.upcoming", { action: eventOf(content, upcoming.action)?.name ?? content.texts[`actions.${upcoming.action}.title`] ?? upcoming.action, hour: hour(upcoming.from) })}</p>{/if}
  {/if}
  {#if app.refused > 0}
    <p class="quiet">{t("refused", { n: app.refused })} <button class="link" onclick={app.restore}>{t("refused.restore")}</button></p>
  {/if}
</section>

{#if next && nearby.length > 0}
  <section class="card">
    <h2>{t("nearby")}{isMap(next.place) ? ` : ${placeName(content, next.place)}` : ""}</h2>
    <ul class="choices">
      {#each nearby.slice(0, 5) as a (a.first.action)}<Choice {app} {content} goal={result.goal} state={a.first} steps={a.steps} place={next.place} />{/each}
    </ul>
    {#if nearby.length > 5}
      <details>
        <summary>{t("now.more", { n: nearby.length - 5 })}</summary>
        <ul class="choices">{#each nearby.slice(5) as a (a.first.action)}<Choice {app} {content} goal={result.goal} state={a.first} steps={a.steps} place={next.place} />{/each}</ul>
      </details>
    {/if}
  </section>
{/if}
{#if next && result.alternatives.length > 0}
  <section class="card">
    <h2>{t("otherwise")}</h2>
    <ul class="choices">
      {#each result.alternatives as p (p.state.action)}<Choice {app} {content} goal={result.goal} state={p.state} place={p.place} proposal={p} />{/each}
    </ul>
  </section>
{/if}
