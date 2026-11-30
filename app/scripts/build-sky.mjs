// Builds a compact sky catalogue from d3-celestial data (BSD-3-Clause, (c) Olaf Frohn).
import fs from 'node:fs';
import path from 'node:path';
const dir = path.resolve('node_modules/d3-celestial/data');
const read = (f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
const r = (x, n = 3) => Math.round(x * 10 ** n) / 10 ** n;
const ra = (lon) => r(lon < 0 ? lon + 360 : lon);

const names = read('starnames.json');
const stars = read('stars.6.json')
  .features.filter((f) => f.properties.mag <= 5.8)
  .map((f) => {
    const [lon, lat] = f.geometry.coordinates;
    const n = names[f.id];
    const row = [ra(lon), r(lat), r(f.properties.mag, 2), r(parseFloat(f.properties.bv) || 0.6, 2)];
    if (n?.name) row.push(n.name);
    return row;
  })
  .sort((a, b) => a[2] - b[2]);

// Serpens appears twice (Caput & Cauda): merge into one entry.
const lines = {};
for (const f of read('constellations.lines.json').features) {
  (lines[f.id] ??= []).push(...f.geometry.coordinates.map((seg) => seg.map(([lon, lat]) => [ra(lon), r(lat)])));
}
const seen = new Set();
const consts = read('constellations.json')
  .features.filter((f) => !seen.has(f.id) && seen.add(f.id))
  .map((f) => ({
    id: f.id,
    name: f.properties.name,
    en: f.properties.en,
    rank: Number(f.properties.rank),
    ra: ra(f.geometry.coordinates[0]),
    dec: f.geometry.coordinates[1],
    lines: lines[f.id] ?? [],
  }));
fs.writeFileSync('src/data/sky.json', JSON.stringify({ stars, constellations: consts }));
console.log('stars', stars.length, 'constellations', consts.length, 'bytes', fs.statSync('src/data/sky.json').size);

// ---------- Deep-sky objects: Messier catalogue + bright southern showpieces ----------
// Indonesian common names where one is in use; otherwise the catalogue's English name.
const DSO_NAMES = {
  M1: 'Nebula Kepiting', M8: 'Nebula Laguna', M13: 'Gugus Besar Hercules', M16: 'Nebula Elang',
  M20: 'Nebula Trifid', M27: 'Nebula Dumbbell', M31: 'Galaksi Andromeda', M33: 'Galaksi Triangulum',
  M42: 'Nebula Orion', M44: 'Gugus Sarang Lebah', M45: 'Pleiades (Bintang Tujuh)', M51: 'Galaksi Pusaran Air',
  M57: 'Nebula Cincin', M64: 'Galaksi Mata Hitam', M83: 'Galaksi Kincir Selatan', M97: 'Nebula Burung Hantu',
  M101: 'Galaksi Kincir', M104: 'Galaksi Sombrero', M6: 'Gugus Kupu-kupu', M7: 'Gugus Ptolemy',
  M11: 'Gugus Bebek Liar', M17: 'Nebula Omega', M63: 'Galaksi Bunga Matahari', M81: 'Galaksi Bode',
  M82: 'Galaksi Cerutu',
};
// From dsos.bright.json: the ones not already in Messier, with names (that file has none).
const BRIGHT_EXTRA = {
  'PGC 17223': 'Awan Magellan Besar', 'NGC 292': 'Awan Magellan Kecil', 'NGC 5139': 'Omega Centauri',
  'NGC 104': '47 Tucanae', 'NGC 3372': 'Nebula Carina', 'IC 2602': 'Pleiades Selatan',
  'NGC 3532': 'Gugus Sumur Harapan', 'IC 2391': 'Gugus Omicron Velorum', 'NGC 6231': 'Gugus NGC 6231',
  'C 41': 'Hyades', 'NGC 869': 'Gugus Ganda h Persei', 'NGC 884': 'Gugus Ganda χ Persei',
  'NGC 2244': 'Gugus Rosette', 'NGC 2264': 'Gugus Pohon Natal', 'NGC 2516': 'Gugus NGC 2516',
  'NGC 2451': 'Gugus NGC 2451', 'NGC 2362': 'Gugus Tau Canis Majoris', 'Cr 140': 'Gugus Collinder 140',
  'Cr 399': 'Gugus Gantungan Baju', 'Cr 39': 'Gugus Alpha Persei', 'Cr 256': 'Gugus Coma',
  GC: 'Pusat Galaksi Bimasakti',
};
const size = (dim) => r(Math.max(...String(dim || '1').split('x').map(Number).filter((x) => x > 0), 1), 1);
const dsos = [
  ...read('messier.json').features.map((f) => ({
    id: f.id,
    name: DSO_NAMES[f.id] ?? f.properties.alt ?? f.properties.desig ?? f.id,
    desig: f.properties.desig || '',
    type: f.properties.type,
    mag: Number(f.properties.mag),
    size: size(f.properties.dim),
    ra: ra(f.geometry.coordinates[0]),
    dec: r(f.geometry.coordinates[1]),
  })),
  ...read('dsos.bright.json')
    .features.filter((f) => BRIGHT_EXTRA[f.id])
    .map((f) => ({
      id: f.id,
      name: BRIGHT_EXTRA[f.id],
      desig: '',
      type: f.properties.type,
      mag: Number(f.properties.mag),
      size: size(f.properties.dim),
      ra: ra(f.geometry.coordinates[0]),
      dec: r(f.geometry.coordinates[1]),
    })),
].filter((d) => Number.isFinite(d.mag) && d.mag < 99);
fs.writeFileSync('src/data/dso.json', JSON.stringify(dsos));
console.log('dsos', dsos.length, 'bytes', fs.statSync('src/data/dso.json').size);
