export const FELTS = {
  green: { label: "playFeltGreen", colors: ["#338877", "#16594e", "#062722"] },
  blue: { label: "playFeltBlue", colors: ["#397fbc", "#184e83", "#071e3c"] },
  red: { label: "playFeltRed", colors: ["#b34851", "#7b2035", "#360b1c"] },
  flag: { label: "playFeltFlag", colors: ["#345482", "#192f57", "#09152c"] },
  map: { label: "playFeltMap", colors: ["#277982", "#124955", "#04212c"] },
} as const;

export type TableFelt = keyof typeof FELTS;

const STORAGE_KEY = "olympus-play-3d-felt";

export function readTableFelt(): TableFelt {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && Object.hasOwn(FELTS, saved)) return saved as TableFelt;
  } catch {
    // Storage may be unavailable in private browsing.
  }
  return "green";
}

export function saveTableFelt(felt: TableFelt) {
  try {
    localStorage.setItem(STORAGE_KEY, felt);
  } catch {
    // The active table still uses the selected felt.
  }
}

// Natural Earth 1:50m (public domain), via world-atlas 2.0.2, projected at 22°N.
// Mainland, northern cays and Isla de la Juventud in a 1000 × 335 view box.
const CUBA = `
M284,3 308,7 328,6 337,3 336,6 345,13 348,14 361,10 394,9 398,11 404,17 412,22
421,25 430,26 439,24 448,25 458,31 462,32 471,30 469,36 485,45 497,61 505,68
514,74 522,79 530,80 557,80 563,80 569,83 574,83 577,83 627,109 643,122 653,129
674,140 683,142 688,141 687,138 681,133 680,130 688,132 702,144 706,148 713,152
720,155 717,160 711,160 700,158 709,166 710,171 714,172 721,166 724,161 740,174
749,180 747,183 746,187 756,183 759,184 763,186 767,191 775,192 784,192 803,197
820,206 836,208 853,209 861,214 864,220 860,225 858,230 864,236 851,239 849,242
850,246 852,248 860,246 871,248 888,250 900,248 924,253 931,255 945,262 951,268
965,281 977,287 987,288 991,287 994,289 997,291 1000,297 998,303 993,308 989,312
975,312 954,314 934,320 924,324 919,327 909,330 908,328 908,325 906,319 903,324
899,328 893,331 868,331 859,327 849,324 812,321 803,321 779,324 754,326 744,328
734,331 714,331 691,334 667,335 682,312 714,290 720,285 724,279 725,275 724,271
716,264 715,259 712,256 701,253 690,251 678,251 654,249 641,248 630,244 612,227
603,222 598,219 595,214 591,190 587,178 581,168 573,160 564,158 530,164 522,163
514,161 463,145 442,137 433,132 426,126 418,116 410,107 410,111 408,113 365,114
358,112 354,110 351,106 348,99 344,92 343,99 341,105 335,109 329,109 320,101
286,99 283,98 271,90 261,80 271,77 291,73 295,69 298,66 296,60 292,56 288,53
284,52 278,51 200,50 196,53 189,60 175,68 165,76 162,81 158,84 148,89 140,97
130,101 125,98 120,98 116,100 112,101 92,102 89,104 86,110 83,121 80,125 70,126
60,130 41,140 36,142 37,134 36,126 30,126 24,127 19,130 9,135 5,137 0,134
1,130 33,116 37,115 42,116 48,116 52,112 47,94 49,81 56,72 71,57 78,53
152,22 159,21 207,15 214,13 236,4 259,0Z
M671,124 668,127 663,123 661,122 657,121 650,116 648,111 654,110 662,111 675,114 673,120Z
M638,91 636,92 631,89 624,87 620,81 616,79 615,77 622,75 627,76 632,81 635,89Z
M582,64 595,66 599,65 603,64 608,65 614,74 609,75 604,75 601,73 590,73 582,70 578,68 576,66Z
M652,107 649,107 640,103 637,99 640,95 641,89 642,89 643,95 651,98 651,99 655,105Z
M216,162 208,168 189,175 179,175 169,173 162,166 158,160 159,157 165,162 170,165
175,163 178,160 168,140 168,136 176,125 198,129 202,130 205,137 210,143 216,157Z
M515,53 515,55 499,48 492,40 489,39 494,38 512,51Z`;

function compass(ctx: CanvasRenderingContext2D) {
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
}

function cubaMap(ctx: CanvasRenderingContext2D) {
  ctx.translate(-500, -167);
  ctx.save();
  ctx.translate(867, 39);
  ctx.scale(0.52, 0.52);
  compass(ctx);
  ctx.restore();

  // Faint depth contours around a gold-thread coastline.
  const coast = new Path2D(CUBA);
  ctx.lineJoin = "round";
  for (const thickness of [42, 22, 5]) {
    ctx.lineWidth = thickness;
    ctx.strokeStyle = thickness === 5 ? "#ffdc96b3" : "#9debe617";
    ctx.stroke(coast);
  }
  ctx.fillStyle = "#f8d69263";
  ctx.fill(coast);
  ctx.beginPath();
  ctx.arc(235, 8, 10, 0, 2 * Math.PI);
  ctx.fillStyle = "#fbe5b0";
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#173e45";
  ctx.stroke();
}

function flagAndDomino(ctx: CanvasRenderingContext2D) {
  // Five stripes, an equilateral triangle and the lone star at its centroid.
  ctx.translate(-475, -200);
  ctx.fillStyle = "#144dad";
  ctx.fillRect(0, 0, 800, 400);
  ctx.fillStyle = "#f8f0df";
  ctx.fillRect(0, 80, 800, 80);
  ctx.fillRect(0, 240, 800, 80);
  ctx.fillStyle = "#dc283e";
  ctx.fill(new Path2D("M0 0 L346.41 200 L0 400 Z"));
  ctx.fillStyle = "#fff9ee";
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = i * Math.PI / 5;
    const r = i % 2 ? 29 : 76;
    ctx.lineTo(115.47 + r * Math.sin(angle), 200 - r * Math.cos(angle));
  }
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = "#e9c47e";
  ctx.strokeRect(0, 0, 800, 400);

  // A tilted double six, outlined to read as embroidery rather than a live tile.
  ctx.translate(786, 216);
  ctx.rotate(Math.PI / 10);
  ctx.beginPath();
  ctx.roundRect(-101, -202, 202, 404, 23);
  ctx.fillStyle = "#102342";
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.stroke();
  ctx.fillStyle = "#f2d7a2";
  ctx.fillRect(-83, -3, 166, 6);
  for (const half of [-100, 100]) {
    for (const x of [-48, 48]) {
      for (const y of [-56, 0, 56]) {
        ctx.beginPath();
        ctx.arc(x, y + half, 18, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

/** Paint the same cloth for the table texture and the settings swatches. */
export function paintFelt(ctx: CanvasRenderingContext2D, felt: TableFelt) {
  const { width: w, height: h } = ctx.canvas;
  const unit = Math.min(w, h);
  const [center, middle, edge] = FELTS[felt].colors;
  ctx.save();
  ctx.scale(w, h);
  const light = ctx.createRadialGradient(0.42, 0.4, 0, 0.5, 0.5, 0.72);
  light.addColorStop(0, center);
  light.addColorStop(0.58, middle);
  light.addColorStop(1, edge);
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, 1, 1);
  ctx.restore();

  ctx.save();
  ctx.translate(w / 2, h / 2);
  if (felt === "flag") {
    const scale = Math.min(w * 0.72, h * 1.04) / 1000;
    ctx.scale(scale, scale);
    ctx.globalAlpha = 0.64;
    flagAndDomino(ctx);
  } else if (felt === "map") {
    const scale = Math.min(w * 0.78, h * 1.42) / 1000;
    ctx.scale(scale, scale);
    cubaMap(ctx);
  } else {
    ctx.scale(unit / 1000, unit / 1000);
    compass(ctx);
  }
  ctx.restore();

  ctx.save();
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
  ctx.restore();

  const image = ctx.getImageData(0, 0, w, h);
  for (let i = 0; i < image.data.length; i += 4) {
    const fiber = (Math.random() - 0.5) * 22;
    image.data[i] += fiber;
    image.data[i + 1] += fiber;
    image.data[i + 2] += fiber;
  }
  ctx.putImageData(image, 0, 0);
}
