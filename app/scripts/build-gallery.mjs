// Downloads the Sky Gallery photos from Wikimedia Commons (npm run gallery).
// Only public-domain / CC BY images are used; credit + licence are read from Commons metadata
// and written to src/data/gallery-credits.json so the app can show them.
import fs from 'node:fs';
import sharp from 'sharp';

const FILES = {
  sun: "The_Sun_by_the_Atmospheric_Imaging_Assembly_of_NASA's_Solar_Dynamics_Observatory_-_20100819.jpg",
  moon: 'Moon_nearside_LRO_5000.jpg',
  mercury: 'Mercury_in_true_color.jpg',
  venus: 'Venus-real_color.jpg',
  mars: 'Mars_23_aug_2003_hubble.jpg',
  jupiter: 'Jupiter_and_its_shrunken_Great_Red_Spot.jpg',
  saturn: 'Saturn_during_Equinox.jpg',
  uranus: 'Uranus2.jpg',
  neptune: 'Neptune_-_Voyager_2_(29347980845)_flatten_crop.jpg',
  m42: 'Orion_Nebula_-_Hubble_2006_mosaic_18000.jpg',
  m1: 'Crab_Nebula.jpg',
  m16: 'Eagle_nebula_pillars.jpg',
  m57: 'M57_The_Ring_Nebula.JPG',
  m8: 'Lagoon_Nebula_(ESO).jpg',
  carina: 'Carina_Nebula_by_ESO.jpg',
  m31: 'M31bobo.jpg',
  m51: 'Messier51_sRGB.jpg',
  m104: 'M104_ngc4594_sombrero_galaxy_hi-res.jpg',
  lmc: 'Large.mc.arp.750pix.jpg',
  milkyway: 'ESO_-_Milky_Way.jpg',
  m45: 'Pleiades_large.jpg',
  omegacen: 'Omega_Centauri_by_ESO.jpg',
  m13: 'Messier_13_Hubble_WikiSky.jpg',
  betelgeuse: 'Betelgeuse_captured_by_ALMA.jpg',
  sirius: 'Sirius_A_and_B_Hubble_photo.jpg',
};
// Commons' Artist field is sometimes a paragraph; use the short form the source itself gives.
const AUTHOR = {
  m31: 'Boris Štromar',
  m45: 'NASA, ESA, AURA/Caltech, Palomar Observatory',
  m13: 'NASA, STScI, WikiSky',
};
// Thumbnails are square crops; these would lose their best part (Saturn's rings), so letterbox them.
const CONTAIN = new Set(['saturn']);
const ALLOWED = /^(Public domain|CC BY \d|CC0)/i;
const UA = { 'User-Agent': 'image-fetch-script/1.0 (personal, non-commercial)' };
const strip = (s = '') =>
  s
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .replace(/^Credit:\s*/i, '')
    .trim();

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** Fetch an image, backing off when Wikimedia rate-limits us (it answers with an HTML error page). */
async function download(url) {
  for (let attempt = 1; ; attempt++) {
    await sleep(700);
    const res = await fetch(url, { headers: UA });
    if (res.ok && res.headers.get('content-type')?.startsWith('image/')) return Buffer.from(await res.arrayBuffer());
    if (attempt === 5) throw new Error(`download failed (${res.status}): ${url}`);
    await sleep(3000 * attempt);
  }
}

fs.mkdirSync('public/gallery', { recursive: true });
const credits = {};
const entries = Object.entries(FILES);
for (let i = 0; i < entries.length; i += 20) {
  const batch = entries.slice(i, i + 20);
  const url =
    'https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=1000&titles=' +
    encodeURIComponent(batch.map(([, f]) => 'File:' + f).join('|'));
  const j = await (await fetch(url, { headers: UA })).json();
  const byTitle = Object.fromEntries(Object.values(j.query.pages).map((p) => [p.title, p]));
  const norm = Object.fromEntries((j.query.normalized ?? []).map((n) => [n.from, n.to]));
  for (const [id, file] of batch) {
    const title = norm['File:' + file] ?? 'File:' + file;
    const ii = byTitle[title]?.imageinfo?.[0];
    if (!ii) throw new Error(`missing on Commons: ${file}`);
    const m = ii.extmetadata;
    const license = m.LicenseShortName?.value ?? '';
    if (!ALLOWED.test(license)) throw new Error(`${id}: licence not allowed (${license})`);
    const img = await download(ii.thumburl);
    await sharp(img).resize({ width: 960, height: 960, fit: 'inside', withoutEnlargement: true }).webp({ quality: 72 }).toFile(`public/gallery/${id}.webp`);
    await sharp(img).resize(360, 360, { fit: CONTAIN.has(id) ? 'contain' : 'cover', background: '#000' }).webp({ quality: 68 }).toFile(`public/gallery/${id}-t.webp`);
    credits[id] = { author: AUTHOR[id] ?? strip(m.Artist?.value).replace(/en:/g, ''), license, source: ii.descriptionurl };
    console.log(id.padEnd(11), license.padEnd(16), credits[id].author.slice(0, 60));
  }
}
fs.writeFileSync('src/data/gallery-credits.json', JSON.stringify(credits, null, 1));
const bytes = fs.readdirSync('public/gallery').reduce((a, f) => a + fs.statSync(`public/gallery/${f}`).size, 0);
console.log(`${entries.length} images, ${(bytes / 1024).toFixed(0)} KB total`);
