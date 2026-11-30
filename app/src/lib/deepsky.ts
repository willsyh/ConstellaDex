import dsoData from '../data/dso.json';

// ---------- Deep-sky objects ----------

export interface Dso {
  id: string;
  name: string;
  /** NGC/IC designation, when the id is a Messier number */
  desig: string;
  /** d3-celestial type code: s/e/i/sd galaxy, gc/oc cluster, sfr/en/rn nebula, pn, snr, pos */
  type: string;
  mag: number;
  /** apparent size, arcminutes (major axis) */
  size: number;
  ra: number;
  dec: number;
}

export const DSOS = dsoData as Dso[];
export const DSO_BY_ID = Object.fromEntries(DSOS.map((d) => [d.id, d]));

export type DsoClass = 'galaxy' | 'globular' | 'open' | 'nebula' | 'planetary' | 'other';

export function dsoClass(type: string): DsoClass {
  if (['s', 'e', 'i', 'sd', 'lg'].includes(type)) return 'galaxy';
  if (type === 'gc') return 'globular';
  if (type === 'oc') return 'open';
  if (['sfr', 'en', 'rn', 'snr', 'dn', 'bn'].includes(type)) return 'nebula';
  if (type === 'pn') return 'planetary';
  return 'other';
}

export const DSO_CLASS_NAME: Record<DsoClass, string> = {
  galaxy: 'Galaksi',
  globular: 'Gugus bola',
  open: 'Gugus terbuka',
  nebula: 'Nebula',
  planetary: 'Nebula planeter',
  other: 'Objek langit dalam',
};

export const dsoKind = (d: Dso) => (d.type === 'snr' ? 'Sisa supernova' : DSO_CLASS_NAME[dsoClass(d.type)]);

/** "M31 · NGC 224" style catalogue line. */
export const dsoCatalog = (d: Dso) => [d.id, d.desig].filter(Boolean).join(' · ');

// ---------- Meteor showers ----------

export interface Shower {
  id: string;
  name: string;
  /** radiant at peak, degrees */
  ra: number;
  dec: number;
  /** [month, day] — active window and peak; the window may wrap over New Year */
  start: [number, number];
  end: [number, number];
  peak: [number, number];
  /** zenithal hourly rate at peak (ideal conditions) */
  zhr: number;
  /** entry speed, km/s */
  speed: number;
  parent: string;
}

/** Major annual showers (IMO working list; radiants at peak, dates vary ±1 day by year). */
export const SHOWERS: Shower[] = [
  { id: 'QUA', name: 'Quadrantid', ra: 230, dec: 49, start: [12, 28], end: [1, 12], peak: [1, 3], zhr: 80, speed: 41, parent: 'Asteroid 2003 EH1' },
  { id: 'ACE', name: 'Alpha Centaurid', ra: 210, dec: -59, start: [1, 28], end: [2, 21], peak: [2, 8], zhr: 6, speed: 58, parent: 'Tidak diketahui' },
  { id: 'LYR', name: 'Lyrid', ra: 271, dec: 34, start: [4, 14], end: [4, 30], peak: [4, 22], zhr: 18, speed: 49, parent: 'Komet C/1861 G1 (Thatcher)' },
  { id: 'ETA', name: 'Eta Aquariid', ra: 338, dec: -1, start: [4, 19], end: [5, 28], peak: [5, 6], zhr: 50, speed: 66, parent: 'Komet 1P/Halley' },
  { id: 'CAP', name: 'Alpha Capricornid', ra: 307, dec: -10, start: [7, 3], end: [8, 15], peak: [7, 30], zhr: 5, speed: 23, parent: 'Komet 169P/NEAT' },
  { id: 'SDA', name: 'Delta Aquariid Selatan', ra: 340, dec: -16, start: [7, 12], end: [8, 23], peak: [7, 30], zhr: 25, speed: 41, parent: 'Komet 96P/Machholz' },
  { id: 'PER', name: 'Perseid', ra: 48, dec: 58, start: [7, 17], end: [8, 24], peak: [8, 12], zhr: 100, speed: 59, parent: 'Komet 109P/Swift–Tuttle' },
  { id: 'DRA', name: 'Draconid', ra: 262, dec: 54, start: [10, 6], end: [10, 10], peak: [10, 8], zhr: 10, speed: 20, parent: 'Komet 21P/Giacobini–Zinner' },
  { id: 'STA', name: 'Taurid Selatan', ra: 32, dec: 9, start: [9, 10], end: [11, 20], peak: [10, 10], zhr: 5, speed: 27, parent: 'Komet 2P/Encke' },
  { id: 'ORI', name: 'Orionid', ra: 95, dec: 16, start: [10, 2], end: [11, 7], peak: [10, 21], zhr: 20, speed: 66, parent: 'Komet 1P/Halley' },
  { id: 'NTA', name: 'Taurid Utara', ra: 58, dec: 22, start: [10, 20], end: [12, 10], peak: [11, 12], zhr: 5, speed: 29, parent: 'Komet 2P/Encke' },
  { id: 'LEO', name: 'Leonid', ra: 152, dec: 22, start: [11, 6], end: [11, 30], peak: [11, 17], zhr: 15, speed: 71, parent: 'Komet 55P/Tempel–Tuttle' },
  { id: 'GEM', name: 'Geminid', ra: 112, dec: 33, start: [12, 4], end: [12, 20], peak: [12, 14], zhr: 150, speed: 35, parent: 'Asteroid 3200 Phaethon' },
  { id: 'URS', name: 'Ursid', ra: 217, dec: 76, start: [12, 17], end: [12, 26], peak: [12, 22], zhr: 10, speed: 33, parent: 'Komet 8P/Tuttle' },
];
export const SHOWER_BY_ID = Object.fromEntries(SHOWERS.map((s) => [s.id, s]));

const DAY = 86400e3;
/** The date of [month, day] in `year`, local time. */
const md = (year: number, [m, d]: [number, number]) => new Date(year, m - 1, d);

/** Start/peak/end of the occurrence of `s` whose peak falls in `year` (windows may cross New Year). */
function windowIn(s: Shower, year: number) {
  return {
    start: md(s.start[0] > s.peak[0] ? year - 1 : year, s.start),
    peak: md(year, s.peak),
    end: new Date(md(s.end[0] < s.peak[0] ? year + 1 : year, s.end).getTime() + DAY - 1),
  };
}

/** The occurrence that is in progress at `date`, or else the next one to start. */
export function showerWindow(s: Shower, date: Date) {
  const y = date.getFullYear();
  return [y - 1, y, y + 1, y + 2].map((yr) => windowIn(s, yr)).find((w) => w.end.getTime() >= date.getTime())!;
}

export function showerStatus(s: Shower, date: Date) {
  const w = showerWindow(s, date);
  const t = date.getTime();
  const active = t >= w.start.getTime() && t <= w.end.getTime();
  const daysToPeak = Math.round((w.peak.getTime() - t) / DAY);
  // Activity falls off roughly exponentially either side of the peak.
  const strength = active ? Math.max(0.08, Math.exp(-Math.abs(daysToPeak) / 3)) : 0;
  return { ...w, active, daysToPeak, rate: active ? Math.max(1, Math.round(s.zhr * strength)) : 0 };
}

/** Active showers first (by rate), then the upcoming ones by start date. */
export function showersAround(date: Date) {
  const list = SHOWERS.map((s) => ({ s, st: showerStatus(s, date) }));
  const active = list.filter((x) => x.st.active).sort((a, b) => b.st.rate - a.st.rate);
  const upcoming = list
    .filter((x) => !x.st.active)
    .sort((a, b) => a.st.start.getTime() - b.st.start.getTime());
  return { active, upcoming };
}
