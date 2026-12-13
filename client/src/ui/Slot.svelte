<script lang="ts">
  import type { App } from "../app/app.svelte.ts";
  import type { Slot } from "../app/calendar.ts";
  import type { Content } from "../app/content.ts";
  import { iconOf, iconUrl, name, type Waypoint } from "../app/view.ts";
  import { hour, t } from "../i18n/i18n.ts";
  import Gains from "./Gains.svelte";
  import Icon from "./Icon.svelte";
  import Links from "./Links.svelte";
  import Star from "./Star.svelte";
  import Story from "./Story.svelte";

  /** Un créneau de « Dans l'heure », du mode *Farm* ou de « Horaires » ; `rewards` : ligne « Garanti » (D97). */
  let { app, content, s, rewards = false, copy }: { app: App; content: Content; s: Slot; rewards?: boolean; copy: (w: Waypoint) => void } = $props();
  const pin = $derived(content.icons.waypoint && iconUrl(content.icons.waypoint));
  const first = $derived(s.achievements[0]);
  // Quantité du wiki, en texte libre (« 2-8, 10 ») : entre parenthèses si ce n'est ni un nombre ni une fourchette.
  const quantity = (q: string): string => (q === "1" ? "" : /^\d+(-\d+)?$/.test(q) ? ` ×${q}` : ` (${q})`);
</script>

<li class:running={s.running}>
  <div class="head">
    <Icon src={first && iconOf(content, first)} size={36} label={first && name(content, `objectives.${first}`)} />
    <div>
      <strong>{s.name}</strong> <Gains {content} ids={s.achievements} />
      <small>
        <span class="when">
          {#if s.running}{t("soon.running", { until: hour(s.until) })}
          {:else}{t("soon.at", { from: hour(s.from), n: Math.ceil((s.from - app.now) / 60_000) })}{/if}
        </span>{#if s.map}{" · "}{s.map}{/if}
      </small>
    </div>
    <Story {content} id={first} />
    {#if first}
      <Links {content} id={first} />
      <Star {app} id={first} name={name(content, `objectives.${first}`)} />
    {/if}
  </div>
  {#if rewards && s.rewards.length > 0}
    <small class="rewards">{t("farm.rewards")} {s.rewards.map((r) => `${r.name}${quantity(r.qty)}${r.limit ? ` (${t(`farm.limit.${r.limit}`)})` : ""}`).join(" · ")}</small>
  {/if}
  {#if s.waypoint}<button class="icon" onclick={() => s.waypoint && copy(s.waypoint)}><Icon src={pin} size={24} label={t("waypoint")} />{t("now.copy", { name: s.waypoint.name })}</button>{/if}
</li>
