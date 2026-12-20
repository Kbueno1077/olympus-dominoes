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

/** Stable glitter so every red back prints the same speckled rings. */
function glitterNoise(x: number, y: number) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

/**
 * Pixel glitter used on molded red domino backs: dark red field,
 * brighter square flecks gathered into loose square frames,
 * like the navbar's block pixels.
 */
function redGlitter(ctx: CanvasRenderingContext2D) {
  const cell = 4;
  const cols = 128 / cell;
  const rows = 256 / cell;
  const step = 8;
  ctx.fillStyle = "#4a0c12";
  ctx.fillRect(0, 0, 128, 256);

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      let nearest = 99;
      for (let gy = -1; gy <= Math.ceil(rows / step) + 1; gy += 1) {
        for (let gx = -1; gx <= Math.ceil(cols / step) + 1; gx += 1) {
          const cx = gx * step + (gy % 2) * (step / 2) + (glitterNoise(gx, gy) - 0.5) * 1.2;
          const cy = gy * step + (glitterNoise(gx + 3, gy + 5) - 0.5) * 1.2;
          const dist = Math.max(Math.abs(col - cx), Math.abs(row - cy));
          if (dist < nearest) nearest = dist;
        }
      }
      const spark = glitterNoise(col * 3, row * 5);
      const onFrame = nearest > 1.7 && nearest < 3.3;
      let color = "#5c1218";
      if (nearest < 1.15) color = spark > 0.55 ? "#6e161c" : "#3c080e";
      else if (onFrame && spark > 0.22) color = spark > 0.72 ? "#c44a30" : "#9a2824";
      else if (onFrame) color = "#7e1c22";
      else if (nearest < 4.1 && spark > 0.4) color = "#741820";
      else if (spark > 0.9) color = "#a83828";
      else if (spark < 0.12) color = "#34080c";
      ctx.fillStyle = color;
      ctx.fillRect(col * cell, row * cell, cell - 1, cell - 1);
    }
  }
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
      redGlitter(ctx);
      break;
    case "white": {
      const face = ctx.createLinearGradient(0, 0, 90, 256);
      face.addColorStop(0, "#fffcf4");
      face.addColorStop(0.25, "#f7eedc");
      face.addColorStop(1, "#f3e5cb");
      ctx.fillStyle = face;
      ctx.fillRect(0, 0, 128, 256);
      break;
    }
    case "flag":
      flag(ctx);
      break;
    default: {
      const exhaustive: never = back;
      throw new Error(exhaustive);
    }
  }
}
