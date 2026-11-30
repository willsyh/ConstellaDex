// Generates web + Android app icons and splash screens from assets-src/logo.png (npm run icons).
import fs from 'node:fs';
import sharp from 'sharp';

const src = 'assets-src/logo.png';
const BG = '#060538'; // deep navy sampled from the logo's sky, used behind icons/splash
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
// Inset slightly so the glow/anti-aliased black edge of the backdrop doesn't show as a fringe.
const inset = Math.round(Math.min(maxX - minX, maxY - minY) * 0.012);
const side = Math.min(maxX - minX, maxY - minY) - 2 * inset;
const tile = await sharp(src)
  .extract({ left: minX + inset, top: minY + inset, width: side, height: side })
  .resize(1024, 1024)
  .png()
  .toBuffer();
console.log('tile bounds', { minX, minY, maxX, maxY, side });

const maskWith = (svg) => sharp(tile).composite([{ input: Buffer.from(svg), blend: 'dest-in' }]).png().toBuffer();
// Rounded-corner mask so the black backdrop becomes transparent.
const rounded = await maskWith(`<svg width="1024" height="1024"><rect width="1024" height="1024" rx="250" fill="#fff"/></svg>`);
// Full squares (iOS, maskable, Android foreground): navy instead of the logo's black corners.
const square = await sharp(rounded).flatten({ background: BG }).png().toBuffer();
const circle = await maskWith(`<svg width="1024" height="1024"><circle cx="512" cy="512" r="512" fill="#fff"/></svg>`);

const out = [
  ['public/favicon-32.png', 32, rounded],
  ['public/icon-192.png', 192, rounded],
  ['public/icon-512.png', 512, rounded],
  ['public/logo.png', 256, rounded],
  // iOS adds its own rounding and dislikes transparency; maskable icons need a full square.
  ['public/apple-touch-icon.png', 180, square],
  ['public/icon-maskable-512.png', 512, square],
];

// Android launcher icons. Adaptive foreground is full-bleed: the launcher applies its own mask.
const res = 'android/app/src/main/res';
const densities = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
if (fs.existsSync(res)) {
  for (const [d, k] of Object.entries(densities)) {
    out.push([`${res}/mipmap-${d}/ic_launcher.png`, 48 * k, rounded]);
    out.push([`${res}/mipmap-${d}/ic_launcher_round.png`, 48 * k, circle]);
    out.push([`${res}/mipmap-${d}/ic_launcher_foreground.png`, 108 * k, square]);
  }
}
for (const [file, size, buf] of out) await sharp(buf).resize(size, size).png().toFile(file);

// Android splash screens: logo centred on the navy background.
if (fs.existsSync(res)) {
  const splashes = fs
    .readdirSync(res)
    .filter((d) => d === 'drawable' || d.startsWith('drawable-land-') || d.startsWith('drawable-port-'))
    .map((d) => `${res}/${d}/splash.png`)
    .filter((f) => fs.existsSync(f));
  for (const file of splashes) {
    const { width, height } = await sharp(file).metadata();
    const size = Math.round(Math.min(width, height) * 0.4);
    const logo = await sharp(rounded).resize(size, size).toBuffer();
    await sharp({ create: { width, height, channels: 4, background: BG } })
      .composite([{ input: logo, gravity: 'center' }])
      .png()
      .toFile(file);
    out.push([file]);
  }
  fs.writeFileSync(
    `${res}/values/ic_launcher_background.xml`,
    `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${BG}</color>\n</resources>\n`,
  );
}
console.log('wrote', out.length, 'files:\n ' + out.map((o) => o[0]).join('\n '));
