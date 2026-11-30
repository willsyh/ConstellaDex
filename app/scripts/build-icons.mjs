// Generates app icons from assets-src/logo.webp (npm run icons).
import sharp from 'sharp';

const src = 'assets-src/logo.webp';
const { data, info } = await sharp(src).raw().toBuffer({ resolveWithObject: true });
// Find the bounding box of the icon tile (everything brighter than the black backdrop).
let minX = info.width, minY = info.height, maxX = 0, maxY = 0;
for (let y = 0; y < info.height; y++)
  for (let x = 0; x < info.width; x++) {
    const i = (y * info.width + x) * info.channels;
    if (data[i] + data[i + 1] + data[i + 2] > 90) {
      minX = Math.min(minX, x); maxX = Math.max(maxX, x);
      minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    }
  }
const side = Math.min(maxX - minX, maxY - minY);
const tile = await sharp(src)
  .extract({ left: minX, top: minY, width: side, height: side })
  .resize(1024, 1024)
  .toBuffer();
console.log('tile bounds', { minX, minY, maxX, maxY, side });

// Rounded-corner mask so the black backdrop becomes transparent.
const mask = Buffer.from(`<svg width="1024" height="1024"><rect width="1024" height="1024" rx="215" fill="#fff"/></svg>`);
const rounded = await sharp(tile).composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer();

const out = [
  ['public/favicon-32.png', 32, rounded],
  ['public/icon-192.png', 192, rounded],
  ['public/icon-512.png', 512, rounded],
  ['public/logo.png', 256, rounded],
  // iOS adds its own rounding and dislikes transparency; maskable icons need a full square.
  ['public/apple-touch-icon.png', 180, tile],
  ['public/icon-maskable-512.png', 512, tile],
];
for (const [file, size, buf] of out) await sharp(buf).resize(size, size).png().toFile(file);
console.log('wrote', out.map((o) => o[0]).join(', '));
