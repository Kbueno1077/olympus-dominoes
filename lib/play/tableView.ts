import {
  DEFAULT_LAYOUT_PREFS,
  layoutChain,
  type ChainLayout,
  type LaidTile,
  type LayoutPrefs,
} from "./layoutChain";
import type { PlacedTile } from "./types";

export const TILE_DEPTH = 0.34;
export type TableTilt = { x: number; y: number };
export const LEVEL: TableTilt = { x: 0, y: 0 };

/** One world unit is one CSS pixel at the centre of the felt. Z points up. */
export function tableView(width: number, height: number, overhead: boolean, racks: boolean) {
  const angle = overhead ? 0 : Math.PI / 5;
  const distance = Math.max(height * 4, width * 1.8);
  const cos = Math.cos(angle);
  // Fit the nearer (wider) edge inside the canvas in either camera pose.
  const fit = 0.965 / (1 + height * Math.tan(angle) / (2 * distance));
  const outerW = width * fit;
  const outerH = height * fit / cos;
  const short = Math.min(outerW, outerH);
  const rail = Math.min(30, short * 0.044);
  const rackFace = racks ? Math.min(32, short * 0.047) : 0;
  const inset = rail * 1.35 + rackFace * 1.45;
  const boardW = outerW - 2 * inset;
  const boardH = outerH - 2 * inset;

  // Only the camera moves while dragging. The layout and furniture stay fixed.
  function pose(tilt: TableTilt) {
    const yaw = Math.max(-1, Math.min(1, tilt.x)) * Math.min(0.18, 0.3 * height / width);
    const pitch = angle + Math.max(-1, Math.min(1, tilt.y)) * 0.18;
    const cosYaw = Math.cos(yaw), sinYaw = Math.sin(yaw);
    const cosPitch = Math.cos(pitch), sinPitch = Math.sin(pitch);
    let zoom = 1;
    // Inverse of the Three.js camera's YXZ rotation, then perspective division.
    function project({ x, y }: { x: number; y: number }, z = 0) {
      const dx = x - boardW / 2;
      const dy = boardH / 2 - y;
      const depth = dx * sinYaw + z * cosYaw;
      const scale = distance * zoom / (distance + dy * sinPitch - depth * cosPitch);
      return {
        x: width / 2 + (dx * cosYaw - z * sinYaw) * scale,
        y: height / 2 - (dy * cosPitch + depth * sinPitch) * scale,
        scale,
      };
    }
    // Zoom out only as far as needed to keep the four brass grips on screen.
    const corners = [];
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        const corner = { x: boardW / 2 + sx * outerW / 2, y: boardH / 2 + sy * outerH / 2 };
        const p = project(corner);
        zoom *= Math.min(
          1,
          width * 0.485 / Math.abs(p.x - width / 2),
          height * 0.485 / Math.abs(p.y - height / 2)
        );
        corners.push({ x: corner.x - sx * rail * 0.68, y: corner.y - sy * rail * 0.68 });
      }
    }

    function hitArea(tile: LaidTile) {
      const depth = Math.min(tile.width, tile.height) * TILE_DEPTH;
      const center = project({ x: tile.x + tile.width / 2, y: tile.y + tile.height / 2 }, depth);
      const w = tile.width * center.scale * cosYaw;
      const h = tile.height * center.scale * cosPitch;
      return { left: center.x - w / 2, top: center.y - h / 2, width: w, height: h };
    }
    return { yaw, pitch, zoom, project, hitArea, corners: corners.map((corner) => project(corner)) };
  }

  return {
    width, height, angle, distance, outerW, outerH, rail, rackFace,
    boardW, boardH, pose, ...pose(LEVEL),
  };
}

export type TableView = ReturnType<typeof tableView>;
export type TablePose = ReturnType<TableView["pose"]>;

/** A crowded train can double back over a previous tile or a drop target.
 * Try successively smaller bones before accepting the layout engine's clamp. */
export function layoutTableChain(
  view: TableView,
  chain: PlacedTile[],
  prefs: LayoutPrefs,
  openingTileId: string | null,
  /** 1 on a wide screen. Narrow phones start the train at 60% of that size. */
  faceScale = 1
): { layout: ChainLayout; face: number } {
  const { boardW, boardH } = view;
  const areaLimit = Math.sqrt(boardW * boardH / Math.max(60, chain.length * 5));
  // Played bones are 15% under the largest size that still fits the train.
  const preferred = Math.floor(Math.min(54, boardW / 7, boardH / 7, areaLimit) * 0.85 * faceScale);
  const direction: LayoutPrefs = boardH > boardW && !prefs.dirById[openingTileId ?? ""]
    ? { ...prefs, startDir: "S" }
    : prefs;
  const minimum = 12;
  for (let face = Math.max(minimum, preferred); face >= minimum; face--) {
    const layout = layoutChain(chain, boardW, boardH, face, 2, direction, openingTileId);
    const { tiles, leftAnchor, rightAnchor } = layout;
    if (!tiles.length || (face === minimum && prefs === DEFAULT_LAYOUT_PREFS)) return { layout, face };
    const radius = Math.min(Math.max(16, face * 0.625), face * 0.75 + 3);
    const left = view.project(leftAnchor, face * TILE_DEPTH);
    const right = view.project(rightAnchor, face * TILE_DEPTH);
    if (Math.hypot(left.x - right.x, left.y - right.y) < radius * 2) continue;
    const crowded = tiles.some((tile, i) => {
      const { x, y, width, height } = tile;
      if ([leftAnchor, rightAnchor].some((p) =>
        p.x > x - radius && p.x < x + width + radius &&
        p.y > y - radius && p.y < y + height + radius
      )) return true;
      return tiles.some((other, j) =>
        j < i && x < other.x + other.width && x + width > other.x &&
        y < other.y + other.height && y + height > other.y
      );
    });
    if (!crowded) return { layout, face };
  }
  // A manual pivot can point back into the chain at every scale.
  return layoutTableChain(view, chain, DEFAULT_LAYOUT_PREFS, openingTileId, faceScale);
}
