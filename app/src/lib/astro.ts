import * as A from 'astronomy-engine';

export interface Loc {
  lat: number;
  lon: number;
  name: string;
}

export const PLANETS: { body: A.Body; nama: string; color: string }[] = [
  { body: A.Body.Mercury, nama: 'Merkurius', color: '#c9b8a6' },
  { body: A.Body.Venus, nama: 'Venus', color: '#fff4cf' },
  { body: A.Body.Mars, nama: 'Mars', color: '#ff8a5c' },
  { body: A.Body.Jupiter, nama: 'Jupiter', color: '#f3d9b1' },
  { body: A.Body.Saturn, nama: 'Saturnus', color: '#e8d18e' },
  { body: A.Body.Uranus, nama: 'Uranus', color: '#a6e3ea' },
  { body: A.Body.Neptune, nama: 'Neptunus', color: '#7d9cff' },
];

/** Local sidereal time in degrees. */
export function lstDeg(date: Date, lon: number) {
  return (((A.SiderealTime(date) * 15 + lon) % 360) + 360) % 360;
}

export interface BodyPos {
  id: string;
  nama: string;
  ra: number;
  dec: number;
  mag: number;
  color: string;
  kind: 'planet' | 'moon' | 'sun';
}

export function solarSystem(date: Date, loc: Loc): BodyPos[] {
  const obs = new A.Observer(loc.lat, loc.lon, 0);
  const pos = (body: A.Body) => A.Equator(body, date, obs, false, true);
  const out: BodyPos[] = PLANETS.map((p) => {
    const e = pos(p.body);
    return {
      id: p.body,
      nama: p.nama,
      ra: e.ra * 15,
      dec: e.dec,
      mag: A.Illumination(p.body, date).mag,
      color: p.color,
      kind: 'planet',
    };
  });
  const m = pos(A.Body.Moon);
  out.push({ id: 'Moon', nama: 'Bulan', ra: m.ra * 15, dec: m.dec, mag: -12, color: '#f4f1e8', kind: 'moon' });
  const s = pos(A.Body.Sun);
  out.push({ id: 'Sun', nama: 'Matahari', ra: s.ra * 15, dec: s.dec, mag: -26, color: '#ffe27a', kind: 'sun' });
  return out;
}

export function sunAltitude(date: Date, loc: Loc) {
  const obs = new A.Observer(loc.lat, loc.lon, 0);
  const e = A.Equator(A.Body.Sun, date, obs, true, true);
  return A.Horizon(date, obs, e.ra, e.dec).altitude;
}

export function moonInfo(date: Date) {
  const phaseAngle = A.MoonPhase(date); // 0 = bulan baru, 180 = purnama
  const frac = A.Illumination(A.Body.Moon, date).phase_fraction;
  // Named phases (baru/kuartal/purnama) only within ±8° of the exact moment; otherwise sabit/cembung.
  const near = (x: number) => Math.abs(((phaseAngle - x + 540) % 360) - 180) < 8;
  const nama = near(0)
    ? 'Bulan Baru'
    : near(90)
      ? 'Kuartal Awal'
      : near(180)
        ? 'Purnama'
        : near(270)
          ? 'Kuartal Akhir'
          : phaseAngle < 90
            ? 'Sabit Awal'
            : phaseAngle < 180
              ? 'Cembung Awal'
              : phaseAngle < 270
                ? 'Cembung Akhir'
                : 'Sabit Akhir';
  const nextFull = A.SearchMoonPhase(180, date, 40)?.date;
  const nextNew = A.SearchMoonPhase(0, date, 40)?.date;
  return { phaseAngle, frac, nama, nextFull, nextNew };
}

export function riseSet(body: A.Body, date: Date, loc: Loc) {
  const obs = new A.Observer(loc.lat, loc.lon, 0);
  const start = new Date(date.getTime() - 12 * 3600e3);
  return {
    rise: A.SearchRiseSet(body, obs, +1, start, 1)?.date ?? null,
    set: A.SearchRiseSet(body, obs, -1, start, 1)?.date ?? null,
  };
}

/** Next astronomical night window (sun below -18°) starting from date. */
export function nightWindow(date: Date, loc: Loc) {
  const obs = new A.Observer(loc.lat, loc.lon, 0);
  const startSearch = sunAltitude(date, loc) < -18 ? new Date(date.getTime() - 14 * 3600e3) : date;
  const dusk = A.SearchAltitude(A.Body.Sun, obs, -1, startSearch, 1, -18)?.date ?? null;
  const dawn = dusk ? (A.SearchAltitude(A.Body.Sun, obs, +1, dusk, 1, -18)?.date ?? null) : null;
  return { dusk, dawn };
}

export const fmtTime = (d: Date | null | undefined) =>
  d ? d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : '—';
export const fmtDate = (d: Date | null | undefined) =>
  d ? d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }) : '—';
