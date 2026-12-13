<script lang="ts">
  import type { ActionState, Proposal, Recommendation } from "../../../engine/src/index.ts";
  import type { App } from "../app/app.svelte.ts";
  import type { Content } from "../app/content.ts";
  import { episodeOf, eventOf, focusText, isMap, objectiveIcon, labelOf, name, passingText, outsideVault, placeName } from "../app/view.ts";
  import { hour, t } from "../i18n/i18n.ts";
  import Clock from "./Clock.svelte";
  import Gains from "./Gains.svelte";
  import Icon from "./Icon.svelte";
  import Worth from "./Worth.svelte";
  import Story from "./Story.svelte";
  import VaultSteps from "./VaultSteps.svelte";

  let { app, content, state, place, proposal, steps = 1, goal = null }: { app: App; content: Content; state: ActionState; place: string; proposal?: Proposal; steps?: number; goal?: Recommendation["goal"] } = $props();
  const label = $derived(labelOf(content, state));
  const event = $derived(eventOf(content, state.action));
  const episode = $derived(episodeOf(content, state.action));
  const time = $derived(proposal?.why.find((w) => w.code === "EVENT_OPEN" || w.code === "EVENT_SOON"));
  const worth = $derived(goal?.worth.get(state.action));
  const first = $derived(label.achievements[0]);
</script>

<li>
  <Icon src={first && objectiveIcon(content, first)} size={36} label={first && name(content, `objectives.${first}`)} />
  <div>
    {#if app.mode === "routine"}<Clock {content} ids={label.achievements} now={app.now} />{/if}<b>{label.title}</b>{#if label.achievements.length > 1}<span class="quiet">&nbsp;{t("now.others", { n: label.achievements.length - 1 })}</span>{/if}
    <Gains {content} ids={outsideVault(content, label.achievements)} />
    <VaultSteps {app} {content} actions={[state.action]} />
    {#if state.favorites.length > 0}
      <small class="gold">{focusText(content, app.mode, state.favorites)}</small>
      {#if state.passing.length > 0}<small class="passing">{passingText(content, state.passing)}</small>{/if}
    {/if}
    {#if goal && worth}<small class="gold"><Worth {content} goal={goal.value} {worth} action={state.action} /></small>{/if}
    {#if episode}<small>{episode}</small>{/if}
    {#if event}<small>{t("event")} : {event.name}</small>{/if}
    {#if steps > 1}<small>{t("now.steps", { n: steps })}</small>
    {:else if label.task}<small class="clamp">{label.task}</small>{/if}
    {#if proposal && isMap(place)}<small class="where">{placeName(content, place)}</small>{/if}
    {#if time && "from" in time}<small>{t(time.code === "EVENT_OPEN" ? "event.open" : "event.soon", { from: hour(time.from), until: hour(time.until) })}</small>{/if}
  </div>
  <Story {content} id={first} />
  <button onclick={() => app.choose(state.action, place)}>{t("choose")}</button>
</li>
