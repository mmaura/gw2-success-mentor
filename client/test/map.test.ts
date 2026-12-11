import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { frame, pan, tilesOf, toScreen, zoom } from "../src/app/map.ts";

const size = { width: 600, height: 300 };

describe("carte", () => {
  test("cadrage : tout est visible, sans être collé au point seul", () => {
    const view = frame([[1000, 1000], [5000, 1500]], size);
    for (const p of [[1000, 1000], [5000, 1500]] as [number, number][]) {
      const [x, y] = toScreen(view, size, p);
      assert.ok(x > 0 && x < 600 && y > 0 && y < 300);
    }
    assert.deepEqual(frame([[1000, 1000]], size), { center: [1000, 1000], scale: 1.5 });
  });
  test("le zoom garde en place le lieu visé, et reste borné", () => {
    const view = { center: [5000, 5000] as [number, number], scale: 2 };
    const spot: [number, number] = [5000 + (100 - 300) * 2, 5000 + (50 - 150) * 2];
    assert.deepEqual(toScreen(zoom(view, size, 0.5, [100, 50]), size, spot), [100, 50]);
    assert.equal(zoom(view, size, 1e9).scale, 40);
  });
  test("déplacement", () => assert.deepEqual(pan({ center: [10, 10], scale: 2 }, 5, -5).center, [0, 20]));
  test("tuiles : couvrent l'écran, jamais hors du continent", () => {
    const tiles = tilesOf({ center: [35491, 30821], scale: 1 }, size);
    assert.ok(tiles.every((x) => x.size === 256) && tiles.some((x) => x.url.endsWith("/1/1/7/138/120.jpg")));
    assert.ok(Math.min(...tiles.map((x) => x.x)) <= 0 && Math.max(...tiles.map((x) => x.x + x.size)) >= 600);
    assert.ok(tilesOf({ center: [0, 0], scale: 1 }, size).every((x) => !x.url.includes("-")));
  });
});
