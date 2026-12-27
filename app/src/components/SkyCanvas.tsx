import { useEffect, useRef, type MutableRefObject } from 'react';
import { introCover } from '../vfx/introCover';
import { lstDeg, solarSystem, sunAltitude, type BodyPos, type Loc } from '../lib/astro';
import { DSOS, SHOWERS, dsoClass, showerStatus, type DsoClass, type Shower } from '../lib/deepsky';
import {
  CONSTELLATIONS,
  STARS,
  Projector,
  altOf,
  basisFromAzAlt,
  bvColor,
  constellationAt,
  cross,
  dot,
  enuToEq,
  eqToEnu,
  type Basis,
  type Constellation,
  type Vec3,
} from '../lib/sky';

export interface View {
  az: number;
  alt: number;
  fov: number;
}

export interface SkyObject {
  kind: 'star' | 'planet' | 'moon' | 'sun' | 'const' | 'dso' | 'shower';
  name: string;
  ra: number;
  dec: number;
  mag?: number;
  constId?: string;
  /** DSO or meteor-shower id, for kind 'dso' / 'shower' */
  refId?: string;
}

/** Where the centre of the screen points (for the coordinate readout). */
export interface ViewInfo {
  az: number;
  alt: number;
  ra: number;
  dec: number;
  fov: number;
}

export interface AimInfo {
  c: Constellation;
  dist: number;
  alt: number;
}

interface Props {
  loc: Loc;
  view: MutableRefObject<View>;
  timeOffset: number;
  arBasis?: MutableRefObject<Basis | null>;
  transparent?: boolean;
  reticle?: boolean;
  showLines?: boolean;
  showLabels?: boolean;
  /** Sun, Moon, planets and the ecliptic (default on) */
  showSolar?: boolean;
  /** Deep-sky objects: galaxies, clusters, nebulae (default off) */
  showDso?: boolean;
  /** Radiants of active meteor showers, with occasional animated meteors (default off) */
  showMeteors?: boolean;
  highlight?: string | null;
  target?: SkyObject | null;
  onSelect?: (o: SkyObject | null) => void;
  onAim?: (a: AimInfo | null) => void;
  /** Called ~10×/s with the direction of the screen centre */
  onView?: (v: ViewInfo) => void;
  /** Small + at the screen centre, marking the point the readout refers to */
  centerMark?: boolean;
  canvasRef?: MutableRefObject<HTMLCanvasElement | null>;
}

const CARDINALS: [string, number][] = [
  ['U', 0],
  ['TL', 45],
  ['T', 90],
  ['TG', 135],
  ['S', 180],
  ['BD', 225],
  ['B', 270],
  ['BL', 315],
];
const DSO_COLOR: Record<DsoClass, string> = {
  galaxy: '#ff9fd0',
  globular: '#ffd27a',
  open: '#9fe6ff',
  nebula: '#8ef0b5',
  planetary: '#8ef0b5',
  other: '#c9b8ff',
};
const METEOR_COLOR = '#ffb27a';
const OBLIQUITY = 23.44 * (Math.PI / 180);
// Ecliptic as RA/Dec, sampled every 2°.
const ECLIPTIC = Array.from({ length: 181 }, (_, i) => {
  const l = (i * 2 * Math.PI) / 180;
  const ra = (Math.atan2(Math.sin(l) * Math.cos(OBLIQUITY), Math.cos(l)) * 180) / Math.PI;
  return [(ra + 360) % 360, (Math.asin(Math.sin(OBLIQUITY) * Math.sin(l)) * 180) / Math.PI] as const;
});

interface Meteor {
  shower: Shower;
  t0: number;
  /** direction of travel away from the radiant, radians */
  dirAng: number;
  /** start distance from the radiant and trail length, degrees */
  d0: number;
  len: number;
  /** lifetime, ms */
  dur: number;
}

const norm = (v: Vec3): Vec3 => {
  const l = Math.hypot(...v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const lerp = (a: Vec3, b: Vec3, t: number): Vec3 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

export default function SkyCanvas(props: Props) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const p = useRef(props);
  p.current = props;
  const picks = useRef<{ x: number; y: number; o: SkyObject; r: number }[]>([]);
  const smooth = useRef<Basis | null>(null);

  // ---------- render loop ----------
  useEffect(() => {
    const canvas = ref.current!;
    if (props.canvasRef) props.canvasRef.current = canvas;
    const ctx = canvas.getContext('2d')!;
    let raf = 0;
    let solar: { t: number; list: BodyPos[]; sunAlt: number; showers: { s: Shower; rate: number }[] } = {
      t: 0,
      list: [],
      sunAlt: -90,
      showers: [],
    };
    const meteors: Meteor[] = [];
    let nextMeteor = 0;
    let lastAim = 0;
    let lastView = 0;
    let drawn = false;

    const frame = () => {
      raf = requestAnimationFrame(frame);
      // Draw once behind the intro (the slow first pass), then wait until it opens.
      if (introCover.active && drawn) return;
      drawn = true;
      const P = p.current;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const W = canvas.clientWidth,
        H = canvas.clientHeight;
      if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const now = new Date(Date.now() + P.timeOffset);
      if (Math.abs(now.getTime() - solar.t) > 20_000) {
        solar = {
          t: now.getTime(),
          list: solarSystem(now, P.loc),
          sunAlt: sunAltitude(now, P.loc),
          showers: SHOWERS.map((s) => ({ s, rate: showerStatus(s, now).rate })).filter((x) => x.rate > 0),
        };
      }
      const lst = lstDeg(now, P.loc.lon);
      const lat = P.loc.lat;
      const enu = (ra: number, dec: number) => eqToEnu(ra, dec, lst, lat);

      // Camera basis: AR sensors (smoothed) or manual az/alt.
      const sensor = P.arBasis?.current;
      let basis: Basis;
      if (sensor) {
        const s = smooth.current ?? sensor;
        const f = norm(lerp(s.f, sensor.f, 0.22));
        let u = lerp(s.u, sensor.u, 0.22);
        u = norm(lerp(u, f, -dot(u, f)));
        const r = norm(cross(f, u));
        basis = { f, r, u: norm(cross(r, f)) };
        smooth.current = basis;
      } else {
        smooth.current = null;
        basis = basisFromAzAlt(P.view.current.az, P.view.current.alt);
      }
      const fov = P.view.current.fov;
      const pr = new Projector(basis, W, H, fov);
      const out: typeof picks.current = [];

      // Sky & ground.
      ctx.clearRect(0, 0, W, H);
      const sunAlt = solar.sunAlt;
      const day = Math.max(0, Math.min(1, (sunAlt + 12) / 18));
      if (!P.transparent) {
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, mix('#02040b', '#2f6fb6', day));
        g.addColorStop(1, mix('#0a1230', '#8fc0ea', day));
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
      }
      const cell = 16;
      ctx.fillStyle = P.transparent ? 'rgba(10,20,12,0.35)' : mix('#0b130c', '#2d4a2a', day);
      ctx.beginPath();
      for (let y = 0; y < H; y += cell)
        for (let x = 0; x < W; x += cell) {
          if (pr.unproject(x + cell / 2, y + cell / 2)[2] < 0) ctx.rect(x, y, cell + 0.5, cell + 0.5);
        }
      ctx.fill();

      // Horizon line + cardinals.
      ctx.strokeStyle = 'rgba(120,200,140,0.55)';
      ctx.lineWidth = 1;
      polyline(
        ctx,
        pr,
        Array.from(
          { length: 181 },
          (_, i) => [Math.sin((i * 2 * Math.PI) / 180), Math.cos((i * 2 * Math.PI) / 180), 0] as Vec3,
        ),
      );
      ctx.font = '600 13px system-ui';
      ctx.textAlign = 'center';
      for (const [label, az] of CARDINALS) {
        const s = pr.project([Math.sin((az * Math.PI) / 180), Math.cos((az * Math.PI) / 180), 0]);
        if (!s || dot([Math.sin((az * Math.PI) / 180), Math.cos((az * Math.PI) / 180), 0], basis.f) < 0) continue;
        ctx.fillStyle = label === 'U' ? '#ff7a7a' : 'rgba(170,230,180,0.9)';
        ctx.fillText(label, s[0], s[1] + 18);
      }

      const starFade = P.transparent ? 1 : Math.max(0.12, 1 - day * 1.1);
      const aimedId = P.highlight;

      // Constellation lines.
      if (P.showLines !== false) {
        for (const c of CONSTELLATIONS) {
          const hi = c.id === aimedId;
          ctx.strokeStyle = hi ? 'rgba(255,214,102,0.95)' : `rgba(110,160,255,${0.42 * starFade + 0.08})`;
          ctx.lineWidth = hi ? 2.2 : 1;
          for (const seg of c.lines)
            polyline(
              ctx,
              pr,
              seg.map(([ra, dec]) => enu(ra, dec)),
            );
        }
      }

      // Ecliptic (part of the solar-system layer).
      const showSolar = P.showSolar !== false;
      if (showSolar) {
        ctx.save();
        ctx.setLineDash([6, 6]);
        ctx.strokeStyle = `rgba(255,200,120,${0.3 * starFade + 0.1})`;
        ctx.lineWidth = 1;
        polyline(
          ctx,
          pr,
          ECLIPTIC.map(([ra, dec]) => enu(ra, dec)),
        );
        ctx.restore();
      }

      // Stars.
      const magLimit = Math.min(5.8, 3.6 + (120 - fov) / 30) - (P.transparent ? 0.8 : 0);
      for (const s of STARS) {
        if (s[2] > magLimit) break; // sorted by magnitude
        const v = enu(s[0], s[1]);
        const xy = pr.project(v);
        if (!xy || xy[0] < -5 || xy[1] < -5 || xy[0] > W + 5 || xy[1] > H + 5) continue;
        const r = Math.max(0.5, (magLimit + 0.8 - s[2]) * 0.55) * Math.sqrt(90 / Math.max(fov, 30));
        const a = (v[2] < 0 ? 0.35 : 1) * starFade;
        ctx.globalAlpha = a;
        ctx.fillStyle = bvColor(s[3]);
        if (s[2] < 1.5) {
          ctx.shadowColor = bvColor(s[3]);
          ctx.shadowBlur = 8;
        }
        ctx.beginPath();
        ctx.arc(xy[0], xy[1], r, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        if (s[4]) {
          out.push({ x: xy[0], y: xy[1], r: 14, o: { kind: 'star', name: s[4], ra: s[0], dec: s[1], mag: s[2] } });
          if (P.showLabels !== false && s[2] < (fov < 60 ? 2.6 : 1.4)) {
            ctx.fillStyle = 'rgba(220,230,255,0.75)';
            ctx.font = '11px system-ui';
            ctx.textAlign = 'left';
            ctx.fillText(s[4], xy[0] + r + 4, xy[1] + 4);
          }
        }
      }
      ctx.globalAlpha = 1;

      // Constellation names.
      if (P.showLabels !== false) {
        ctx.textAlign = 'center';
        for (const c of CONSTELLATIONS) {
          const xy = pr.project(enu(c.ra, c.dec));
          if (!xy) continue;
          const hi = c.id === aimedId;
          ctx.font = hi ? '700 14px system-ui' : '600 11px system-ui';
          ctx.fillStyle = hi ? '#ffd666' : `rgba(150,185,255,${0.75 * starFade + 0.2})`;
          ctx.fillText(c.name.toUpperCase(), xy[0], xy[1]);
          out.push({
            x: xy[0],
            y: xy[1] - 4,
            r: 30,
            o: { kind: 'const', name: c.name, ra: c.ra, dec: c.dec, constId: c.id },
          });
        }
      }

      // Deep-sky objects.
      if (P.showDso) {
        const pxPerDeg = (pr.scale * Math.PI) / 180;
        const dsoLimit = fov < 45 ? 99 : fov < 75 ? 8.5 : 7;
        ctx.lineWidth = 1.3;
        for (const d of DSOS) {
          if (d.mag > dsoLimit) continue;
          const v = enu(d.ra, d.dec);
          const xy = pr.project(v);
          if (!xy || xy[0] < -40 || xy[1] < -40 || xy[0] > W + 40 || xy[1] > H + 40) continue;
          const cls = dsoClass(d.type);
          const r = Math.max(5, Math.min(48, (d.size / 120) * pxPerDeg));
          const hi = P.target?.kind === 'dso' && P.target.refId === d.id;
          ctx.globalAlpha = (v[2] < 0 ? 0.35 : 0.9) * Math.max(0.35, starFade);
          ctx.strokeStyle = hi ? '#7cf3c4' : DSO_COLOR[cls];
          drawDso(ctx, cls, xy[0], xy[1], r);
          if (P.showLabels !== false && (fov < 70 || d.mag < 5)) {
            // Wide view: short Messier number; zoomed in (or non-Messier): the name.
            const messier = /^M\d+$/.test(d.id);
            ctx.fillStyle = DSO_COLOR[cls];
            ctx.font = '10px system-ui';
            ctx.textAlign = 'left';
            ctx.fillText(fov < 40 || !messier ? d.name : d.id, xy[0] + r + 3, xy[1] + 3);
          }
          out.push({
            x: xy[0],
            y: xy[1],
            r: Math.max(16, r),
            o: { kind: 'dso', name: d.name, ra: d.ra, dec: d.dec, mag: d.mag, refId: d.id },
          });
        }
        ctx.globalAlpha = 1;
      }

      // Meteor-shower radiants + animated meteors.
      if (P.showMeteors) {
        const t = performance.now();
        const visible = solar.showers.filter(({ s }) => altOf(enu(s.ra, s.dec)) > -15);
        // Busier showers spawn more often (exaggerated so something actually happens on screen).
        if (t > nextMeteor && visible.length && day < 0.6) {
          const weight = (x: { rate: number }) => Math.sqrt(x.rate + 1);
          const total = visible.reduce((a, x) => a + weight(x), 0);
          let pick = Math.random() * total;
          const src = visible.find((x) => (pick -= weight(x)) <= 0) ?? visible[0];
          meteors.push({
            shower: src.s,
            t0: t,
            dirAng: Math.random() * Math.PI * 2,
            d0: 4 + Math.random() * 25,
            len: 8 + Math.random() * 14,
            dur: 500 + Math.random() * 500,
          });
          nextMeteor = t + (-Math.log(1 - Math.random()) * 14000) / Math.sqrt(total);
        }
        for (let i = meteors.length - 1; i >= 0; i--) {
          const m = meteors[i];
          const k = (t - m.t0) / m.dur;
          if (k > 1) {
            meteors.splice(i, 1);
            continue;
          }
          const rad0 = enu(m.shower.ra, m.shower.dec),
            north = enu(m.shower.ra, m.shower.dec + 1);
          const hv = offsetFrom(rad0, north, m.dirAng, m.d0 + m.len * k);
          const tv = offsetFrom(rad0, north, m.dirAng, m.d0 + m.len * Math.max(0, k - 0.45));
          if (hv[2] < 0) continue;
          const a = pr.project(tv),
            b = pr.project(hv);
          if (!a || !b) continue;
          const g = ctx.createLinearGradient(a[0], a[1], b[0], b[1]);
          g.addColorStop(0, 'rgba(255,240,220,0)');
          g.addColorStop(1, `rgba(255,245,230,${0.95 * Math.sin(Math.PI * k)})`);
          ctx.strokeStyle = g;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(a[0], a[1]);
          ctx.lineTo(b[0], b[1]);
          ctx.stroke();
        }
        for (const { s, rate } of solar.showers) {
          const v = enu(s.ra, s.dec);
          const xy = pr.project(v);
          if (!xy) continue;
          ctx.globalAlpha = v[2] < 0 ? 0.4 : 1;
          ctx.strokeStyle = METEOR_COLOR;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(xy[0], xy[1], 5, 0, Math.PI * 2);
          for (let i = 0; i < 8; i++) {
            const an = (i * Math.PI) / 4;
            ctx.moveTo(xy[0] + Math.cos(an) * 9, xy[1] + Math.sin(an) * 9);
            ctx.lineTo(xy[0] + Math.cos(an) * 16, xy[1] + Math.sin(an) * 16);
          }
          ctx.stroke();
          ctx.fillStyle = METEOR_COLOR;
          ctx.font = '600 11px system-ui';
          // Below the symbol: planets/DSO labels sit to the right, so this keeps them apart.
          ctx.textAlign = 'center';
          ctx.fillText(`${s.name} · ~${rate}/jam`, xy[0], xy[1] + 30);
          ctx.globalAlpha = 1;
          out.push({
            x: xy[0],
            y: xy[1],
            r: 22,
            o: { kind: 'shower', name: `Hujan meteor ${s.name}`, ra: s.ra, dec: s.dec, refId: s.id },
          });
        }
      } else meteors.length = 0;

      // Sun, Moon, planets.
      for (const b of showSolar ? solar.list : []) {
        const xy = pr.project(enu(b.ra, b.dec));
        if (!xy) continue;
        const r = b.kind === 'planet' ? 4 : 11 * Math.sqrt(60 / fov) + 6;
        ctx.fillStyle = b.color;
        ctx.shadowColor = b.color;
        ctx.shadowBlur = b.kind === 'planet' ? 10 : 30;
        ctx.beginPath();
        ctx.arc(xy[0], xy[1], r, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#ffe9b0';
        ctx.font = '600 12px system-ui';
        ctx.textAlign = 'left';
        ctx.fillText(b.nama, xy[0] + r + 5, xy[1] - 4);
        out.push({
          x: xy[0],
          y: xy[1],
          r: r + 14,
          o: { kind: b.kind, name: b.nama, ra: b.ra, dec: b.dec, mag: b.mag },
        });
      }

      // Target marker / off-screen arrow.
      if (P.target) drawTarget(ctx, pr, enu(P.target.ra, P.target.dec), P.target.name, W, H);

      if (P.centerMark && !P.reticle) {
        ctx.strokeStyle = 'rgba(255,255,255,0.55)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(W / 2 - 9, H / 2);
        ctx.lineTo(W / 2 - 3, H / 2);
        ctx.moveTo(W / 2 + 3, H / 2);
        ctx.lineTo(W / 2 + 9, H / 2);
        ctx.moveTo(W / 2, H / 2 - 9);
        ctx.lineTo(W / 2, H / 2 - 3);
        ctx.moveTo(W / 2, H / 2 + 3);
        ctx.lineTo(W / 2, H / 2 + 9);
        ctx.stroke();
      }

      // Reticle.
      if (P.reticle) {
        ctx.strokeStyle = aimedId ? '#ffd666' : 'rgba(255,255,255,0.75)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(W / 2, H / 2, 38, 0, Math.PI * 2);
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          ctx.moveTo(W / 2 + dx * 46, H / 2 + dy * 46);
          ctx.lineTo(W / 2 + dx * 60, H / 2 + dy * 60);
        }
        ctx.stroke();
      }

      picks.current = out;

      if (P.onView && performance.now() - lastView > 100) {
        lastView = performance.now();
        const [ra, dec] = enuToEq(basis.f, lst, lat);
        P.onView({
          az: ((Math.atan2(basis.f[0], basis.f[1]) * 180) / Math.PI + 360) % 360,
          alt: altOf(basis.f),
          ra,
          dec,
          fov,
        });
      }
      if (P.onAim && performance.now() - lastAim > 250) {
        lastAim = performance.now();
        const hit = constellationAt(basis.f, lst, lat, Math.max(8, fov / 5));
        P.onAim(hit);
      }
      // Keep `view` in sync with AR so switching back to manual starts from the same spot.
      if (sensor) {
        const alt = altOf(basis.f);
        P.view.current.alt = alt;
        P.view.current.az = ((Math.atan2(basis.f[0], basis.f[1]) * 180) / Math.PI + 360) % 360;
      }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  // ---------- interaction: drag to pan, pinch / wheel to zoom, tap to select ----------
  useEffect(() => {
    const el = ref.current!;
    const pts = new Map<number, { x: number; y: number }>();
    let moved = 0;
    let pinch0 = 0,
      fov0 = 60;
    const zoom = (f: number) => {
      const v = p.current.view.current;
      v.fov = Math.max(10, Math.min(130, v.fov * f));
    };
    const down = (e: PointerEvent) => {
      el.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      moved = 0;
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        pinch0 = Math.hypot(a.x - b.x, a.y - b.y);
        fov0 = p.current.view.current.fov;
      }
    };
    const move = (e: PointerEvent) => {
      const prev = pts.get(e.pointerId);
      if (!prev) return;
      const cur = { x: e.clientX, y: e.clientY };
      pts.set(e.pointerId, cur);
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        p.current.view.current.fov = Math.max(10, Math.min(130, fov0 * (pinch0 / d)));
        moved += 10;
        return;
      }
      const dx = cur.x - prev.x,
        dy = cur.y - prev.y;
      moved += Math.abs(dx) + Math.abs(dy);
      if (p.current.arBasis?.current) return; // AR controls direction
      const v = p.current.view.current;
      const k = v.fov / el.clientWidth;
      v.az = (v.az - dx * k + 360) % 360;
      v.alt = Math.max(-85, Math.min(89, v.alt + dy * k));
    };
    const up = (e: PointerEvent) => {
      const had = pts.delete(e.pointerId);
      if (!had || moved > 6 || pts.size > 0) return;
      const rect = el.getBoundingClientRect();
      const x = e.clientX - rect.left,
        y = e.clientY - rect.top;
      let best: SkyObject | null = null,
        bd = Infinity;
      for (const c of picks.current) {
        const d = Math.hypot(c.x - x, c.y - y);
        // prefer point objects over constellation labels
        const score = c.o.kind === 'const' ? d + 12 : d;
        if (d < c.r && score < bd) {
          bd = score;
          best = c.o;
        }
      }
      p.current.onSelect?.(best);
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      zoom(e.deltaY > 0 ? 1.1 : 0.9);
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', wheel, { passive: false });
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      el.removeEventListener('wheel', wheel);
    };
  }, []);

  return <canvas ref={ref} className="sky-canvas" />;
}

function polyline(ctx: CanvasRenderingContext2D, pr: Projector, pts: Vec3[]) {
  ctx.beginPath();
  let pen = false;
  let last: [number, number] | null = null;
  for (const v of pts) {
    const s = pr.project(v);
    // break the line when a point is behind us or the jump is huge (projection wrap)
    if (!s || (last && Math.hypot(s[0] - last[0], s[1] - last[1]) > 2 * Math.max(pr.w, pr.h))) {
      pen = false;
      last = s;
      continue;
    }
    if (pen) ctx.lineTo(s[0], s[1]);
    else ctx.moveTo(s[0], s[1]);
    pen = true;
    last = s;
  }
  ctx.stroke();
}

function drawTarget(ctx: CanvasRenderingContext2D, pr: Projector, v: Vec3, name: string, W: number, H: number) {
  const s = pr.project(v);
  const inside = s && s[0] > 20 && s[1] > 20 && s[0] < W - 20 && s[1] < H - 20 && dot(v, pr.b.f) > 0;
  ctx.strokeStyle = '#7cf3c4';
  ctx.fillStyle = '#7cf3c4';
  ctx.lineWidth = 2;
  if (inside) {
    const t = (performance.now() / 600) % 1;
    ctx.globalAlpha = 1 - t;
    ctx.beginPath();
    ctx.arc(s[0], s[1], 18 + t * 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(s[0], s[1], 16, 0, Math.PI * 2);
    ctx.stroke();
    return;
  }
  // Arrow at the screen edge pointing toward the target.
  const ang = Math.atan2(-dot(v, pr.b.u), dot(v, pr.b.r));
  const R = Math.min(W, H) / 2 - 46;
  const x = W / 2 + Math.cos(ang) * R,
    y = H / 2 + Math.sin(ang) * R;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-10, -12);
  ctx.lineTo(-4, 0);
  ctx.lineTo(-10, 12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.font = '600 12px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText(name, x - Math.cos(ang) * 30, y - Math.sin(ang) * 30 + 4);
}

function mix(a: string, b: string, t: number) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return `rgb(${pa.map((x, i) => Math.round(x + (pb[i] - x) * t)).join(',')})`;
}

/** Symbol per DSO class, in the style of printed star charts. */
function drawDso(ctx: CanvasRenderingContext2D, cls: DsoClass, x: number, y: number, r: number) {
  ctx.beginPath();
  switch (cls) {
    case 'galaxy':
      ctx.ellipse(x, y, r, r * 0.5, -Math.PI / 6, 0, Math.PI * 2);
      break;
    case 'globular':
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.moveTo(x - r, y);
      ctx.lineTo(x + r, y);
      ctx.moveTo(x, y - r);
      ctx.lineTo(x, y + r);
      break;
    case 'open':
      ctx.save();
      ctx.setLineDash([2.5, 2.5]);
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      return;
    case 'nebula':
      ctx.roundRect(x - r, y - r, r * 2, r * 2, r * 0.35);
      break;
    case 'planetary':
      ctx.arc(x, y, r * 0.6, 0, Math.PI * 2);
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        ctx.moveTo(x + dx * r * 0.6, y + dy * r * 0.6);
        ctx.lineTo(x + dx * r * 1.1, y + dy * r * 1.1);
      }
      break;
    default:
      ctx.moveTo(x, y - r);
      ctx.lineTo(x + r, y);
      ctx.lineTo(x, y + r);
      ctx.lineTo(x - r, y);
      ctx.closePath();
  }
  ctx.stroke();
}

/**
 * The point `deg` degrees from unit vector `c`, heading at angle `ang` measured from
 * the direction of the nearby point `toward`.
 */
function offsetFrom(c: Vec3, toward: Vec3, ang: number, deg: number): Vec3 {
  const k = dot(toward, c);
  const a = norm([toward[0] - c[0] * k, toward[1] - c[1] * k, toward[2] - c[2] * k]);
  const b = cross(c, a);
  const d = [0, 1, 2].map((i) => Math.cos(ang) * a[i] + Math.sin(ang) * b[i]);
  const t = (deg * Math.PI) / 180;
  return [0, 1, 2].map((i) => Math.cos(t) * c[i] + Math.sin(t) * d[i]) as Vec3;
}
