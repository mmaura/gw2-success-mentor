<script lang="ts">
  import type { App } from "../app/app.svelte.ts";
  import { slotsAt } from "../app/calendar.ts";
  import type { Content } from "../app/content.ts";
  import { iconOf, iconUrl, name, type Waypoint } from "../app/view.ts";
  import { hour, t } from "../i18n/i18n.ts";
  import Gains from "./Gains.svelte";
  import Icon from "./Icon.svelte";
  import Links from "./Links.svelte";
  import Star from "./Star.svelte";
  import Story from "./Story.svelte";

  let { app, content }: { app: App; content: Content } = $props();
  const SHOWN = 2;
  const slots = $derived(slotsAt(content, app.now));
  const pin = $derived(content.icons.waypoint && iconUrl(content.icons.waypoint));
  let all = $state(false);
  let copied = $state("");

  async function copy(w: Waypoint): Promise<void> {
    try {
      await navigator.clipboard.writeText(w.code);
      copied = t("now.copied");
    } catch {
      copied = t("now.uncopied", { code: w.code });
    }
  }
</script>

<section class="card soon" class:all aria-labelledby="soon">
  <h2 id="soon">{t("soon.title")}</h2>
  {#if slots.length === 0}
    <p class="quiet">{t("soon.none")}</p>
  {:else}
    <ul class="slots">
      {#each slots as s (s.event)}
        {@const first = s.achievements[0]}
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
          {#if s.waypoint}<button class="icon" onclick={() => s.waypoint && copy(s.waypoint)}><Icon src={pin} size={24} label={t("waypoint")} />{t("now.copy", { name: s.waypoint.name })}</button>{/if}
        </li>
      {/each}
    </ul>
    {#if slots.length > SHOWN}
      <button class="link others" onclick={() => (all = !all)}>{all ? t("soon.less") : t("soon.more", { n: slots.length - SHOWN })}</button>
    {/if}
    <p class="quiet" role="status">{copied}</p>
    {#if slots.some((s) => s.probable)}<small>{t("soon.probable")}</small>{/if}
  {/if}
  <small>{t("soon.scope")}</small>
</section>
