import { PIP_LAYOUTS } from "@/components/DominoTile";
import { CanvasTexture, SRGBColorSpace } from "three";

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
export function dominoFace(a: number, b: number) {
  return texture(128, 256, (ctx) => {
    for (const [half, value] of [a, b].entries()) {
      for (const cell of PIP_LAYOUTS[value as keyof typeof PIP_LAYOUTS]) {
        const x = 64 + ((cell - 1) % 3 - 1) * 35;
        const y = 64 + half * 128 + (Math.floor((cell - 1) / 3) - 1) * 34;
        const ink = ctx.createLinearGradient(x, y - 10, x, y + 10);
        ink.addColorStop(0, "#06070a");
        ink.addColorStop(0.7, "#17191a");
        ink.addColorStop(1, "#3a3834");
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

export function dominoBack() {
  return texture(128, 256, (ctx) => {
    ctx.fillStyle = "#102828";
    ctx.beginPath();
    ctx.roundRect(0, 0, 128, 256, 10);
    ctx.fill();
    ctx.strokeStyle = "#d3aa67";
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, 112, 240);
    ctx.translate(64, 128);
    ctx.scale(1, 1.8);
    ctx.rotate(Math.PI / 4);
    ctx.strokeRect(-30, -30, 60, 60);
    ctx.fillStyle = "#d3aa67";
    ctx.fillRect(-15, -15, 30, 30);
  });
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

export function baize(width: number, height: number) {
  const scale = Math.min(2, 2048 / Math.max(width, height));
  const w = Math.max(1, Math.round(width * scale));
  const h = Math.max(1, Math.round(height * scale));
  const unit = Math.min(w, h);
  return texture(w, h, (ctx) => {
    ctx.save();
    ctx.scale(w, h);
    const light = ctx.createRadialGradient(0.42, 0.4, 0, 0.5, 0.5, 0.72);
    light.addColorStop(0, "#338877");
    light.addColorStop(0.58, "#16594e");
    light.addColorStop(1, "#062722");
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, 1, 1);
    ctx.restore();

    // A low-contrast compass woven into the felt, under the opening tile.
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.scale(unit / 1000, unit / 1000);
    ctx.strokeStyle = "#dfd29949";
    ctx.fillStyle = "#d6d49a26";
    ctx.lineWidth = 2;
    for (const radius of [141, 147, 172]) {
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (let i = 0; i < 64; i++) {
      ctx.fillRect(-2, -166, 4, i % 4 ? 7 : 14);
      if (i % 8 === 0) {
        ctx.beginPath();
        ctx.moveTo(-26, -58);
        ctx.lineTo(0, i % 16 ? -125 : -201);
        ctx.lineTo(26, -58);
        ctx.lineTo(0, -36);
        ctx.closePath();
        ctx.stroke();
        ctx.fill();
      }
      ctx.rotate(Math.PI / 32);
    }
    ctx.restore();

    ctx.strokeStyle = "#dcb86f99";
    for (const inset of [unit * 0.027, unit * 0.035]) {
      ctx.beginPath();
      ctx.roundRect(inset, inset, w - inset * 2, h - inset * 2, unit * 0.06);
      ctx.lineWidth = Math.max(1, unit / 670);
      ctx.stroke();
    }
    ctx.shadowColor = "#000";
    ctx.shadowBlur = unit * 0.032;
    ctx.lineWidth = unit * 0.06;
    ctx.strokeStyle = "#05120b";
    const d = ctx.lineWidth / 2;
    ctx.strokeRect(-d, -d, w + 2 * d, h + 2 * d);
    const image = ctx.getImageData(0, 0, w, h);
    for (let i = 0; i < image.data.length; i += 4) {
      const fiber = (Math.random() - 0.5) * 22;
      image.data[i] += fiber;
      image.data[i + 1] += fiber;
      image.data[i + 2] += fiber;
    }
    ctx.putImageData(image, 0, 0);
  });
}
