import { buildFigures, type Figure } from './introFigures';
import * as S from './introShaders';

/**
 * Real-time intro: a flight past the constellations, into a black hole, and out through it
 * onto the live app. Everything on screen is a pure function of `t` (seconds), so a frame
 * can be rendered at any moment; slow phones lose resolution, never timing.
 *
 * Lengths are "design px": the view always fits inside 1080×1920 (portrait) or 1920×1080.
 */

const FOCAL = 900;
const OVERSCAN = 1.35; // sky rendered beyond the frame, for the swirl to pull in
const NEBULA: [number, number] = [1400, 850]; // half extent before fitting
const PORTAL_AT = 15.35;

/** Where the full film and the short dive start, and where both end. */
export const INTRO_START = { full: 0, short: 12.8 };
export const INTRO_END = 16.4;
/** The app starts moving towards the viewer when the portal opens. */
export const INTRO_REVEAL = 15.5;

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

function mulberry32(a: number) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- choreography ----------
function speed(t: number) {
  if (t < 9) return 520;
  if (t < 11) return 520 - 320 * smooth(9, 11, t);
  if (t < 12.5) return 200;
  return 200 + 3800 * Math.pow(Math.min(t - 12.5, 3.6) / 3.4, 3);
}
const TRAVEL_STEP = 1 / 60;
const TRAVEL = [0];
for (let i = 1; i <= 18 * 60; i++) TRAVEL.push(TRAVEL[i - 1] + speed((i - 0.5) * TRAVEL_STEP) * TRAVEL_STEP);
const cameraZ = (t: number) => {
  const i = clamp(t / TRAVEL_STEP, 0, TRAVEL.length - 1.001);
  const f = Math.floor(i);
  return TRAVEL[f] + (TRAVEL[f + 1] - TRAVEL[f]) * (i - f);
};
function horizon(t: number) {
  if (t < 12.5) return 4 + 80 * smooth(9.6, 12.5, t);
  return 84 * Math.exp(Math.log(2600 / 84) * Math.pow(clamp((t - 12.5) / 3.4, 0, 1), 2.2));
}

// ---------- textures drawn once ----------
function canvas2d(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c.getContext('2d')!;
}

/** Milky Way clouds and dust lane; the fine stars are drawn separately, as points. */
function drawNebula(rnd: () => number) {
  const n = 512;
  const g = canvas2d(n, n);
  const [w, h] = [NEBULA[0] * 2, NEBULA[1] * 2];
  g.scale(n / w, n / h);
  g.fillStyle = '#02030a';
  g.fillRect(0, 0, w, h);
  const blob = (x: number, y: number, r: number, color: string, a: number) => {
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(${color},${a})`);
    gr.addColorStop(0.5, `rgba(${color},${a * 0.42})`);
    gr.addColorStop(1, `rgba(${color},0)`);
    g.fillStyle = gr;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  };
  const band = (u: number) => h * 0.78 - u * h * 0.55;
  g.globalCompositeOperation = 'lighter';
  const tints = ['92,56,200', '40,60,170', '150,60,170', '30,120,150', '110,80,230'];
  for (let i = 0; i < 90; i++) {
    const u = rnd();
    blob(u * w, band(u) + (rnd() - 0.5) * 400, 120 + rnd() * 420, tints[Math.floor(rnd() * 5)], 0.05 + rnd() * 0.07);
  }
  // Colour accents near the middle, which is all a phone sees of the band.
  for (const [x, y, r, color, a] of [
    [1720, 700, 480, '190,60,170', 0.3],
    [1540, 560, 300, '230,90,150', 0.16],
    [1060, 1010, 460, '30,120,190', 0.3],
    [1250, 1180, 320, '40,170,180', 0.13],
  ] as const) {
    blob(x, y, r, color, a);
  }
  g.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 40; i++) {
    const u = 0.1 + rnd() * 0.8;
    blob(u * w, band(u) + (rnd() - 0.5) * 150, 60 + rnd() * 150, '2,3,10', 0.36);
  }
  // Each gradient is dithered by the browser; averaging down removes the weave that leaves when magnified.
  let src = g.canvas;
  for (let size = n / 2; size >= 128; size /= 2) {
    const half = canvas2d(size, size);
    half.drawImage(src, 0, 0, size, size);
    src = half.canvas;
  }
  return src;
}

/** Tileable fractal noise, so the shader needs one fetch instead of five octaves of hashing. */
function noisePixels(rnd: () => number) {
  const n = 256;
  const sum = new Float32Array(n * n);
  let amp = 0.5;
  for (let cells = 8; cells <= 128; cells *= 2, amp *= 0.5) {
    const lattice = Float32Array.from({ length: cells * cells }, rnd);
    for (let y = 0; y < n; y++) {
      const v = (y / n) * cells;
      const y0 = Math.floor(v);
      const fy = (v - y0) ** 2 * (3 - 2 * (v - y0));
      const [r0, r1] = [y0 * cells, ((y0 + 1) % cells) * cells];
      for (let x = 0; x < n; x++) {
        const u = (x / n) * cells;
        const x0 = Math.floor(u);
        const x1 = (x0 + 1) % cells;
        const fx = (u - x0) ** 2 * (3 - 2 * (u - x0));
        const a = lattice[r0 + x0] + (lattice[r0 + x1] - lattice[r0 + x0]) * fx;
        const b = lattice[r1 + x0] + (lattice[r1 + x1] - lattice[r1 + x0]) * fx;
        sum[y * n + x] += amp * (a + (b - a) * fy);
      }
    }
  }
  const px = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) px.fill(clamp(sum[i], 0, 1) * 255, i * 4, i * 4 + 4);
  return px;
}

const LABEL_ROW = 64;
const LABEL_FONT = 34;
function drawLabels(figures: Figure[]) {
  const g = canvas2d(512, 1024);
  g.font = `600 ${LABEL_FONT}px 'Segoe UI', system-ui, Roboto, sans-serif`;
  g.letterSpacing = `${LABEL_FONT * 0.3}px`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#fff';
  figures.forEach((f, i) => {
    const y = (i + 0.5) * LABEL_ROW;
    g.shadowColor = 'rgba(255,255,255,0.55)';
    g.shadowBlur = 12;
    g.fillText(f.name.toUpperCase(), 256 + LABEL_FONT * 0.15, y, 490);
  });
  return g.canvas;
}

// ---------- WebGL helpers ----------
interface Program {
  use: () => void;
  f: (name: string, ...v: number[]) => void;
  i: (name: string, v: number) => void;
  attrib: (name: string) => number;
}

function program(gl: WebGLRenderingContext, vs: string, fs: string): Program {
  const p = gl.createProgram()!;
  for (const [type, src] of [
    [gl.VERTEX_SHADER, vs],
    [gl.FRAGMENT_SHADER, fs],
  ] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'link');
  const uniforms = new Map<string, WebGLUniformLocation | null>();
  const loc = (n: string) => {
    if (!uniforms.has(n)) uniforms.set(n, gl.getUniformLocation(p, n));
    return uniforms.get(n)!;
  };
  const attribs = new Map<string, number>();
  return {
    use: () => gl.useProgram(p),
    f: (n, ...v) => (v.length === 1 ? gl.uniform1f(loc(n), v[0]) : gl.uniform2f(loc(n), v[0], v[1])),
    i: (n, v) => gl.uniform1i(loc(n), v),
    attrib: (n) => {
      if (!attribs.has(n)) attribs.set(n, gl.getAttribLocation(p, n));
      return attribs.get(n)!;
    },
  };
}

interface Mesh {
  buffer: WebGLBuffer;
  layout: [string, number][];
  stride: number;
  count: number;
}

const CORNERS = [0, -1, 1, -1, 0, 1, 0, 1, 1, -1, 1, 1];

/** One interleaved buffer; with `quads`, each record becomes two triangles carrying aCorner. */
function mesh(gl: WebGLRenderingContext, records: number[][], layout: [string, number][], quads = true): Mesh {
  const data: number[] = [];
  for (const r of records) {
    if (!quads) data.push(...r);
    else for (let c = 0; c < 12; c += 2) data.push(...r, CORNERS[c], CORNERS[c + 1]);
  }
  const buffer = gl.createBuffer()!;
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
  const full: [string, number][] = quads ? [...layout, ['aCorner', 2]] : layout;
  const floats = full.reduce((a, [, n]) => a + n, 0);
  return { buffer, layout: full, stride: floats * 4, count: data.length / floats };
}

export interface IntroEngine {
  /** Draws the frame at `t` seconds; `start` is where this run began (it fades in from there). */
  render: (t: number, start: number) => void;
  /** Lowers the internal resolution one notch. False when already at the floor. */
  degrade: () => boolean;
  destroy: () => void;
}

/** Throws when WebGL is unavailable; the caller then goes straight to the app. */
export function createIntro(canvas: HTMLCanvasElement): IntroEngine {
  const gl = canvas.getContext('webgl', {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    powerPreference: 'high-performance',
  });
  if (!gl) throw new Error('WebGL unavailable');

  const rnd = mulberry32(88);
  const figures = buildFigures();

  const progs = {
    dust: program(gl, S.DUST_VS, S.DUST_FS),
    star: program(gl, S.STAR_VS, S.STAR_FS),
    line: program(gl, S.LINE_VS, S.LINE_FS),
    jewel: program(gl, S.JEWEL_VS, S.JEWEL_FS),
    label: program(gl, S.LABEL_VS, S.LABEL_FS),
    composite: program(gl, S.QUAD_VS, S.COMPOSITE_FS),
    debris: program(gl, S.DEBRIS_VS, S.DEBRIS_FS),
  };

  // ---------- geometry ----------
  const dust: number[][] = [];
  for (let i = 0; i < 5200; i++) {
    const m = rnd();
    const u = rnd();
    const y = rnd() < 0.6 ? 0.56 - u * 1.1 + (rnd() + rnd() + rnd() - 1.5) * 0.31 : rnd() * 2.4 - 1.2;
    dust.push([u * 2 - 1, y, m > 0.97 ? 3 : m > 0.85 ? 2.2 : 1.6, 0.16 + m * m * 0.6]);
  }
  const field: number[][] = [];
  for (let i = 0; i < 2400; i++) {
    const m = rnd();
    // Unit square; scaled to the view's shape in resize().
    field.push([rnd() - 0.5, rnd() - 0.5, rnd() * 7000, 0.25 + m * m * m * 1.6, rnd() < 0.18 ? 1 : 0]);
  }
  const debris: number[][] = [];
  for (let i = 0; i < 520; i++) {
    const birth = 11.4 + 3.7 * Math.sqrt(rnd());
    debris.push([birth, 0.9 + rnd() * 1.3, 380 + rnd() * 900, rnd() * 6.283, 1.6 + rnd() ** 3 * 5, 1.8 + rnd() * 2.2]);
  }
  const meshes = {
    dust: mesh(gl, dust, [['aDust', 4]], false),
    line: mesh(gl, figures.flatMap((f) => f.segments), [['aSeg', 4], ['aSpan', 2]]),
    jewel: mesh(gl, figures.flatMap((f) => f.stars), [['aStar', 4]]),
    quad: mesh(gl, [[]], []),
    debris: mesh(gl, debris, [['aOrbit', 4], ['aLook', 2]]),
  };
  let starMesh: Mesh | null = null;
  let starShape = '';
  const ranges: { line: [number, number]; jewel: [number, number] }[] = [];
  let [li, ji] = [0, 0];
  for (const f of figures) {
    ranges.push({ line: [li, f.segments.length * 6], jewel: [ji, f.stars.length * 6] });
    li += f.segments.length * 6;
    ji += f.stars.length * 6;
  }

  // ---------- textures ----------
  const texture = (wrap: number, min: number) => {
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return t;
  };
  const nebulaTex = texture(gl.MIRRORED_REPEAT, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, drawNebula(rnd));
  const noiseTex = texture(gl.REPEAT, gl.LINEAR_MIPMAP_LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, noisePixels(rnd));
  gl.generateMipmap(gl.TEXTURE_2D);
  const labelTex = texture(gl.CLAMP_TO_EDGE, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, drawLabels(figures));
  const sceneTex = texture(gl.CLAMP_TO_EDGE, gl.LINEAR);
  const fbo = gl.createFramebuffer()!;

  // ---------- sizing ----------
  let quality = 1;
  let portrait = true;
  let [viewW, viewH, unit, sceneW, sceneH] = [1080, 1920, 1, 1, 1];

  function resize() {
    const cw = canvas.clientWidth || window.innerWidth;
    const ch = canvas.clientHeight || window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    // About 1.5 Mpx at full quality: sharp on a phone without cooking its GPU.
    const k = Math.min(dpr, Math.sqrt(1.5e6 / (cw * ch))) * quality;
    const w = Math.max(2, Math.round(cw * k));
    const h = Math.max(2, Math.round(ch * k));
    if (canvas.width === w && canvas.height === h && starMesh) return;
    canvas.width = w;
    canvas.height = h;
    portrait = ch > cw;
    const fit = portrait ? Math.max(w / 1080, h / 1920) : Math.max(w / 1920, h / 1080);
    unit = 1 / fit;
    viewW = w * unit;
    viewH = h * unit;
    sceneW = Math.round(w * OVERSCAN);
    sceneH = Math.round(h * OVERSCAN);
    gl!.bindTexture(gl!.TEXTURE_2D, sceneTex);
    gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, sceneW, sceneH, 0, gl!.RGBA, gl!.UNSIGNED_BYTE, null);
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, fbo);
    gl!.framebufferTexture2D(gl!.FRAMEBUFFER, gl!.COLOR_ATTACHMENT0, gl!.TEXTURE_2D, sceneTex, 0);
    const shape = portrait ? 'p' : 'l';
    if (shape !== starShape) {
      if (starMesh) gl!.deleteBuffer(starMesh.buffer);
      const [sx, sy] = portrait ? [3800, 6400] : [6400, 3800];
      starMesh = mesh(gl!, field.map((s) => [s[0] * sx, s[1] * sy, s[2], s[3], s[4]]), [['aPos', 3], ['aLook', 2]]);
      starShape = shape;
    }
  }

  function draw(p: Program, m: Mesh, mode: number, first = 0, count = m.count) {
    gl!.bindBuffer(gl!.ARRAY_BUFFER, m.buffer);
    let offset = 0;
    for (const [name, size] of m.layout) {
      const a = p.attrib(name);
      if (a >= 0) {
        gl!.enableVertexAttribArray(a);
        gl!.vertexAttribPointer(a, size, gl!.FLOAT, false, m.stride, offset);
      }
      offset += size * 4;
    }
    gl!.drawArrays(mode, first, count);
  }

  function render(t: number, start: number) {
    resize();
    const zc = cameraZ(t);
    const v = speed(t);
    const roll = -0.05 + 0.012 * t;
    const rot: [number, number] = [Math.cos(roll), Math.sin(roll)];
    const half: [number, number] = [(viewW * OVERSCAN) / 2, (viewH * OVERSCAN) / 2];
    const push = 1 + 0.012 * t + 0.08 * clamp((t - 12.5) / 3.4, 0, 1) ** 2;
    const fitN = Math.max(1, half[0] / NEBULA[0], half[1] / NEBULA[1]) * (portrait ? 1.05 : 1) * push;
    const neb: [number, number] = [NEBULA[0] * fitN, NEBULA[1] * fitN];
    const swirl = clamp((t - 11.3) / 4.6, 0, 1) ** 2;
    const rs = horizon(t);

    // ---------- pass 1: stars and constellations (skipped once the horizon fills the view) ----------
    const inside = rs > Math.hypot(viewW, viewH) * 0.56;
    if (!inside) {
      gl!.bindFramebuffer(gl!.FRAMEBUFFER, fbo);
      gl!.viewport(0, 0, sceneW, sceneH);
      gl!.clearColor(0, 0, 0, 1);
      gl!.clear(gl!.COLOR_BUFFER_BIT);
      gl!.enable(gl!.BLEND);
      gl!.blendFunc(gl!.ONE, gl!.ONE);
      const placed = (p: Program) => {
        p.use();
        p.f('uHalf', ...half);
        p.f('uRot', ...rot);
      };

      placed(progs.dust);
      progs.dust.f('uNeb', ...neb);
      progs.dust.f('uPxScale', Math.max(1, 1 / unit));
      draw(progs.dust, meshes.dust, gl!.POINTS);

      placed(progs.star);
      progs.star.f('uZ', zc);
      progs.star.f('uTrail', v * 0.075 * clamp((v - 300) / 3000, 0, 1));
      progs.star.f('uUnit', unit);
      draw(progs.star, starMesh!, gl!.TRIANGLES);

      figures.forEach((f, i) => {
        const d = f.z - zc;
        if (d < 110 || d > 3900) return;
        const k = FOCAL / d;
        const alpha = (1 - smooth(3000, 3900, d)) * smooth(110, 380, d);
        if (alpha <= 0.002) return;
        // Runs past 1 so the last star's ignition flare has time to settle.
        const prog = 1.2 * smooth(0, 1, (3400 - d) / 1300);
        const x = f.x * (portrait ? (0.55 * viewW) / 1080 : 1) * k;
        const y = f.y * (portrait ? 1.8 : 1) * k;
        const size = f.s * k * (portrait ? Math.min(1, viewW / 960) : 1);
        const width = clamp(k * 2.4, 1.3, 3.4);

        placed(progs.line);
        progs.line.f('uCenter', x, y);
        progs.line.f('uSize', size);
        progs.line.f('uWidth', width);
        progs.line.f('uProg', prog);
        progs.line.f('uAlpha', alpha);
        progs.line.f('uUnit', unit);
        draw(progs.line, meshes.line, gl!.TRIANGLES, ...ranges[i].line);

        placed(progs.jewel);
        progs.jewel.f('uCenter', x, y);
        progs.jewel.f('uSize', size);
        progs.jewel.f('uScale', clamp(k * 1.5, 0.6, 2.4));
        progs.jewel.f('uProg', prog);
        progs.jewel.f('uTime', t);
        progs.jewel.f('uAlpha', alpha);
        draw(progs.jewel, meshes.jewel, gl!.TRIANGLES, ...ranges[i].jewel);

        const labelA = alpha * smooth(0.6, 0.95, prog);
        if (labelA > 0.01) {
          const fs = clamp(33 * k, 20, 44);
          placed(progs.label);
          progs.label.f('uCenter', x, y + size * 1.08 + fs * 1.1);
          progs.label.f('uBox', (512 * fs) / LABEL_FONT, (LABEL_ROW * fs) / LABEL_FONT);
          progs.label.f('uRow', (i * LABEL_ROW) / 1024, LABEL_ROW / 1024);
          progs.label.f('uAlpha', labelA);
          progs.label.i('uTex', 0);
          gl!.activeTexture(gl!.TEXTURE0);
          gl!.bindTexture(gl!.TEXTURE_2D, labelTex);
          draw(progs.label, meshes.quad, gl!.TRIANGLES);
        }
      });
    }

    // ---------- pass 2: swirl, lens, black hole, portal ----------
    const shakeAmp = 9 * smooth(13.4, 15.1, t) * (1 - smooth(15.3, 15.8, t));
    const shake: [number, number] = [
      shakeAmp * (Math.sin(t * 61) + 0.6 * Math.sin(t * 97 + 1)),
      shakeAmp * (Math.cos(t * 71) + 0.6 * Math.sin(t * 113 + 2)),
    ];
    const open = clamp((t - PORTAL_AT - 0.12) / (INTRO_END - 0.1 - PORTAL_AT - 0.12), 0, 1);
    const reach = Math.hypot(viewW, viewH) * 0.75;
    const portal = reach * (0.12 * open + 0.88 * open ** 2.6);
    const flash = smooth(PORTAL_AT - 0.15, PORTAL_AT + 0.15, t) * (1 - 0.75 * smooth(0.35, 1, open));

    gl!.bindFramebuffer(gl!.FRAMEBUFFER, null);
    gl!.viewport(0, 0, canvas.width, canvas.height);
    gl!.disable(gl!.BLEND);
    const c = progs.composite;
    c.use();
    [sceneTex, nebulaTex, noiseTex].forEach((tex, i) => {
      gl!.activeTexture(gl!.TEXTURE0 + i);
      gl!.bindTexture(gl!.TEXTURE_2D, tex);
    });
    c.i('uScene', 0);
    c.i('uNebula', 1);
    c.i('uNoise', 2);
    c.f('uRes', canvas.width, canvas.height);
    c.f('uView', viewW, viewH);
    c.f('uNeb', ...neb);
    c.f('uRot', ...rot);
    c.f('uShake', ...shake);
    c.f('uUnit', unit);
    c.f('uOver', OVERSCAN);
    c.f('uRs', rs);
    c.f('uBhA', smooth(9.6, 10.8, t));
    c.f('uSwirl', swirl);
    c.f('uTime', t + 2.5 * swirl * swirl);
    c.f('uFade', smooth(0, start > 0 ? 0.45 : 1.6, t - start));
    c.f('uTaps', swirl < 0.015 ? 1 : quality > 0.7 ? 12 : 7);
    c.f('uPortal', portal);
    c.f('uFlash', flash);
    c.f('uDisk', 1 - smooth(0.02, 0.45, open));
    draw(c, meshes.quad, gl!.TRIANGLES);

    // ---------- pass 3: matter falling in ----------
    if (t > 11.3 && !inside) {
      gl!.enable(gl!.BLEND);
      gl!.blendFunc(gl!.ONE, gl!.ONE);
      const p = progs.debris;
      p.use();
      p.f('uT', t);
      p.f('uRs', rs);
      p.f('uUnit', unit);
      p.f('uHalf', viewW / 2, viewH / 2);
      p.f('uShake', ...shake);
      draw(p, meshes.debris, gl!.TRIANGLES);
    }
  }

  // Drivers compile a shader on its first draw. Touch them all now, while the screen is still
  // dark: 2.5 s uses every sky shader, 13.5 s the black hole and debris. The read waits for the GPU.
  render(2.5, 0);
  render(13.5, 0);
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));

  return {
    render,
    degrade() {
      if (quality <= 0.5) return false;
      quality *= 0.8;
      return true;
    },
    destroy() {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
