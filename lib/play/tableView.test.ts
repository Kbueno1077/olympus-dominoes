import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { DEFAULT_LAYOUT_PREFS } from "./layoutChain";
import { layoutTableChain, tableView, TILE_DEPTH } from "./tableView";
import { buildSet, shuffleTiles } from "./tiles";

describe.each([false, true])("3D table (overhead: %s)", (overhead) => {
  it.each([[390, 724], [844, 280], [1280, 660]])(
    "keeps tilted targets aligned and all four grips reachable at %i × %i",
    (width, height) => {
      const view = tableView(width, height, overhead, true);
      const { distance, boardW, boardH } = view;
      const camera = new PerspectiveCamera(
        2 * Math.atan(height / (2 * distance)) * 180 / Math.PI,
        width / height, distance * 0.1, distance * 2
      );
      for (const x of [-1, 1]) {
        for (const y of [-1, 1]) {
          const pose = view.pose({ x, y });
          camera.rotation.set(pose.pitch, pose.yaw, 0, "YXZ");
          camera.position.set(0, 0, distance).applyQuaternion(camera.quaternion);
          camera.zoom = pose.zoom;
          camera.updateProjectionMatrix();
          camera.updateMatrixWorld();
          const target = pose.project({ x: boardW * 0.84, y: boardH * 0.3 }, 12);
          const point = new Vector3(boardW * 0.34, boardH * 0.2, 12).project(camera);
          expect(target.x).toBeCloseTo((1 + point.x) * width / 2);
          expect(target.y).toBeCloseTo((1 - point.y) * height / 2);
          expect(pose.corners).toHaveLength(4);
          for (const grip of pose.corners) {
            expect(grip.x).toBeGreaterThan(0);
            expect(grip.x).toBeLessThan(width);
            expect(grip.y).toBeGreaterThan(0);
            expect(grip.y).toBeLessThan(height);
          }
        }
      }
    }
  );

  it.each([[390, 724], [844, 280], [1280, 660]])(
    "keeps long hands separated and hit targets on the meshes at %i × %i",
    (width, height) => {
      const view = tableView(width, height, overhead, true);
      const { angle, distance, boardW, boardH } = view;
      const camera = new PerspectiveCamera(
        2 * Math.atan(height / (2 * distance)) * 180 / Math.PI,
        width / height, distance * 0.1, distance * 2
      );
      camera.position.set(0, -distance * Math.sin(angle), distance * Math.cos(angle));
      camera.lookAt(0, 0, 0);
      camera.updateMatrixWorld();

      const chain = shuffleTiles(buildSet(9), 21).slice(0, 38).map((tile) => ({
        ...tile, left: tile.a, right: tile.b, playedBy: 0,
      }));
      const { layout, face } = layoutTableChain(view, chain, DEFAULT_LAYOUT_PREFS, chain[18].id);
      expect(layout.tiles).toHaveLength(chain.length);
      const left = view.project(layout.leftAnchor, face * TILE_DEPTH);
      const right = view.project(layout.rightAnchor, face * TILE_DEPTH);
      expect(Math.hypot(left.x - right.x, left.y - right.y)).toBeGreaterThanOrEqual(32);
      for (const [i, tile] of layout.tiles.entries()) {
        const hit = view.hitArea(tile);
        const center = new Vector3(
          tile.x + (tile.width - boardW) / 2,
          (boardH - tile.height) / 2 - tile.y,
          face * TILE_DEPTH
        ).project(camera);
        expect(hit.left + hit.width / 2).toBeCloseTo((1 + center.x) * width / 2);
        expect(hit.top + hit.height / 2).toBeCloseTo((1 - center.y) * height / 2);
        expect(hit.left).toBeGreaterThan(0);
        expect(hit.top).toBeGreaterThan(0);
        expect(hit.left + hit.width).toBeLessThan(width);
        expect(hit.top + hit.height).toBeLessThan(height);
        const overlaps = layout.tiles.slice(0, i).some((other) =>
          tile.x < other.x + other.width && tile.x + tile.width > other.x &&
          tile.y < other.y + other.height && tile.y + tile.height > other.y
        );
        expect(overlaps).toBe(false);
      }
    }
  );
});

it("starts a narrow phone train 40% smaller than the wide-screen size", () => {
  const view = tableView(390, 700, false, false);
  const chain = shuffleTiles(buildSet(9), 4).slice(0, 3).map((tile) => ({
    ...tile, left: tile.a, right: tile.b, playedBy: 0,
  }));
  const wide = layoutTableChain(view, chain, DEFAULT_LAYOUT_PREFS, chain[0].id);
  const narrow = layoutTableChain(view, chain, DEFAULT_LAYOUT_PREFS, chain[0].id, 0.6);
  expect(narrow.face).toBeLessThan(wide.face);
  expect(narrow.face / wide.face).toBeCloseTo(0.6, 1);
});
