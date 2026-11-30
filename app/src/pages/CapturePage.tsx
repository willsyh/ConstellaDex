import { useEffect, useRef, useState } from 'react';
import { Camera, Monitor, Smartphone, Sparkles, Sun } from 'lucide-react';
import type { AppCtx } from '../App';
import ConstFigure from '../components/ConstFigure';
import SkyCanvas, { type AimInfo } from '../components/SkyCanvas';
import { evaluate } from '../lib/achievements';
import { sunAltitude } from '../lib/astro';
import { saveCapture, type Capture } from '../lib/db';
import { useDeviceBasis } from '../lib/orientation';
import { displayName, type Constellation } from '../lib/sky';

interface Result {
  c: Constellation;
  isNew: boolean;
  unlocked: ReturnType<typeof evaluate>;
  url: string;
}

export default function CapturePage({ ctx }: { ctx: AppCtx }) {
  const ar = useDeviceBasis();
  const video = useRef<HTMLVideoElement>(null);
  const overlay = useRef<HTMLCanvasElement | null>(null);
  const [cam, setCam] = useState<'off' | 'starting' | 'on' | 'error'>('off');
  const [camErr, setCamErr] = useState('');
  const [aim, setAim] = useState<AimInfo | null>(null);
  const [withLines, setWithLines] = useState(true);
  const [fov, setFov] = useState(55);
  const [flash, setFlash] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);

  // Camera view uses its own field of view (matched to a phone's main camera).
  const prevFov = useRef(ctx.view.current.fov);
  useEffect(() => {
    const keep = prevFov.current;
    return () => {
      ctx.view.current.fov = keep;
    };
  }, [ctx.view]);
  useEffect(() => {
    ctx.view.current.fov = fov;
  }, [fov, ctx.view]);

  useEffect(
    () => () => {
      (video.current?.srcObject as MediaStream | null)?.getTracks().forEach((t) => t.stop());
    },
    [],
  );

  const start = async () => {
    void ar.start(); // must be inside the tap gesture for iOS
    setCam('starting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      });
      video.current!.srcObject = stream;
      await video.current!.play();
      setCam('on');
    } catch (e) {
      setCam('error');
      setCamErr(e instanceof Error ? e.message : String(e));
    }
  };

  const live = cam === 'on';
  const mode: Capture['mode'] = ar.status === 'on' ? 'ar' : 'manual';
  const timeOffset = live ? 0 : ctx.timeOffset;
  const canShoot = !!aim && aim.alt > 0 && !busy;
  const daylight = sunAltitude(new Date(Date.now() + timeOffset), ctx.loc) > -6;

  const shoot = async () => {
    if (!aim || !canShoot) return;
    setBusy(true);
    setFlash(true);
    setTimeout(() => setFlash(false), 180);
    try {
      const blob = await compose(video.current, live, overlay.current, withLines || !live, aim.c, ctx.loc.name);
      const before = evaluate(ctx.captures);
      const isNew = !ctx.captures.some((c) => c.constId === aim.c.id);
      await saveCapture({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        constId: aim.c.id,
        takenAt: Date.now() + timeOffset,
        lat: ctx.loc.lat,
        lon: ctx.loc.lon,
        altitude: aim.alt,
        mode,
        source: live ? 'camera' : 'simulasi',
        photo: blob,
      });
      const after = evaluate(await ctx.refreshCaptures());
      const unlocked = after.filter((a, i) => a.done && !before[i].done);
      setResult({ c: aim.c, isNew, unlocked, url: URL.createObjectURL(blob) });
    } catch (e) {
      console.error('Gagal menyimpan foto', e);
      alert('Gagal menyimpan foto: ' + (e instanceof Error ? e.message : e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="capture-page">
      <video ref={video} className="camera" playsInline muted style={{ opacity: live ? 1 : 0 }} />
      <SkyCanvas
        loc={ctx.loc}
        view={ctx.view}
        timeOffset={timeOffset}
        arBasis={ar.basis}
        transparent={live}
        reticle
        showLabels
        highlight={aim?.c.id ?? null}
        target={ctx.target}
        onAim={setAim}
        canvasRef={overlay}
      />
      {flash && <div className="flash" />}

      <header className="topbar">
        <span className="chip">
          {live ? (
            mode === 'ar' ? (
              <>
                <Smartphone /> Kamera + AR
              </>
            ) : (
              <>
                <Camera /> Kamera (geser manual)
              </>
            )
          ) : (
            <>
              <Monitor /> Mode simulasi
            </>
          )}
        </span>
        {cam !== 'on' && (
          <button className="chip primary" onClick={start}>
            {cam === 'starting' ? (
              'Membuka…'
            ) : (
              <>
                <Camera /> Buka kamera
              </>
            )}
          </button>
        )}
      </header>
      {cam === 'error' && (
        <div className="toast">Kamera tidak bisa dibuka ({camErr}). Kamu tetap bisa berlatih di mode simulasi.</div>
      )}
      {live && daylight && <div className="toast">
          <Sun /> Langit masih terang — bintang belum terlihat jelas.</div>}

      <div className="aim-label">
        {aim ? (
          <>
            <b>{aim.c.name}</b> <span>{displayName(aim.c)}</span>
            <small>{aim.alt > 0 ? `tinggi ${aim.alt.toFixed(0)}°` : 'di bawah horizon — tidak bisa dipotret'}</small>
          </>
        ) : (
          <span>Arahkan lingkaran ke sebuah rasi bintang</span>
        )}
      </div>

      <div className="shutter-bar">
        <label className="mini">
          FOV {fov}°
          <input type="range" min={30} max={90} value={fov} onChange={(e) => setFov(+e.target.value)} />
        </label>
        <button
          className={`shutter ${canShoot ? 'ready' : ''}`}
          disabled={!canShoot}
          onClick={shoot}
          aria-label="Potret"
        />
        <label className="mini">
          <input type="checkbox" checked={withLines} onChange={(e) => setWithLines(e.target.checked)} /> Garis rasi
        </label>
      </div>

      {result && (
        <div className="sheet-backdrop" onClick={() => setResult(null)}>
          <div className="sheet result" onClick={(e) => e.stopPropagation()}>
            <img src={result.url} alt={result.c.name} />
            <h2>{result.isNew ? (
                <>
                  <Sparkles /> Rasi baru terkoleksi!
                </>
              ) : (
                <>
                  <Camera /> Foto ditambahkan
                </>
              )}</h2>
            <div className="result-head">
              <div className="fig small">
                <ConstFigure c={result.c} size={60} color="#ffd666" />
              </div>
              <div>
                <b>{result.c.name}</b>
                <br />
                <span className="muted">
                  {displayName(result.c)} · {new Set(ctx.captures.map((c) => c.constId)).size}/88
                </span>
              </div>
            </div>
            {result.unlocked.map((a) => (
              <div key={a.id} className="unlock">
                <a.icon className="accent" /> <b>Pencapaian terbuka:</b> {a.title}
              </div>
            ))}
            <div className="row">
              <button onClick={() => setResult(null)}>Lanjut memotret</button>
              <button className="primary" onClick={() => ctx.go('collection')}>
                Lihat koleksi
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** Builds the saved photo: camera frame (or simulated sky) + optional overlay + caption strip. */
async function compose(
  video: HTMLVideoElement | null,
  live: boolean,
  overlay: HTMLCanvasElement | null,
  withOverlay: boolean,
  c: Constellation,
  place: string,
): Promise<Blob> {
  const W = overlay?.clientWidth ?? 720,
    H = overlay?.clientHeight ?? 1280;
  const scale = Math.min(2, 1440 / Math.max(W, H));
  const cv = document.createElement('canvas');
  cv.width = Math.round(W * scale);
  cv.height = Math.round(H * scale);
  const g = cv.getContext('2d')!;
  g.fillStyle = '#03050c';
  g.fillRect(0, 0, cv.width, cv.height);
  if (live && video && video.videoWidth) {
    // replicate object-fit: cover
    const s = Math.max(cv.width / video.videoWidth, cv.height / video.videoHeight);
    const dw = video.videoWidth * s,
      dh = video.videoHeight * s;
    g.drawImage(video, (cv.width - dw) / 2, (cv.height - dh) / 2, dw, dh);
  }
  if (overlay && withOverlay) g.drawImage(overlay, 0, 0, cv.width, cv.height);
  const strip = 64 * scale;
  g.fillStyle = 'rgba(3,5,12,0.72)';
  g.fillRect(0, cv.height - strip, cv.width, strip);
  g.fillStyle = '#ffd666';
  g.font = `700 ${22 * scale}px system-ui`;
  g.fillText(`✦ ${c.name}`, 16 * scale, cv.height - strip + 28 * scale);
  g.fillStyle = '#c8d3f5';
  g.font = `${13 * scale}px system-ui`;
  g.fillText(
    `ConstellaDex · ${place} · ${new Date().toLocaleString('id-ID')}`,
    16 * scale,
    cv.height - strip + 50 * scale,
  );
  return new Promise((res) => cv.toBlob((b) => res(b!), 'image/jpeg', 0.88));
}
