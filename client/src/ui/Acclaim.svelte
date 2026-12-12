<script lang="ts">
  import type { Content } from "../app/content.ts";
  import { iconUrl } from "../app/view.ts";
  import { amount, t } from "../i18n/i18n.ts";
  import Icon from "./Icon.svelte";

  let { content, n }: { content: Content; n: number } = $props();
  const coin = $derived(content.vault ? iconUrl(content.vault.currency.icon) : undefined);
</script>

<span class="worth" role="img" aria-label={t("goal.gain.acclaim", { n })} title={t("goal.gain.acclaim", { n })}>{amount(n)}<Icon src={coin} size={18} /></span>
