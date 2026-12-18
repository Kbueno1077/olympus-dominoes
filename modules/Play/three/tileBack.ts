export const TILE_BACKS = {
  classic: { label: "playTileBackClassic" },
  red: { label: "playTileBackRed" },
  white: { label: "playTileBackWhite" },
  flag: { label: "playTileBackFlag" },
} as const;

export type TileBack = keyof typeof TILE_BACKS;

const STORAGE_KEY = "olympus-play-3d-tile-back";

export function readTileBack(): TileBack {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && Object.hasOwn(TILE_BACKS, saved)) return saved as TileBack;
  } catch {
    // Storage may be unavailable in private browsing.
  }
  return "classic";
}

export function saveTileBack(back: TileBack) {
  try {
    localStorage.setItem(STORAGE_KEY, back);
  } catch {
    // The tiles on the table still use the selected back.
  }
}

function diamond(ctx: CanvasRenderingContext2D, color: string) {
  ctx.save();
  ctx.translate(64, 128);
  ctx.scale(1, 1.8);
  ctx.rotate(Math.PI / 4);
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.strokeRect(-30, -30, 60, 60);
  ctx.fillStyle = color;
  ctx.fillRect(-15, -15, 30, 30);
  ctx.restore();
}

function flag(ctx: CanvasRenderingContext2D) {
  const stripes = ["#002a8f", "#ffffff", "#002a8f", "#ffffff", "#002a8f"];
  stripes.forEach((color, index) => {
    ctx.fillStyle = color;
    ctx.fillRect(index * 25.6, 0, 25.6, 256);
  });
  ctx.fillStyle = "#cb1515";
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(64, 111);
  ctx.lineTo(128, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const radius = i % 2 === 0 ? 16 : 6.5;
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const x = 64 + Math.cos(angle) * radius;
    const y = 38 + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}

/** Face-down print shared by the 3D racks and the settings swatches. */
export function paintTileBack(ctx: CanvasRenderingContext2D, back: TileBack) {
  ctx.beginPath();
  ctx.roundRect(0, 0, 128, 256, 10);
  ctx.clip();

  switch (back) {
    case "classic":
      ctx.fillStyle = "#102828";
      ctx.fillRect(0, 0, 128, 256);
      ctx.strokeStyle = "#d3aa67";
      ctx.lineWidth = 4;
      ctx.strokeRect(8, 8, 112, 240);
      diamond(ctx, "#d3aa67");
      break;
    case "red":
      ctx.fillStyle = "#9c2430";
      ctx.fillRect(0, 0, 128, 256);
      break;
    case "white":
      ctx.fillStyle = "#f6f1e6";
      ctx.fillRect(0, 0, 128, 256);
      break;
    case "flag":
      flag(ctx);
      break;
    default: {
      const exhaustive: never = back;
      throw new Error(exhaustive);
    }
  }
}
