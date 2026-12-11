<script lang="ts">
  let { src, size = 32 }: { src: string | undefined; size?: number } = $props();
</script>

{#if src}<img {src} alt="" width={size} height={size} loading="lazy" referrerpolicy="no-referrer" onerror={(e) => ((e.currentTarget as HTMLElement).hidden = true)} />{/if}
