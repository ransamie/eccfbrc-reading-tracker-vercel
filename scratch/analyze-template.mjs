import sharp from "sharp";

const file = "public/schedule/template-raw.png";
const img = sharp(file);
const meta = await img.metadata();
console.log("size:", meta.width, "x", meta.height, meta.channels, meta.format);

const { data, info } = await sharp(file).raw().toBuffer({ resolveWithObject: true });
const { width, height, channels } = info;

// Sample exact card colors at known card centers (approx from reference layout)
const sample = (x, y) => {
  const i = (y * width + x) * channels;
  return [data[i], data[i + 1], data[i + 2]];
};
console.log("sample card 1:", sample(330, 730));
console.log("sample card 2:", sample(810, 730));
console.log("sample card 10:", sample(810, 1730));
console.log("sample bg:", sample(60, 1000));

// Find connected components of near-exact card colors.
const isCardColor = (r, g, b) => {
  const blue = Math.abs(r - 58) < 20 && Math.abs(g - 160) < 20 && Math.abs(b - 204) < 20;
  const black = r < 12 && g < 12 && b < 12;
  return blue || black;
};

const mask = new Uint8Array(width * height);
for (let y = 0; y < height; y++) {
  for (let x = 0; x < width; x++) {
    const i = (y * width + x) * channels;
    if (isCardColor(data[i], data[i + 1], data[i + 2])) mask[y * width + x] = 1;
  }
}

const visited = new Uint8Array(width * height);
const rects = [];
for (let y = 0; y < height; y++) {
  for (let x = 0; x < width; x++) {
    const idx = y * width + x;
    if (!mask[idx] || visited[idx]) continue;
    // BFS
    let minX = x, maxX = x, minY = y, maxY = y;
    const stack = [idx];
    visited[idx] = 1;
    while (stack.length) {
      const p = stack.pop();
      const py = Math.floor(p / width);
      const px = p - py * width;
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;
      const neighbors = [p - 1, p + 1, p - width, p + width];
      for (const n of neighbors) {
        if (n < 0 || n >= width * height || visited[n] || !mask[n]) continue;
        // stay in same row for horizontal neighbors
        const ny = Math.floor(n / width);
        const nx = n - ny * width;
        if (Math.abs(nx - px) + Math.abs(ny - py) !== 1) continue;
        visited[n] = 1;
        stack.push(n);
      }
    }
    const w = maxX - minX + 1;
    const h = maxY - minY + 1;
    if (w > 100 && h > 100) rects.push({ x: minX, y: minY, w, h });
  }
}

rects.sort((a, b) => a.y - b.y || a.x - b.x);
console.log("card rects:", JSON.stringify(rects, null, 2));
