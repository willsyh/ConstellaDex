import data from '../data/sky.json';

/** [raDeg, decDeg, mag, bv, name?] */
export type StarRow = [number, number, number, number, string?];
export interface Constellation {
  id: string;
  name: string;
  en: string;
  rank: number;
  ra: number;
  dec: number;
  lines: [number, number][][];
}

export const STARS = data.stars as StarRow[];
export const CONSTELLATIONS = data.constellations as Constellation[];
export const CONST_BY_ID = Object.fromEntries(CONSTELLATIONS.map((c) => [c.id, c]));

export const ZODIAC = ['Ari', 'Tau', 'Gem', 'Cnc', 'Leo', 'Vir', 'Lib', 'Sco', 'Sgr', 'Cap', 'Aqr', 'Psc'];

/** Nama rasi dalam Bahasa Indonesia untuk rasi-rasi populer. */
export const NAMA_ID: Record<string, string> = {
  Ori: 'Pemburu (Waluku)',
  UMa: 'Beruang Besar',
  UMi: 'Beruang Kecil',
  Cru: 'Salib Selatan (Gubuk Penceng)',
  Sco: 'Kalajengking',
  Leo: 'Singa',
  Tau: 'Banteng',
  Gem: 'Si Kembar',
  Cnc: 'Kepiting',
  Vir: 'Gadis',
  Lib: 'Timbangan',
  Sgr: 'Pemanah',
  Cap: 'Kambing Laut',
  Aqr: 'Pembawa Air',
  Psc: 'Ikan',
  Ari: 'Domba Jantan',
  Cyg: 'Angsa',
  Lyr: 'Lira',
  Aql: 'Elang',
  Cas: 'Ratu Cassiopeia',
  CMa: 'Anjing Besar',
  CMi: 'Anjing Kecil',
  Peg: 'Kuda Bersayap',
  And: 'Putri Andromeda',
  Per: 'Perseus',
  Cen: 'Centaurus',
  Dra: 'Naga',
  Her: 'Hercules',
  Del: 'Lumba-lumba',
  Car: 'Lunas Kapal',
  Lep: 'Kelinci',
  Crv: 'Gagak',
};

export const rad = Math.PI / 180;
export type Vec3 = [number, number, number];

export const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const angleBetween = (a: Vec3, b: Vec3) => Math.acos(Math.max(-1, Math.min(1, dot(a, b)))) / rad;

/**
 * Equatorial (RA/Dec, degrees) → local horizon unit vector [East, North, Up].
 * lstDeg = local sidereal time in degrees, latDeg = observer latitude.
 */
export function eqToEnu(raDeg: number, decDeg: number, lstDeg: number, latDeg: number): Vec3 {
  const H = (lstDeg - raDeg) * rad;
  const d = decDeg * rad;
  const l = latDeg * rad;
  const cd = Math.cos(d),
    sd = Math.sin(d),
    cH = Math.cos(H);
  return [-cd * Math.sin(H), sd * Math.cos(l) - cd * cH * Math.sin(l), sd * Math.sin(l) + cd * cH * Math.cos(l)];
}

/** Inverse of eqToEnu: local horizon unit vector → [raDeg 0–360, decDeg]. */
export function enuToEq(v: Vec3, lstDeg: number, latDeg: number): [number, number] {
  const [E, N, U] = v;
  const l = latDeg * rad;
  const dec = Math.asin(Math.max(-1, Math.min(1, N * Math.cos(l) + U * Math.sin(l)))) / rad;
  const H = Math.atan2(-E, U * Math.cos(l) - N * Math.sin(l)) / rad;
  return [(((lstDeg - H) % 360) + 360) % 360, dec];
}

export const altOf = (v: Vec3) => Math.asin(Math.max(-1, Math.min(1, v[2]))) / rad;
export const azOf = (v: Vec3) => (Math.atan2(v[0], v[1]) / rad + 360) % 360;

export function azAltToVec(az: number, alt: number): Vec3 {
  return [Math.sin(az * rad) * Math.cos(alt * rad), Math.cos(az * rad) * Math.cos(alt * rad), Math.sin(alt * rad)];
}

/** Camera basis in ENU space. f = forward (look direction), r = screen right, u = screen up. */
export interface Basis {
  f: Vec3;
  r: Vec3;
  u: Vec3;
}

export function basisFromAzAlt(az: number, alt: number): Basis {
  const f = azAltToVec(az, alt);
  const r: Vec3 = [Math.cos(az * rad), -Math.sin(az * rad), 0];
  return { f, r, u: cross(r, f) };
}

/** Stereographic projection centred on the camera's forward vector. */
export class Projector {
  cx: number;
  cy: number;
  scale: number;
  b: Basis;
  w: number;
  h: number;
  constructor(b: Basis, w: number, h: number, fovDeg: number) {
    this.b = b;
    this.w = w;
    this.h = h;
    this.cx = w / 2;
    this.cy = h / 2;
    this.scale = w / 2 / (2 * Math.tan((fovDeg * rad) / 4));
  }
  /** Returns screen [x, y] or null when the point is behind the viewer. */
  project(v: Vec3): [number, number] | null {
    const z = dot(v, this.b.f);
    if (z < -0.2) return null;
    const k = 2 / (1 + z);
    return [this.cx + k * dot(v, this.b.r) * this.scale, this.cy - k * dot(v, this.b.u) * this.scale];
  }
  unproject(px: number, py: number): Vec3 {
    const X = (px - this.cx) / this.scale,
      Y = (this.cy - py) / this.scale;
    const p2 = X * X + Y * Y;
    const z = (4 - p2) / (4 + p2);
    const x = (X * (1 + z)) / 2,
      y = (Y * (1 + z)) / 2;
    const { f, r, u } = this.b;
    return [x * r[0] + y * u[0] + z * f[0], x * r[1] + y * u[1] + z * f[1], x * r[2] + y * u[2] + z * f[2]];
  }
}

/** B-V colour index → approximate star colour. */
export function bvColor(bv: number): string {
  if (bv < 0) return '#a9c4ff';
  if (bv < 0.3) return '#dce6ff';
  if (bv < 0.6) return '#fbf8ff';
  if (bv < 0.9) return '#fff2d6';
  if (bv < 1.3) return '#ffd9a8';
  return '#ffbc85';
}

/**
 * Finds the constellation the camera is aimed at: the one whose figure (line vertices)
 * comes closest to the given direction, within maxDeg.
 */
export function constellationAt(dir: Vec3, lst: number, lat: number, maxDeg = 14) {
  let best: { c: Constellation; dist: number; alt: number } | null = null;
  for (const c of CONSTELLATIONS) {
    for (const seg of c.lines) {
      for (const [ra, dec] of seg) {
        const v = eqToEnu(ra, dec, lst, lat);
        const d = angleBetween(v, dir);
        if (d < maxDeg && (!best || d < best.dist)) best = { c, dist: d, alt: altOf(v) };
      }
    }
  }
  return best;
}

export const displayName = (c: Constellation) => NAMA_ID[c.id] ?? c.en;
