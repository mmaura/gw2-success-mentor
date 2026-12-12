<script lang="ts">
  import type { App } from "../app/app.svelte.ts";
  import { day, hour, t } from "../i18n/i18n.ts";

  let { app }: { app: App } = $props();
  const at = $derived(app.reading?.at);
  const text = $derived.by(() => {
    const state = app.freshness;
    if (state === "RUNNING") return t("read.running");
    if (state === "FAILED") return t("read.failed");
    if (at === undefined) return t("read.never");
    if (state === "OLD") return t("read.old", { when: day(at) === day(app.now) ? hour(at) : `${day(at)} ${hour(at)}` });
    const n = Math.floor((app.now - at) / 60_000);
    return n < 1 ? t("read.now") : t("read.ago", { n });
  });
</script>

<button class="reading {app.freshness.toLowerCase()}" disabled={app.busy} title={t("read.again")} aria-live="polite" onclick={() => app.refresh()}>
  <span aria-hidden="true">↻</span> {text}
</button>
