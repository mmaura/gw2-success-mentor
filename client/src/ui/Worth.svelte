<script lang="ts">
  import type { Worth } from "../../../engine/src/index.ts";
  import type { Content } from "../app/content.ts";
  import { chestBy, resoldBy, worthOf } from "../app/view.ts";
  import Gain from "./Gain.svelte";

  let { content, goal, worth, action }: { content: Content; goal: string; worth: Worth; action: string } = $props();
</script>

<Gain {content} gain={worthOf(goal, worth, (value) => goal === "coins" && resoldBy(content, action, value), (value) => (goal === "coins" ? chestBy(content, action, value) : undefined))} />
