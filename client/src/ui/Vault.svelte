<script lang="ts">
  import type { App } from "../app/app.svelte.ts";
  import type { Content } from "../app/content.ts";
  import { iconUrl } from "../app/view.ts";
  import { TRACKS, vaultView } from "../app/vault.ts";
  import { amount, day, hour, t } from "../i18n/i18n.ts";
  import Icon from "./Icon.svelte";

  let { app, content }: { app: App; content: Content } = $props();
  const view = $derived(vaultView(content, app.reading));
  const coin = $derived(content.vault ? iconUrl(content.vault.currency.icon) : undefined);
  const title = (key: string, fallback: string): string => content.texts[key] ?? fallback;
  const PAGE = 30;
  let shown = $state(PAGE);
</script>

{#snippet acclaim(n: number)}<span class="worth" role="img" aria-label={t("goal.gain.acclaim", { n })} title={t("goal.gain.acclaim", { n })}>{amount(n)}<Icon src={coin} size={18} /></span>{/snippet}

<section class="card" aria-labelledby="vault">
  <h2 id="vault">{t("vault.title")}</h2>
  {#if !view}
    <p>{t(content.vault ? "vault.unread" : "vault.unpublished")}</p>
  {:else}
    <p class="quiet">
      {title("vault.season.title", "")} · {t("vault.until", { date: day(view.seasonEnd) })} · {t("vault.read", { date: day(view.at), hour: hour(view.at) })}
    </p>
    <p>{#if view.acclaim === undefined}<span class="quiet">{t("vault.nowallet")}</span>{:else}{t("vault.balance")} {@render acclaim(view.acclaim)}{/if}</p>
    {#each TRACKS as track (track)}
      {@const part = view.tracks[track]}
      <h3>{t(`vault.${track}`)}{#if part.meta}<span class="quiet">&nbsp;· {t("vault.meta", { current: Math.min(part.meta.current, part.meta.complete), complete: part.meta.complete })}{#if part.meta.claimed} · {t("vault.claimed")}{/if}</span>{#if part.meta.acclaim}&nbsp;{@render acclaim(part.meta.acclaim)}{/if}{/if}</h3>
      {#if part.lines.length === 0}
        <p class="quiet">{t("vault.empty")}</p>
      {:else}
        <ul class="entries">
          {#each part.lines as line (line.id)}
            <li class="head">
              <div>
                <b class:gold={line.state !== "TODO"}>{title(`objectives.${line.id}.title`, line.id)}</b>
                {#if line.acclaim > 0}&nbsp;{@render acclaim(line.acclaim)}{/if}
                <small>{line.track ? `${t(`vault.track.${line.track}`)} · ` : ""}{line.current}/{line.complete}{line.state === "TODO" ? "" : ` · ${t(`vault.${line.state === "CLAIM" ? "claim" : "claimed"}`)}`}</small>
              </div>
            </li>
          {/each}
        </ul>
      {/if}
    {/each}
    <h3>{t("vault.shop")}</h3>
    <ul class="entries">
      {#each view.shop.slice(0, shown) as x (x.id)}
        {@const icon = content.vault?.items[String(x.item)]?.icon}
        <li class="head">
          <Icon src={icon === undefined ? undefined : iconUrl(icon)} size={32} />
          <div>
            <b class:gold={x.affordable === true}>{x.count > 1 ? `${x.count} × ` : ""}{title(`items.${x.item}.title`, t("vault.item", { id: x.item }))}</b>
            &nbsp;{@render acclaim(x.cost)}
            <small>{t(`vault.type.${x.type}`)}{#if x.limit !== undefined} · {t("vault.bought", { purchased: x.purchased, limit: x.limit })}{/if}</small>
          </div>
        </li>
      {/each}
    </ul>
    {#if view.shop.length > shown}<button onclick={() => (shown += PAGE)}>{t("codex.more")}</button>{/if}
  {/if}
</section>
