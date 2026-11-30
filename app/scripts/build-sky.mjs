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
