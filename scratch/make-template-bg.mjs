import sharp from "sharp";

const SRC = "public/schedule/template-raw.png";
const OUT = "public/schedule/template-bg.jpg";
const PAD = 10;      // expand removal region over anti-aliased card edges
const BORDER = 8;    // sample clean background this far outside the expanded region

const { data, info } = await sharp(SRC).raw().toBuffer({ resolveWithObject: true });
const { width, height, channels } = info;
const px = (x, y) => (y * width + x) * channels;

const baseRects = [
  [276, 1231, 889, 587], [1284, 1231, 889, 587], [2292, 1231, 889, 587],
  [276, 1864, 889, 588], [1284, 1864, 889, 588], [2292, 1864, 889, 588],
  [276, 2498, 889, 587], [1284, 2498, 889, 587], [2292, 2498, 889, 587],
  [1284, 3137, 889, 587],
];

const buf = Buffer.from(data);

for (const [bx, by, bw, bh] of baseRects) {
  const x0 = Math.max(0, bx - PAD), y0 = Math.max(0, by - PAD);
  const x1 = Math.min(width - 1, bx + bw - 1 + PAD), y1 = Math.min(height - 1, by + bh - 1 + PAD);
  const w = x1 - x0 + 1, h = y1 - y0 + 1;

  const sampleAt = (x, y) => {
    const sx = Math.min(width - 1, Math.max(0, x));
    const sy = Math.min(height - 1, Math.max(0, y));
    return [buf[px(sx, sy)], buf[px(sx, sy) + 1], buf[px(sx, sy) + 2]];
  };

  const top = [], bottom = [], left = [], right = [];
  for (let x = 0; x < w; x++) {
    top.push(sampleAt(x0 + x, y0 - BORDER));
    bottom.push(sampleAt(x0 + x, y1 + BORDER));
  }
  for (let y = 0; y < h; y++) {
    left.push(sampleAt(x0 - BORDER, y0 + y));
    right.push(sampleAt(x1 + BORDER, y0 + y));
  }

  // Seed with inverse-distance blend of the four clean edges.
  for (let y = 0; y < h; y++) {
    const v = y / (h - 1);
    for (let x = 0; x < w; x++) {
      const u = x / (w - 1);
      const dl = 1 / Math.pow(u + 0.08, 2), dr = 1 / Math.pow(1 - u + 0.08, 2);
      const dt = 1 / Math.pow(v + 0.08, 2), db = 1 / Math.pow(1 - v + 0.08, 2);
      const sum = dl + dr + dt + db;
      const i = px(x0 + x, y0 + y);
      for (let c = 0; c < 3; c++) {
        buf[i + c] = Math.round((left[y][c] * dl + right[y][c] * dr + top[x][c] * dt + bottom[x][c] * db) / sum);
      }
    }
  }

  // Relax (fixed boundary is the clean ring outside the region).
  for (let iter = 0; iter < 160; iter++) {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = px(x0 + x, y0 + y);
        for (let c = 0; c < 3; c++) {
          buf[i + c] = Math.round(
            (buf[px(x0 + Math.max(0, x - 1), y0 + y) + c] +
             buf[px(x0 + Math.min(w - 1, x + 1), y0 + y) + c] +
             buf[px(x0 + x, y0 + Math.max(0, y - 1)) + c] +
             buf[px(x0 + x, y0 + Math.min(h - 1, y + 1)) + c]) / 4
          );
        }
      }
    }
  }

  // Blur the fill to kill banding (3 box passes ~ Gaussian).
  const tmp = new Uint8Array(w * h * 3);
  const read = (arr, x, y, c) => (arr === tmp ? arr[(y * w + x) * 3 + c] : buf[px(x0 + x, y0 + y) + c]);
  const write = (arr, x, y, c, val) => {
    if (arr === tmp) arr[(y * w + x) * 3 + c] = val;
    else buf[px(x0 + x, y0 + y) + c] = val;
  };
  const src = tmp; // first pass reads from buf
  const R = 24;
  let from = buf, to = tmp;
  for (let pass = 0; pass < 3; pass++) {
    // horizontal
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        for (let c = 0; c < 3; c++) {
          let sum = 0, n = 0;
          for (let k = -R; k <= R; k += 4) {
            const xx = Math.min(w - 1, Math.max(0, x + k));
            sum += from === buf ? buf[px(x0 + xx, y0 + y) + c] : from[(y * w + xx) * 3 + c];
            n++;
          }
          write(to, x, y, c, Math.round(sum / n));
        }
      }
    }
    [from, to] = [to, from];
    // vertical
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        for (let c = 0; c < 3; c++) {
          let sum = 0, n = 0;
          for (let k = -R; k <= R; k += 4) {
            const yy = Math.min(h - 1, Math.max(0, y + k));
            sum += from === buf ? buf[px(x0 + x, y0 + yy) + c] : from[(yy * w + x) * 3 + c];
            n++;
          }
          write(to, x, y, c, Math.round(sum / n));
        }
      }
    }
    [from, to] = [to, from];
  }
  // copy final blurred result back into buf
  if (from === tmp) {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        for (let c = 0; c < 3; c++) {
          buf[px(x0 + x, y0 + y) + c] = tmp[(y * w + x) * 3 + c];
        }
      }
    }
  }
}

await sharp(buf, { raw: { width, height, channels } }).jpeg({ quality: 94 }).toFile(OUT);
console.log("wrote", OUT);
