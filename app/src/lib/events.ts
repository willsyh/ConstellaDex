import * as A from 'astronomy-engine';
import type { AppCtx, PickTarget } from '../App';
import { PLANETS, lstDeg, type Loc } from './astro';
import { DSO_BY_ID, SHOWERS } from './deepsky';
import { STARS, altOf, azOf, eqToEnu } from './sky';

export type EventType = 'moon' | 'eclipse' | 'meteor' | 'season' | 'planet' | 'conjunction';

/** Little picture drawn for an event in the calendar grid and cards. */
export type Glyph =
  | { g: 'phase'; angle: number; ring?: boolean }
  | { g: 'moonNear'; color: string; star?: boolean }
  | { g: 'apsis'; near: boolean }
  | { g: 'lunarEclipse' }
  | { g: 'solarEclipse' }
  | { g: 'meteor' }
  | { g: 'season' }
  | { g: 'planet'; color: string; ring?: boolean }
  | { g: 'elong'; color: string }
  | { g: 'pair'; a: string; b: string };

export interface SkyEvent {
  glyph: Glyph;
  id: string;
  type: EventType;
  /** exact moment of the event (peak / closest approach / phase) */
  when: Date;
  /** date-only events (meteor peaks): shown as "malam X–Y" rather than a clock time */
  night?: boolean;
  title: string;
  desc: string;
  /** visible from the observer's location; undefined = not location-specific */
  visible?: boolean;
  /** what to point at for "Lihat di langit" */
  target?: PickTarget;
  /** show the sky at exactly `when` (eclipses), instead of the darkest good moment that night */
  exact?: boolean;
}

export const EVENT_COLOR: Record<EventType, string> = {
  moon: '#f4f1e8',
  eclipse: '#ff8a5c',
  meteor: '#ffb27a',
  season: '#7cf3c4',
  planet: '#ffd666',
  conjunction: '#c9a6ff',
};
export const EVENT_TYPE_NAME: Record<EventType, string> = {
  moon: 'Fase Bulan',
  eclipse: 'Gerhana',
  meteor: 'Hujan meteor',
  season: 'Musim',
  planet: 'Planet',
  conjunction: 'Konjungsi',
};

const DAY = 86400e3;
const KM_PER_AU = 149597870.7;
const PLANET_NAME: Partial<Record<A.Body, string>> = {
  [A.Body.Mercury]: 'Merkurius',
  [A.Body.Venus]: 'Venus',
  [A.Body.Mars]: 'Mars',
  [A.Body.Jupiter]: 'Jupiter',
  [A.Body.Saturn]: 'Saturnus',
  [A.Body.Uranus]: 'Uranus',
  [A.Body.Neptune]: 'Neptunus',
  [A.Body.Moon]: 'Bulan',
};
const nameOf = (b: A.Body) => PLANET_NAME[b] ?? b;
const colorOf = (b: A.Body) => (b === A.Body.Moon ? '#f4f1e8' : (PLANETS.find((p) => p.body === b)?.color ?? '#ffffff'));
const fmtDay = (d: Date) => d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });

function altitudeAt(body: A.Body, date: Date, obs: A.Observer) {
  const eq = A.Equator(body, date, obs, true, true);
  return A.Horizon(date, obs, eq.ra, eq.dec, 'normal').altitude;
}

// ---------- individual event families ----------

const PHASES = [
  {
    title: 'Bulan Baru',
    desc: 'Bulan tidak terlihat dan langit paling gelap — waktu terbaik untuk mengamati galaksi, nebula, dan Bima Sakti.',
  },
  {
    title: 'Kuartal Awal',
    desc: 'Separuh Bulan terang terlihat dari sore hingga tengah malam. Kawah di garis batas terang-gelap tampak sangat jelas.',
  },
  {
    title: 'Purnama',
    desc: 'Bulan terbit saat Matahari terbenam dan terlihat sepanjang malam. Langit terang, sehingga objek redup sulit dilihat.',
  },
  {
    title: 'Kuartal Akhir',
    desc: 'Bulan baru terbit sekitar tengah malam, jadi langit sore hingga tengah malam tetap gelap.',
  },
];

function moonPhases(start: Date, end: Date): SkyEvent[] {
  const out: SkyEvent[] = [];
  for (let q = A.SearchMoonQuarter(start); q.time.date < end; q = A.NextMoonQuarter(q)) {
    const when = q.time.date;
    const p = PHASES[q.quarter];
    let title = p.title,
      desc = p.desc;
    if (q.quarter === 2) {
      const km = A.GeoMoon(q.time).Length() * KM_PER_AU;
      if (km < 360000) {
        title = 'Purnama Supermoon';
        desc = `Purnama terjadi dekat titik terdekat Bulan ke Bumi (± ${Math.round(km / 1000) * 1000} km), sehingga Bulan tampak sedikit lebih besar dan terang dari biasanya. ${desc}`;
      } else if (km > 404000) {
        title = 'Purnama Micromoon';
        desc = `Purnama terjadi dekat titik terjauh Bulan dari Bumi, sehingga Bulan tampak sedikit lebih kecil dari biasanya. ${desc}`;
      }
    }
    out.push({
      id: `moon-${when.getTime()}`,
      type: 'moon',
      glyph: { g: 'phase', angle: q.quarter * 90, ring: title !== p.title },
      when,
      title,
      desc,
      target: { planet: 'Moon', name: 'Bulan' },
    });
  }
  return out;
}

function seasons(start: Date, end: Date): SkyEvent[] {
  const s = A.Seasons(start.getFullYear());
  const list: [A.AstroTime, string, string][] = [
    [s.mar_equinox, 'Ekuinoks Maret', 'Matahari tepat di atas khatulistiwa. Siang dan malam hampir sama panjang di seluruh Bumi.'],
    [s.jun_solstice, 'Solstis Juni', 'Matahari berada di posisi paling utara. Di belahan Bumi selatan, ini hari dengan siang terpendek.'],
    [s.sep_equinox, 'Ekuinoks September', 'Matahari kembali tepat di atas khatulistiwa. Siang dan malam hampir sama panjang di seluruh Bumi.'],
    [s.dec_solstice, 'Solstis Desember', 'Matahari berada di posisi paling selatan. Di belahan Bumi selatan, ini hari dengan siang terpanjang.'],
  ];
  return list
    .filter(([t]) => t.date >= start && t.date < end)
    .map(([t, title, desc]) => ({
      id: `season-${t.date.getTime()}`,
      type: 'season' as const,
      glyph: { g: 'season' as const },
      when: t.date,
      title,
      desc,
      target: { planet: 'Sun', name: 'Matahari' },
      exact: true,
    }));
}

const LUNAR_ECLIPSE: Record<string, [string, string]> = {
  penumbral: ['Gerhana Bulan Penumbra', 'Bulan hanya melewati bayangan samar Bumi; peredupannya halus dan mudah terlewat.'],
  partial: ['Gerhana Bulan Sebagian', 'Sebagian Bulan masuk ke bayangan inti Bumi dan tampak "tergigit" gelap.'],
  total: [
    'Gerhana Bulan Total',
    'Bulan masuk sepenuhnya ke bayangan inti Bumi dan berubah merah tembaga ("Blood Moon"), diterangi cahaya Matahari yang dibiaskan atmosfer Bumi.',
  ],
};

function lunarEclipses(start: Date, end: Date, obs: A.Observer): SkyEvent[] {
  const out: SkyEvent[] = [];
  for (let e = A.SearchLunarEclipse(new Date(start.getTime() - DAY)); e.peak.date < end; e = A.NextLunarEclipse(e.peak)) {
    if (e.peak.date < start) continue;
    const [title, base] = LUNAR_ECLIPSE[e.kind];
    const visible = altitudeAt(A.Body.Moon, e.peak.date, obs) > 0;
    const dur = e.kind === 'total' ? `Fase total ± ${Math.round(e.sd_total * 2)} menit. ` : '';
    out.push({
      id: `lecl-${e.peak.date.getTime()}`,
      type: 'eclipse',
      glyph: { g: 'lunarEclipse' },
      when: e.peak.date,
      title,
      desc: `${base} ${dur}Aman dilihat langsung dengan mata telanjang.`,
      visible,
      target: { planet: 'Moon', name: 'Bulan' },
      exact: true,
    });
  }
  return out;
}

const SOLAR_ECLIPSE: Record<string, string> = {
  partial: 'Gerhana Matahari Sebagian',
  annular: 'Gerhana Matahari Cincin',
  total: 'Gerhana Matahari Total',
  hybrid: 'Gerhana Matahari Hibrida',
};

function solarEclipses(start: Date, end: Date, obs: A.Observer): SkyEvent[] {
  const out: SkyEvent[] = [];
  for (let g = A.SearchGlobalSolarEclipse(new Date(start.getTime() - DAY)); g.peak.date < end; g = A.NextGlobalSolarEclipse(g.peak)) {
    if (g.peak.date < start) continue;
    // Is (part of) it visible here, with the Sun above the horizon?
    const l = A.SearchLocalSolarEclipse(new Date(g.peak.date.getTime() - 2 * DAY), obs);
    const same = Math.abs(l.peak.time.date.getTime() - g.peak.date.getTime()) < DAY;
    const peakUp = same && l.peak.altitude > 0;
    // Only the start or the end clears the horizon: a brief partial eclipse at sunrise/sunset.
    const edge = same && !peakUp ? [l.partial_end, l.partial_begin].find((p) => p.altitude > 0) : undefined;
    const visible = peakUp || !!edge;
    const local = peakUp
      ? `Dari lokasimu terlihat sebagai gerhana ${SOLAR_ECLIPSE[l.kind].replace('Gerhana Matahari ', '').toLowerCase()}, menutupi ± ${Math.round(l.obscuration * 100)}% piringan Matahari. `
      : edge
        ? `Dari lokasimu hanya ${edge === l.partial_begin ? 'awal' : 'akhir'} gerhana sebagian yang terlihat, sangat rendah di ufuk saat Matahari ${edge === l.partial_begin ? 'terbenam' : 'terbit'}. `
        : '';
    out.push({
      id: `secl-${g.peak.date.getTime()}`,
      type: 'eclipse',
      glyph: { g: 'solarEclipse' },
      when: peakUp ? l.peak.time.date : edge ? edge.time.date : g.peak.date,
      title: SOLAR_ECLIPSE[g.kind],
      desc: `Bulan melintas di depan Matahari. ${local}JANGAN melihat Matahari tanpa kacamata gerhana bersertifikat ISO 12312-2.`,
      visible,
      target: { planet: 'Sun', name: 'Matahari' },
      exact: true,
    });
  }
  return out;
}

function meteorPeaks(start: Date, end: Date): SkyEvent[] {
  const out: SkyEvent[] = [];
  for (const s of SHOWERS) {
    // Peak night: the evening before the peak date into its early morning; radiants are highest before dawn.
    const when = new Date(start.getFullYear(), s.peak[0] - 1, s.peak[1], 2, 0);
    if (when < start || when >= end) continue;
    const moon = Math.round(A.Illumination(A.Body.Moon, when).phase_fraction * 100);
    const moonNote =
      moon > 60
        ? `Bulan ${moon}% terang — cahayanya akan menenggelamkan meteor yang redup.`
        : moon < 25
          ? `Bulan hanya ${moon}% terang — kondisi bagus!`
          : `Bulan ${moon}% terang.`;
    out.push({
      id: `met-${s.id}-${when.getFullYear()}`,
      type: 'meteor',
      glyph: { g: 'meteor' },
      when,
      night: true,
      title: `Puncak Hujan Meteor ${s.name}`,
      desc: `Hingga ± ${s.zhr} meteor/jam di langit yang sangat gelap. ${moonNote} Paling ramai setelah tengah malam hingga menjelang fajar. Sumber: ${s.parent}.`,
      target: { kind: 'shower', name: `Hujan meteor ${s.name}`, ra: s.ra, dec: s.dec, refId: s.id },
    });
  }
  return out;
}

const OUTER = [A.Body.Mars, A.Body.Jupiter, A.Body.Saturn, A.Body.Uranus, A.Body.Neptune];

function oppositions(start: Date, end: Date): SkyEvent[] {
  const out: SkyEvent[] = [];
  for (const b of OUTER) {
    const t = A.SearchRelativeLongitude(b, 0, start);
    if (t.date >= end) continue;
    const mag = A.Illumination(b, t).mag;
    out.push({
      id: `opp-${b}-${t.date.getTime()}`,
      type: 'planet',
      glyph: { g: 'planet', color: colorOf(b), ring: b === A.Body.Saturn },
      when: t.date,
      title: `Oposisi ${nameOf(b)}`,
      desc: `${nameOf(b)} berada berseberangan dengan Matahari: terbit saat senja, terlihat sepanjang malam, dan paling dekat serta paling terang tahun ini (magnitudo ${mag.toFixed(1)}). Waktu terbaik untuk mengamatinya.`,
      target: { planet: b, name: nameOf(b) },
    });
  }
  return out;
}

function elongations(start: Date, end: Date): SkyEvent[] {
  const out: SkyEvent[] = [];
  for (const b of [A.Body.Mercury, A.Body.Venus]) {
    for (let e = A.SearchMaxElongation(b, start); e.time.date < end; e = A.SearchMaxElongation(b, new Date(e.time.date.getTime() + DAY))) {
      const evening = e.visibility === 'evening';
      out.push({
        id: `elong-${b}-${e.time.date.getTime()}`,
        type: 'planet',
        glyph: { g: 'elong', color: colorOf(b) },
        when: e.time.date,
        title: `${nameOf(b)} di Elongasi Terbesar ${evening ? 'Timur' : 'Barat'}`,
        desc: `${nameOf(b)} berada paling jauh dari Matahari di langit (${e.elongation.toFixed(1)}°), jadi paling mudah dilihat. Cari di ${evening ? 'ufuk barat setelah Matahari terbenam' : 'ufuk timur sebelum fajar'}.`,
        target: { planet: b, name: nameOf(b) },
      });
    }
  }
  return out;
}

const BRIGHT = [A.Body.Mercury, A.Body.Venus, A.Body.Mars, A.Body.Jupiter, A.Body.Saturn];

/** Close approaches: the Moon with a bright planet (< 4°) and two bright planets (< 2°). */
function conjunctions(start: Date, end: Date): SkyEvent[] {
  const bodies = [A.Body.Moon, ...BRIGHT];
  const step = 2 * 3600e3;
  const t0 = start.getTime() - step,
    n = Math.ceil((end.getTime() - t0) / step) + 1;
  const vec = bodies.map((b) => Array.from({ length: n }, (_, i) => A.GeoVector(b, new Date(t0 + i * step), true)));
  const sep = (a: A.Body, b: A.Body, t: number) =>
    A.AngleBetween(A.GeoVector(a, new Date(t), true), A.GeoVector(b, new Date(t), true));

  const out: SkyEvent[] = [];
  for (let i = 0; i < bodies.length; i++)
    for (let j = i + 1; j < bodies.length; j++) {
      const a = bodies[i],
        b = bodies[j];
      const limit = a === A.Body.Moon ? 4 : 2;
      const d = vec[i].map((v, k) => A.AngleBetween(v, vec[j][k]));
      for (let k = 1; k < n - 1; k++) {
        if (!(d[k] <= d[k - 1] && d[k] < d[k + 1] && d[k] < limit)) continue;
        // Refine the minimum (ternary search over the bracketing samples).
        let lo = t0 + (k - 1) * step,
          hi = t0 + (k + 1) * step;
        for (let it = 0; it < 24; it++) {
          const m1 = lo + (hi - lo) / 3,
            m2 = hi - (hi - lo) / 3;
          if (sep(a, b, m1) < sep(a, b, m2)) hi = m2;
          else lo = m1;
        }
        const when = new Date((lo + hi) / 2);
        if (when < start || when >= end) continue;
        // Too close to the Sun to see either? Skip.
        if (BRIGHT.filter((x) => x === a || x === b).some((x) => A.AngleFromSun(x, when) < 15)) continue;
        const s = sep(a, b, when.getTime());
        const planet = a === A.Body.Moon ? b : a;
        const evening = A.Elongation(planet, when).visibility === 'evening';
        const title = a === A.Body.Moon ? `Bulan dekat ${nameOf(b)}` : `Konjungsi ${nameOf(a)}–${nameOf(b)}`;
        out.push({
          id: `conj-${a}-${b}-${when.getTime()}`,
          type: 'conjunction',
          glyph: a === A.Body.Moon ? { g: 'moonNear', color: colorOf(b) } : { g: 'pair', a: colorOf(a), b: colorOf(b) },
          when,
          title,
          desc: `${nameOf(a)} dan ${nameOf(b)} tampak berdekatan, hanya ${s.toFixed(1)}° — ${s < 1 ? 'kurang dari' : 'sekitar ' + Math.max(1, Math.round(s)) + '×'} lebar jari kelingking pada lengan terentang. Paling mudah dilihat di langit ${evening ? 'barat setelah senja' : 'timur sebelum fajar'}.`,
          target: { planet, name: nameOf(planet) },
        });
      }
    }
  return out;
}

/** Bright stars and clusters on the Moon's path (J2000 RA/Dec, as in the sky catalogue). */
const MOON_NEIGHBOURS: { name: string; ra: number; dec: number; star: boolean; target: PickTarget }[] = [
  ...['Aldebaran', 'Regulus', 'Spica', 'Antares', 'Pollux'].flatMap((n) => {
    const s = STARS.find((x) => x[4] === n);
    return s ? [{ name: n, ra: s[0], dec: s[1], star: true, target: { kind: 'star' as const, name: n, ra: s[0], dec: s[1], mag: s[2] } }] : [];
  }),
  ...[
    ['M45', 'Pleiades'],
    ['M44', 'Gugus Sarang Lebah'],
  ].flatMap(([id, name]) => {
    const d = DSO_BY_ID[id];
    return d ? [{ name, ra: d.ra, dec: d.dec, star: false, target: { kind: 'dso' as const, name: d.name, ra: d.ra, dec: d.dec, mag: d.mag, refId: d.id } }] : [];
  }),
];

function moonNearStars(start: Date, end: Date): SkyEvent[] {
  const step = 2 * 3600e3;
  const t0 = start.getTime() - step,
    n = Math.ceil((end.getTime() - t0) / step) + 1;
  const moon = Array.from({ length: n }, (_, i) => A.GeoVector(A.Body.Moon, new Date(t0 + i * step), true));
  const out: SkyEvent[] = [];
  for (const o of MOON_NEIGHBOURS) {
    const r = (o.ra * Math.PI) / 180,
      dd = (o.dec * Math.PI) / 180;
    const sv = new A.Vector(Math.cos(dd) * Math.cos(r), Math.cos(dd) * Math.sin(r), Math.sin(dd), new A.AstroTime(start));
    const sepAt = (t: number) => A.AngleBetween(A.GeoVector(A.Body.Moon, new Date(t), true), sv);
    const d = moon.map((v) => A.AngleBetween(v, sv));
    for (let k = 1; k < n - 1; k++) {
      if (!(d[k] <= d[k - 1] && d[k] < d[k + 1] && d[k] < 6)) continue;
      let lo = t0 + (k - 1) * step,
        hi = t0 + (k + 1) * step;
      for (let it = 0; it < 20; it++) {
        const m1 = lo + (hi - lo) / 3,
          m2 = hi - (hi - lo) / 3;
        if (sepAt(m1) < sepAt(m2)) hi = m2;
        else lo = m1;
      }
      const when = new Date((lo + hi) / 2);
      if (when < start || when >= end || A.AngleFromSun(A.Body.Moon, when) < 25) continue;
      const sep = sepAt(when.getTime());
      out.push({
        id: `mstar-${o.name}-${when.getTime()}`,
        type: 'conjunction',
        glyph: { g: 'moonNear', color: o.star ? '#cfe0ff' : '#9fd8ff', star: true },
        when,
        title: `Bulan dekat ${o.name}`,
        desc:
          sep < 0.6
            ? `Bulan melintas sangat dekat ${o.name} (${sep.toFixed(1)}°) — dari sebagian tempat di Bumi, Bulan bahkan menutupinya (okultasi). Menarik dilihat dengan binokuler.`
            : `Bulan tampak berdekatan dengan ${o.name}, sekitar ${sep.toFixed(1)}°. Patokan mudah untuk menemukan ${o.star ? 'bintang terang ini' : 'gugus bintang ini'}.`,
        target: o.target,
      });
    }
  }
  return out;
}

function lunarApsides(start: Date, end: Date): SkyEvent[] {
  const out: SkyEvent[] = [];
  for (let a = A.SearchLunarApsis(start); a.time.date < end; a = A.NextLunarApsis(a)) {
    const near = a.kind === A.ApsisKind.Pericenter;
    const km = Math.round(a.dist_km / 100) * 100;
    out.push({
      id: `apsis-${a.time.date.getTime()}`,
      type: 'moon',
      glyph: { g: 'apsis', near },
      when: a.time.date,
      title: near ? 'Bulan di Perigee' : 'Bulan di Apogee',
      desc: near
        ? `Bulan berada di titik terdekat orbitnya, ± ${km.toLocaleString('id-ID')} km dari Bumi. Air pasang biasanya sedikit lebih tinggi.`
        : `Bulan berada di titik terjauh orbitnya, ± ${km.toLocaleString('id-ID')} km dari Bumi — tampak sekitar 12% lebih kecil dibanding saat perigee.`,
      target: { planet: 'Moon', name: 'Bulan' },
    });
  }
  return out;
}

/** Which calendar tab an event belongs to. */
export type EventTab = 'all' | 'moon' | 'meteor' | 'sky';
export function eventTab(e: SkyEvent): Exclude<EventTab, 'all'> {
  if (e.type === 'meteor') return 'meteor';
  if (e.type === 'moon' || e.glyph.g === 'moonNear' || e.glyph.g === 'lunarEclipse') return 'moon';
  return 'sky';
}

// ---------- "Lihat di langit" ----------

/** RA/Dec (degrees) of an event's target at a given time. */
export function targetRaDec(t: PickTarget, at: Date, loc: Loc): { ra: number; dec: number } {
  if ('planet' in t) {
    const eq = A.Equator(t.planet as A.Body, at, new A.Observer(loc.lat, loc.lon, 0), false, true);
    return { ra: eq.ra * 15, dec: eq.dec };
  }
  return { ra: t.ra, dec: t.dec };
}

/**
 * When to show the sky for an event: eclipses and seasons at their exact moment; anything else
 * at the darkest time within ±12 h of it where the target stands highest (a conjunction that
 * peaks at noon is shown at dusk or dawn instead).
 */
export function bestViewTime(e: SkyEvent, loc: Loc): Date {
  if (e.exact || !e.target) return e.when;
  const obs = new A.Observer(loc.lat, loc.lon, 0);
  let best = e.when,
    bestAlt = -Infinity;
  for (let h = -12; h <= 12; h += 0.5) {
    const t = new Date(e.when.getTime() + h * 3600e3);
    if (altitudeAt(A.Body.Sun, t, obs) > -10) continue;
    const { ra, dec } = targetRaDec(e.target, t, loc);
    const alt = A.Horizon(t, obs, ra / 15, dec).altitude;
    // Prefer times nearer the event when altitudes are similar.
    const score = alt - Math.abs(h) * 0.5;
    if (score > bestAlt) {
      bestAlt = score;
      best = t;
    }
  }
  return best;
}

/** Show the sky at the event: move the clock, mark the target and turn toward it. */
export function viewEventInSky(e: SkyEvent, ctx: AppCtx) {
  if (!e.target) return;
  const at = bestViewTime(e, ctx.loc);
  ctx.setTimeOffset(at.getTime() - Date.now());
  ctx.setTarget(e.target, at);
  const { ra, dec } = targetRaDec(e.target, at, ctx.loc);
  const v = eqToEnu(ra, dec, lstDeg(at, ctx.loc.lon), ctx.loc.lat);
  ctx.view.current.az = azOf(v);
  ctx.view.current.alt = Math.max(-20, altOf(v));
  ctx.go('sky');
}

// ---------- public ----------

/** All events in the given month (local time), sorted by time. */
export function monthEvents(year: number, month: number, loc: Loc): SkyEvent[] {
  const start = new Date(year, month, 1),
    end = new Date(year, month + 1, 1);
  const obs = new A.Observer(loc.lat, loc.lon, 0);
  return [
    ...moonPhases(start, end),
    ...seasons(start, end),
    ...lunarEclipses(start, end, obs),
    ...solarEclipses(start, end, obs),
    ...meteorPeaks(start, end),
    ...oppositions(start, end),
    ...elongations(start, end),
    ...conjunctions(start, end),
    ...moonNearStars(start, end),
    ...lunarApsides(start, end),
  ].sort((a, b) => a.when.getTime() - b.when.getTime());
}

/** The next `count` events from `from`, looking up to a few months ahead. */
export function upcomingEvents(from: Date, loc: Loc, count: number, types?: EventType[]): SkyEvent[] {
  const out: SkyEvent[] = [];
  for (let m = 0; m < 4 && out.length < count; m++) {
    const d = new Date(from.getFullYear(), from.getMonth() + m, 1);
    out.push(
      ...monthEvents(d.getFullYear(), d.getMonth(), loc).filter(
        (e) => e.when.getTime() >= from.getTime() - 6 * 3600e3 && (!types || types.includes(e.type)),
      ),
    );
  }
  return out.slice(0, count);
}

/** Local calendar key, e.g. "2026-12-14". Meteor nights belong to the evening they start. */
export function dayKey(e: SkyEvent | Date) {
  const d = e instanceof Date ? e : e.night ? new Date(e.when.getTime() - 12 * 3600e3) : e.when;
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

/** "Sen, 14 Des · 02.30" or, for meteor nights, "Malam 13–14 Des". */
export function eventTimeLabel(e: SkyEvent) {
  if (e.night) {
    const eve = new Date(e.when.getTime() - DAY);
    return `Malam ${eve.getDate()}–${fmtDay(e.when)}`;
  }
  return `${e.when.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' })} · ${e.when.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}`;
}
