import { CONST_BY_ID, STARS, rad } from '../lib/sky';

/** A constellation flattened to a unit box (y down), ready to be placed in the intro's space. */
export interface Figure {
  name: string;
  /** Position in space (design px at z) and half-size. */
  x: number;
  y: number;
  z: number;
  s: number;
  /** ax, ay, bx, by, t0, t1: a segment and where it falls (0–1) along its line's drawing order. */
  segments: [number, number, number, number, number, number][];
  /** x, y, magnitude, t: a star and when the drawn line reaches it. */
  stars: [number, number, number, number][];
}

// id, name, z, x, y, half-size
const LAYOUT: [string, string, number, number, number, number][] = [
  ['Ori', 'Orion', 3000, -430, -40, 430],
  ['Cyg', 'Cygnus', 3750, 470, -170, 390],
  ['Sco', 'Scorpius', 4500, -400, 170, 430],
  ['Cas', 'Cassiopeia', 5250, 440, 160, 300],
  ['UMa', 'Ursa Major', 6000, -470, -150, 460],
  ['Cru', 'Crux', 6750, 400, -60, 230],
  ['Leo', 'Leo', 7500, -380, 130, 390],
  ['Lyr', 'Lyra', 9000, 620, -330, 300],
  ['Gem', 'Gemini', 9250, -680, -300, 380],
  ['Sgr', 'Sagittarius', 9500, 640, 330, 420],
  ['Peg', 'Pegasus', 9700, -660, 320, 420],
  ['Tau', 'Taurus', 9900, 40, -560, 360],
];

function magnitudeAt(ra: number, dec: number): number {
  const c2 = Math.cos(dec * rad) ** 2;
  let best = 4.5;
  let bd = 0.05;
  for (const s of STARS) {
    const d = (s[0] - ra) ** 2 * c2 + (s[1] - dec) ** 2;
    if (d < bd) {
      bd = d;
      best = s[2];
    }
  }
  return best;
}

export function buildFigures(): Figure[] {
  return LAYOUT.map(([id, name, z, x, y, s]) => {
    const { lines } = CONST_BY_ID[id];
    const pts = lines.flat();
    // Gnomonic projection around the figure's mean direction.
    let X = 0,
      Y = 0,
      Z = 0;
    for (const [ra, dec] of pts) {
      X += Math.cos(dec * rad) * Math.cos(ra * rad);
      Y += Math.cos(dec * rad) * Math.sin(ra * rad);
      Z += Math.sin(dec * rad);
    }
    const ra0 = Math.atan2(Y, X);
    const dec0 = Math.atan2(Z, Math.hypot(X, Y));
    const project = ([ra, dec]: [number, number]): [number, number] => {
      const a = ra * rad - ra0;
      const d = dec * rad;
      const cosc = Math.sin(dec0) * Math.sin(d) + Math.cos(dec0) * Math.cos(d) * Math.cos(a);
      return [
        (-Math.cos(d) * Math.sin(a)) / cosc,
        -(Math.cos(dec0) * Math.sin(d) - Math.sin(dec0) * Math.cos(d) * Math.cos(a)) / cosc,
      ];
    };
    const flat = pts.map(project);
    const xs = flat.map((p) => p[0]);
    const ys = flat.map((p) => p[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const ext = Math.max(x1 - x0, y1 - y0) / 2;
    const place = (p: [number, number]): [number, number] => {
      const q = project(p);
      return [(q[0] - (x0 + x1) / 2) / ext, (q[1] - (y0 + y1) / 2) / ext];
    };

    const segments: Figure['segments'] = [];
    const stars = new Map<string, Figure['stars'][number]>();
    for (const line of lines) {
      const p = line.map(place);
      const lengths = p.slice(1).map((b, i) => Math.hypot(b[0] - p[i][0], b[1] - p[i][1]));
      const total = lengths.reduce((a, b) => a + b, 0) || 1;
      let run = 0;
      p.forEach((q, i) => {
        const t = run / total;
        const key = line[i].join();
        const seen = stars.get(key);
        if (!seen) stars.set(key, [q[0], q[1], magnitudeAt(...line[i]), t]);
        else seen[3] = Math.min(seen[3], t);
        if (i < lengths.length) {
          run += lengths[i];
          segments.push([q[0], q[1], p[i + 1][0], p[i + 1][1], t, run / total]);
        }
      });
    }
    return { name, x, y, z, s, segments, stars: [...stars.values()] };
  });
}
