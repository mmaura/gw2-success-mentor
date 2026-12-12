<script lang="ts">
  import type { App } from "../app/app.svelte.ts";
  import type { Content } from "../app/content.ts";
  import { changeLine } from "../app/view.ts";
  import { day, hour, t } from "../i18n/i18n.ts";
  import Gains from "./Gains.svelte";
  import Icon from "./Icon.svelte";

  let { app, content }: { app: App; content: Content } = $props();
  const PAGE = 20;
  const LINES = 30;
  let shown = $state(PAGE);
  const when = (at: number): string => t("journal.when", { date: day(at), hour: hour(at) });
</script>

<section class="card" aria-labelledby="journal">
  <h2 id="journal">{t("journal")}</h2>
  <p class="quiet">{t("journal.about")}{#if app.reading}&nbsp;{t("journal.last", { when: when(app.reading.at) })}{/if}</p>
  {#each app.journal.slice(0, shown) as entry (entry.at)}
    {@const lines = entry.changes.map((c) => changeLine(content, c))}
    <div class="entry">
      <h3>{when(entry.at)} <span class="quiet">({t("journal.since", { when: when(entry.since) })})</span></h3>
      <ul class="entries">
        {#each lines.slice(0, LINES) as line, i (i)}
          <li class="head">
            <Icon src={line.icon} size={32} label={line.name} />
            <div><b class:gold={line.done}>{line.name}</b>{#if line.id}&nbsp;<Gains {content} ids={[line.id]} />{/if}<small>{line.text}</small>{#if line.detail}<small>{line.detail}</small>{/if}</div>
          </li>
        {/each}
      </ul>
      {#if lines.length > LINES}<small>{t("now.more", { n: lines.length - LINES })}</small>{/if}
    </div>
  {:else}
    <p>{t("journal.none")}</p>
  {/each}
  <div class="row">
    {#if app.journal.length > shown}<button onclick={() => (shown += PAGE)}>{t("codex.more")}</button>{/if}
    {#if app.journal.length > 0}<button onclick={app.clearJournal}>{t("journal.clear")}</button>{/if}
  </div>
</section>
