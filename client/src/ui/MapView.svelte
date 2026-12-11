<script lang="ts">
  import { frame, pan, tilesOf, toScreen, zoom, type Point, type View } from "../app/map.ts";
  import type { Waypoint, Waypoints } from "../app/view.ts";
  import { t } from "../i18n/i18n.ts";

  let { spot, pin, copied, copy }: { spot: Waypoints; pin: string | undefined; copied: string; copy: (w: Waypoint) => void } = $props();
  const STEP = 1.5;
  /** Déplacement, en pixels, en deçà duquel un appui reste un clic. */
  const STILL = 5;

  let width = $state(0);
  let height = $state(0);
  let full = $state(false);
  let moved = $state.raw<View | null>(null);
  let dragging = false;
  let box: HTMLElement;
  let toggle: HTMLButtonElement;
  const fingers = new Map<number, Point>();

  const size = $derived({ width, height });
  // Cible connue : elle et son point de passage ; sinon tous les points de passage.
  const points = $derived(spot.target ? [spot.target.coord, ...spot.list.slice(0, 1).map((w) => w.coord)] : spot.list.map((w) => w.coord));
  const view = $derived(moved ?? frame(points, { width: Math.max(1, width), height: Math.max(1, height) }));
  const ready = $derived(width > 0 && height > 0);
  const target = $derived(spot.target && toScreen(view, size, spot.target.coord));

  const at = (e: MouseEvent): Point => {
    const { left, top } = box.getBoundingClientRect();
    return [e.clientX - left, e.clientY - top];
  };
  const gap = (): number => {
    const [a, b] = [...fingers.values()];
    return Math.hypot(a![0] - b![0], a![1] - b![1]);
  };

  function down(e: PointerEvent): void {
    if (e.button !== 0) return;
    if (fingers.size === 0) dragging = false;
    if (fingers.size < 2) fingers.set(e.pointerId, at(e));
  }
  function move(e: PointerEvent): void {
    const before = fingers.get(e.pointerId);
    if (!before) return;
    const now = at(e);
    if (!dragging && fingers.size === 1 && Math.hypot(now[0] - before[0], now[1] - before[1]) < STILL) return;
    // Capturer dès l'appui empêcherait de cliquer un point de passage.
    if (!dragging) box.setPointerCapture(e.pointerId);
    dragging = true;
    const apart = fingers.size === 2 ? gap() : 0;
    fingers.set(e.pointerId, now);
    if (fingers.size === 1) moved = pan(view, now[0] - before[0], now[1] - before[1]);
    else if (gap() > 0) {
      const [a, b] = [...fingers.values()];
      moved = zoom(view, size, apart / gap(), [(a![0] + b![0]) / 2, (a![1] + b![1]) / 2]);
    }
  }
  const up = (e: PointerEvent): void => void fingers.delete(e.pointerId);

  // Carte réduite : la molette fait défiler la page.
  function wheel(e: WheelEvent): void {
    if (!full) return;
    e.preventDefault();
    moved = zoom(view, size, e.deltaY > 0 ? STEP : 1 / STEP, at(e));
  }
  function choose(w: Waypoint): void {
    if (!dragging) copy(w);
  }
  function resize(to: boolean): void {
    full = to;
    moved = null;
    toggle.focus();
  }
  function key(e: KeyboardEvent): void {
    if (full && e.key === "Escape") resize(false);
  }
  $effect(() => {
    document.body.classList.toggle("locked", full);
    return () => document.body.classList.remove("locked");
  });
</script>

<svelte:window onkeydown={key} />

<div class="map" class:full role="group" aria-label={t("map")} bind:this={box} bind:clientWidth={width} bind:clientHeight={height}
  onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up} onpointerleave={up} onwheel={wheel}>
  {#if ready}
    <svg viewBox="0 0 {width} {height}" {width} {height}>
      {#each tilesOf(view, size) as tile (tile.url)}<image href={tile.url} x={tile.x} y={tile.y} width={tile.size + 0.5} height={tile.size + 0.5} />{/each}
      {#if target}
        <g class="target" class:vague={!spot.target?.exact}><circle cx={target[0]} cy={target[1]} r={spot.target?.exact ? 14 : 34} /><circle class="dot" cx={target[0]} cy={target[1]} r="4" /></g>
      {/if}
      {#each spot.list as w (w.code)}
        {@const [x, y] = toScreen(view, size, w.coord)}
        <g class="pin" role="button" tabindex="0" aria-label={t("now.copy", { name: w.name })} onclick={() => choose(w)} onkeydown={(e) => e.key === "Enter" && copy(w)}>
          <circle cx={x} cy={y} r="18" />
          {#if pin}<image href={pin} x={x - 16} y={y - 16} width="32" height="32" />{/if}
          <title>{w.name}</title>
          <!-- Carte réduite : le seul nom utile, sinon ils se chevauchent. -->
          {#if full || (spot.sorted && w === spot.list[0])}<text x={x} y={y + 30} text-anchor="middle">{w.name}</text>{/if}
        </g>
      {/each}
    </svg>
  {/if}
  <div class="tools">
    <button bind:this={toggle} aria-label={t(full ? "map.reduce" : "map.full")} title={t(full ? "map.reduce" : "map.full")} onclick={() => resize(!full)}>{full ? "✕" : "⛶"}</button>
    <button aria-label={t("map.closer")} title={t("map.closer")} onclick={() => (moved = zoom(view, size, 1 / STEP))}>+</button>
    <button aria-label={t("map.farther")} title={t("map.farther")} onclick={() => (moved = zoom(view, size, STEP))}>−</button>
    <button aria-label={t("map.center")} title={t("map.center")} onclick={() => (moved = null)}>◎</button>
  </div>
  <p class="legend">{copied || (spot.target ? t(spot.target.exact ? "map.exact" : "map.vague") : t("map.unknown"))}</p>
</div>
