<script lang="ts">
  import type { Content } from "../app/content.ts";
  import { inStory, iconUrl } from "../app/view.ts";
  import { t } from "../i18n/i18n.ts";
  import Icon from "./Icon.svelte";

  let { content, id }: { content: Content; id: string | undefined } = $props();
</script>

{#if id !== undefined && inStory(content, id)}<span class="story" role="img" aria-label={t("story")} title={t("story")}><Icon src={content.icons.story && iconUrl(content.icons.story)} size={24} /></span>{/if}
