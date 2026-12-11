<script lang="ts">
  import type { App } from "../app/app.svelte.ts";
  import { isMap, maps, placeName } from "../app/view.ts";
  import { day, hour, t } from "../i18n/i18n.ts";

  let { app }: { app: App } = $props();
  const places = $derived(app.content ? maps(app.content) : []);
  const place = $derived(app.saved.place ?? "");
  const at = $derived(app.reading?.at);
</script>

<header>
  <label>
    {t("who")}
    <select value={app.saved.character ?? ""} onchange={(e) => app.playAs(e.currentTarget.value || undefined)}>
      <option value="">{t("who.none")}</option>
      {#each app.reading?.characters ?? [] as name (name)}<option value={name}>{name}</option>{/each}
    </select>
  </label>
  <label>
    {t("where")}
    <select value={place} onchange={(e) => app.moveTo(e.currentTarget.value || undefined)}>
      <option value="">{t("where.none")}</option>
      {#if place && app.content && !isMap(place)}<option value={place}>{placeName(app.content, place)}</option>{/if}
      {#each places as p (p.place)}<option value={p.place}>{p.name}</option>{/each}
    </select>
  </label>
  <span class="read">
    <span class="quiet">
      {#if at === undefined}{t("read.never")}
      {:else if day(at) === day(app.now)}{t("read.at", { hour: hour(at) })}
      {:else}{t("read.on", { date: day(at), hour: hour(at) })}{/if}
    </span>
    <button disabled={app.busy} onclick={() => app.refresh()}>{app.busy ? t("read.running") : t("read.again")}</button>
  </span>
</header>
