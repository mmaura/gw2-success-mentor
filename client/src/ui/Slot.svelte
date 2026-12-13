<script lang="ts">
  import type { App } from "../app/app.svelte.ts";
  import type { Slot } from "../app/calendar.ts";
  import type { Content } from "../app/content.ts";
  import { eventActions, familyIcon, iconOf, iconUrl, name, outsideVault, type Waypoint } from "../app/view.ts";
  import { hour, t } from "../i18n/i18n.ts";
  import Gains from "./Gains.svelte";
  import Icon from "./Icon.svelte";
  import Links from "./Links.svelte";
  import Star from "./Star.svelte";
  import Story from "./Story.svelte";
  import VaultSteps from "./VaultSteps.svelte";

  /** Un créneau de « Dans l'heure », du mode *Farm* ou de « Horaires » ; `rewards` : ligne « Garanti » (D97). */
  let { app, content, s, rewards = false, copy }: { app: App; content: Content; s: Slot; rewards?: boolean; copy: (w: Waypoint) => void } = $props();
  const pin = $derived(content.icons.waypoint && iconUrl(content.icons.waypoint));
  const first = $derived(s.achievements[0]);
  // Quantité du wiki, en texte libre (« 2-8, 10 ») : entre parenthèses si ce n'est ni un nombre ni une fourchette.
  const quantity = (q: string): string => (q === "1" ? "" : /^\d+(-\d+)?$/.test(q) ? ` ×${q}` : ` (${q})`);
</script>

<li class:running={s.running}>
  <div class="head">
    <Icon src={familyIcon(content, s.family) ?? (first && iconOf(content, first))} size={36} label={t(`family.${s.family}`)} />
    <div>
      <small class="kind">{t(`family.${s.family}`)}</small>
      <strong>{s.name}</strong> <Gains {content} ids={outsideVault(content, s.achievements)} />
      <small>
        <span class="when">
          {#if s.running}{t("soon.running", { until: hour(s.until) })}
          {:else}{t("soon.at", { from: hour(s.from), n: Math.ceil((s.from - app.now) / 60_000) })}{/if}
        </span>{#if s.map}{" · "}<span class="where">{s.map}</span>{/if}
      </small>
      <VaultSteps {app} {content} actions={eventActions(content, s.event)} />
    </div>
    <Story {content} id={first} />
    <!-- Point de passage, favori, liens : une colonne ; le nom du point de passage en bulle. -->
    <div class="aside">
      {#if s.waypoint}<button class="icon waypoint" aria-label={t("now.copy", { name: s.waypoint.name })} onclick={() => s.waypoint && copy(s.waypoint)}><Icon src={pin} size={24} label={t("now.copy", { name: s.waypoint.name })} /></button>{/if}
      {#if first}
        <Star {app} id={first} name={name(content, `objectives.${first}`)} />
        <Links {content} id={first} />
      {/if}
    </div>
  </div>
  {#if rewards && s.rewards.length > 0}
    <small class="rewards">{t("farm.rewards")} {s.rewards.map((r) => `${r.name}${quantity(r.qty)}${r.limit ? ` (${t(`farm.limit.${r.limit}`)})` : ""}`).join(" · ")}</small>
  {/if}
</li>
