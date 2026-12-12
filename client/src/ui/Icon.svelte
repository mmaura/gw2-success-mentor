<script lang="ts">
  /** `label` : bulle au survol ; absent si un parent la porte. L'image reste décorative : le texte voisin dit la même chose. */
  let { src, size = 32, label }: { src: string | undefined; size?: number; label?: string | undefined } = $props();
</script>

{#if src}<img {src} alt="" title={label} width={size} height={size} loading="lazy" referrerpolicy="no-referrer" onerror={(e) => ((e.currentTarget as HTMLElement).hidden = true)} />{/if}
