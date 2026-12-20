import { PIP_LAYOUTS } from "@/components/DominoTile";
import { PIP_COLORS } from "@/lib/play/pipColors";
import { CanvasTexture, NearestFilter, SRGBColorSpace } from "three";
import { paintFelt, type TableFelt } from "./felt";
import { paintTileBack, type TileBack } from "./tileBack";

function texture(w: number, h: number, paint: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  paint(ctx);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function disc(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string | CanvasGradient) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 2 * Math.PI);
  ctx.fill();
}

/** The printed detail sits inside the rounded edge of the bone. */
export function dominoFace(a: number, b: number, colored = false) {
  return texture(128, 256, (ctx) => {
    for (const [half, value] of [a, b].entries()) {
      const color = colored ? PIP_COLORS[value] : undefined;
      for (const cell of PIP_LAYOUTS[value as keyof typeof PIP_LAYOUTS]) {
        const x = 64 + ((cell - 1) % 3 - 1) * 35;
        const y = 64 + half * 128 + (Math.floor((cell - 1) / 3) - 1) * 34;
        const ink = ctx.createLinearGradient(x, y - 10, x, y + 10);
        if (color) {
          ink.addColorStop(0, color);
          ink.addColorStop(1, color);
        } else {
          ink.addColorStop(0, "#06070a");
          ink.addColorStop(0.7, "#17191a");
          ink.addColorStop(1, "#3a3834");
        }
        disc(ctx, x, y + 1, 14, "#fffdf5");
        disc(ctx, x, y, 13, ink);
      }
    }
    ctx.fillStyle = "#635039";
    ctx.fillRect(8, 126, 112, 4);
    disc(ctx, 64, 128, 10, "#68401d");
    disc(ctx, 64, 128, 8, "#d7a44c");
    disc(ctx, 62, 125, 4, "#fff1ba");
  });
}

export function dominoBack(back: TileBack) {
  const map = texture(128, 256, (ctx) => paintTileBack(ctx, back));
  if (back === "red") {
    map.magFilter = NearestFilter;
    map.minFilter = NearestFilter;
    map.generateMipmaps = false;
  }
  return map;
}

export function walnut() {
  return texture(1024, 512, (ctx) => {
    ctx.fillStyle = "#734023";
    ctx.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 2700; i++) {
      const y = Math.random() * 550 - 18;
      ctx.strokeStyle = i % 3 ? "#30140938" : "#f0aa583b";
      ctx.lineWidth = Math.random() * 2.5;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(260, y + Math.sin(y / 15) * 36, 700, y - 22, 1024, y + 8);
      ctx.stroke();
    }
  });
}

export function baize(width: number, height: number, felt: TableFelt) {
  const scale = Math.min(2, 2048 / Math.max(width, height));
  const w = Math.max(1, Math.round(width * scale));
  const h = Math.max(1, Math.round(height * scale));
  return texture(w, h, (ctx) => paintFelt(ctx, felt));
}
