import { useEffect, useState } from 'react';
import {
  BookOpen,
  Camera,
  CircleCheck,
  Compass,
  CircleMinus,
  Crosshair,
  Eye,
  Galaxy,
  Layers,
  Maximize2,
  LocateFixed,
  MapPin,
  Orbit,
  Search,
  Spline,
  Type,
  X,
  type LucideIcon,
} from 'lucide-react';
import type { AppCtx } from '../App';
import SearchSheet from '../components/SearchSheet';
import { Meteor } from '../components/icons';
import SkyCanvas, { type AimInfo, type SkyObject, type ViewInfo } from '../components/SkyCanvas';
import { fmtDate, fmtTime, lstDeg, riseSet, PLANETS, type Loc } from '../lib/astro';
import { useDeviceBasis } from '../lib/orientation';
import { galleryFor } from '../lib/gallery';
import { DSO_BY_ID, SHOWER_BY_ID, dsoCatalog, dsoKind, showerStatus } from '../lib/deepsky';
import { CONST_BY_ID, NAMA_ID, altOf, azOf, eqToEnu } from '../lib/sky';

export interface SkyLayers {
  lines: boolean;
  labels: boolean;
  solar: boolean;
  dso: boolean;
  meteors: boolean;
  hud: boolean;
}
const DEFAULT_LAYERS: SkyLayers = { lines: true, labels: true, solar: true, dso: false, meteors: true, hud: true };

const LAYER_INFO: { key: keyof SkyLayers; icon: LucideIcon | typeof Meteor; label: string; desc: string }[] = [
  { key: 'lines', icon: Spline, label: 'Garis rasi', desc: 'Pola penghubung bintang tiap rasi' },
  { key: 'labels', icon: Type, label: 'Nama', desc: 'Nama rasi, bintang terang & objek' },
  { key: 'solar', icon: Orbit, label: 'Tata Surya', desc: 'Matahari, Bulan, planet & garis ekliptika' },
  { key: 'dso', icon: Galaxy, label: 'Objek langit dalam', desc: 'Galaksi, nebula & gugus bintang (Messier)' },
  { key: 'meteors', icon: Meteor, label: 'Hujan meteor', desc: 'Titik radian hujan meteor yang sedang aktif' },
  { key: 'hud', icon: Compass, label: 'Kompas & koordinat', desc: 'Arah pandang: Az/Alt, RA/Dec & FOV di tengah layar' },
];

function useLayers() {
  const [layers, setLayers] = useState<SkyLayers>(() => {
    try {
      return { ...DEFAULT_LAYERS, ...JSON.parse(localStorage.getItem('layers') ?? '{}') };
    } catch {
      return DEFAULT_LAYERS;
    }
  });
  const toggle = (k: keyof SkyLayers) =>
    setLayers((l) => {
      const n = { ...l, [k]: !l[k] };
      localStorage.setItem('layers', JSON.stringify(n));
      return n;
    });
  return [layers, toggle] as const;
}

const pad = (n: number) => String(n).padStart(2, '0');
/** RA in hours: "05j 35m 17d" (jam, menit, detik). */
function fmtRA(raDeg: number) {
  const t = Math.round((raDeg / 15) * 3600) % (24 * 3600);
  return `${pad(Math.floor(t / 3600))}j ${pad(Math.floor(t / 60) % 60)}m ${pad(t % 60)}d`;
}
/** Declination / altitude: "+22° 01′". */
function fmtDeg(d: number) {
  const m = Math.round(Math.abs(d) * 60);
  return `${d < 0 ? '−' : '+'}${Math.floor(m / 60)}° ${pad(m % 60)}′`;
}
const azShort = (az: number) => ['U', 'TL', 'T', 'TG', 'S', 'BD', 'B', 'BL'][Math.round(az / 45) % 8];

/** Compass rose that turns with the view, plus the centre-of-screen coordinates. */
function SkyHud({ v }: { v: ViewInfo }) {
  const ticks = Array.from({ length: 24 }, (_, i) => i * 15);
  return (
    <div className="sky-hud" aria-label="Arah pandang">
      <svg className="compass" viewBox="-40 -40 80 80" aria-hidden="true">
        <circle r="37" className="compass-face" />
        <g transform={`rotate(${-v.az})`}>
          {ticks.map((a) => (
            <line
              key={a}
              x1="0"
              y1={a % 90 === 0 ? -37 : a % 45 === 0 ? -35 : -34}
              x2="0"
              y2="-31"
              transform={`rotate(${a})`}
              className={a % 45 === 0 ? 'major' : ''}
            />
          ))}
          {(
            [
              ['U', 0],
              ['T', 90],
              ['S', 180],
              ['B', 270],
            ] as const
          ).map(([l, a]) => (
            <text
              key={l}
              x={Math.sin((a * Math.PI) / 180) * 22}
              y={-Math.cos((a * Math.PI) / 180) * 22}
              transform={`rotate(${v.az} ${Math.sin((a * Math.PI) / 180) * 22} ${-Math.cos((a * Math.PI) / 180) * 22})`}
              className={l === 'U' ? 'north' : ''}
            >
              {l}
            </text>
          ))}
        </g>
        <path d="M0 -39 L-4 -31 L4 -31 Z" className="lubber" />
        <text y="4" className="heading">
          {Math.round(v.az) % 360}°
        </text>
      </svg>
      <dl className="coords">
        <div>
          <dt>Az</dt>
          <dd>
            {v.az.toFixed(1)}° {azShort(v.az)}
          </dd>
        </div>
        <div>
          <dt>Alt</dt>
          <dd>{fmtDeg(v.alt)}</dd>
        </div>
        <div>
          <dt>RA</dt>
          <dd>{fmtRA(v.ra)}</dd>
        </div>
        <div>
          <dt>Dec</dt>
          <dd>{fmtDeg(v.dec)}</dd>
        </div>
        <div>
          <dt>FOV</dt>
          <dd>{v.fov.toFixed(0)}°</dd>
        </div>
      </dl>
    </div>
  );
}

const azName = (az: number) =>
  ['Utara', 'Timur Laut', 'Timur', 'Tenggara', 'Selatan', 'Barat Daya', 'Barat', 'Barat Laut'][Math.round(az / 45) % 8];

export default function SkyPage({
  ctx,
  night,
  setNight,
}: {
  ctx: AppCtx;
  night: boolean;
  setNight: (b: boolean) => void;
}) {
  const ar = useDeviceBasis();
  const [sel, setSel] = useState<SkyObject | null>(null);
  const [search, setSearch] = useState(false);
  const [layers, toggleLayer] = useLayers();
  const [layersOpen, setLayersOpen] = useState(false);
  const [aim, setAim] = useState<AimInfo | null>(null);
  const [viewInfo, setViewInfo] = useState<ViewInfo | null>(null);
  const [locOpen, setLocOpen] = useState(false);
  const [clock, setClock] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setClock(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const now = new Date(clock + ctx.timeOffset);

  // Immersive mode hides every control. The first few times, say how to get them back.
  const [hint, setHint] = useState(false);
  const toggleImmersive = () => {
    const on = !ctx.immersive;
    ctx.setImmersive(on);
    const seen = Number(localStorage.getItem('immersiveHint') ?? 0);
    if (on && seen < 3) {
      localStorage.setItem('immersiveHint', String(seen + 1));
      setHint(true);
      window.setTimeout(() => setHint(false), 2600);
    } else setHint(false);
  };

  const pointTo = (o: SkyObject) => {
    const v = eqToEnu(o.ra, o.dec, lstDeg(now, ctx.loc.lon), ctx.loc.lat);
    ctx.view.current.az = azOf(v);
    ctx.view.current.alt = Math.max(-20, altOf(v));
  };

  return (
    <div className="sky-page">
      <SkyCanvas
        loc={ctx.loc}
        view={ctx.view}
        timeOffset={ctx.timeOffset}
        arBasis={ar.basis}
        showLines={layers.lines}
        showLabels={layers.labels}
        showSolar={layers.solar}
        showDso={layers.dso}
        showMeteors={layers.meteors}
        highlight={sel?.constId ?? aim?.c.id ?? null}
        target={ctx.target}
        onSelect={(o) => {
          // Tap on an object: show it. Tap on empty sky: close the card, or else toggle the controls.
          if (o) setSel(o);
          else if (sel) setSel(null);
          else toggleImmersive();
        }}
        onAim={setAim}
        onView={layers.hud ? setViewInfo : undefined}
        centerMark={layers.hud}
      />

      <header className="topbar">
        <button className="chip" onClick={() => setLocOpen(true)}>
          <MapPin /> {ctx.loc.name}
        </button>
        <div className="clock">
          <b>{now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</b>
          <span>{now.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' })}</span>
        </div>
        <button className="icon-btn" onClick={() => setSearch(true)} aria-label="Cari">
          <Search />
        </button>
      </header>

      {layers.hud && viewInfo && <SkyHud v={viewInfo} />}

      <div className="side-tools">
        <button
          className={ar.status === 'on' ? 'on' : ''}
          onClick={() => (ar.status === 'off' ? ar.start() : ar.stop())}
          title="Mode AR: arahkan HP ke langit"
        >
          {ar.status === 'waiting' ? '…' : 'AR'}
        </button>
        <button
          className={layersOpen ? 'on' : ''}
          onClick={() => setLayersOpen(true)}
          title="Lapisan langit"
          aria-label="Lapisan langit"
        >
          <Layers />
        </button>
        <button className={night ? 'on red' : ''} onClick={() => setNight(!night)} title="Mode malam (merah)">
          <Eye />
        </button>
        <button onClick={toggleImmersive} title="Layar penuh" aria-label="Layar penuh">
          <Maximize2 />
        </button>
      </div>
      {hint && (
        <div className="immersive-hint" role="status">
          Ketuk langit untuk menampilkan kontrol
        </div>
      )}
      {(ar.status === 'unsupported' || ar.status === 'denied') && (
        <div className="toast" onClick={ar.stop}>
          Sensor arah tidak tersedia di perangkat ini — geser layar untuk menjelajah.
        </div>
      )}

      <div className="time-bar">
        <button onClick={() => ctx.setTimeOffset(ctx.timeOffset - 3600e3)}>−1j</button>
        <input
          type="range"
          min={-12}
          max={12}
          step={0.25}
          value={Math.max(-12, Math.min(12, ctx.timeOffset / 3600e3))}
          onChange={(e) => ctx.setTimeOffset(+e.target.value * 3600e3)}
        />
        <button onClick={() => ctx.setTimeOffset(ctx.timeOffset + 3600e3)}>+1j</button>
        <button className={ctx.timeOffset === 0 ? 'live on' : 'live'} onClick={() => ctx.setTimeOffset(0)}>
          Kini
        </button>
      </div>

      {sel && (
        <InfoCard o={sel} now={now} loc={ctx.loc} ctx={ctx} onClose={() => setSel(null)} onPoint={() => pointTo(sel)} />
      )}
      {!sel && ctx.target && (
        <div className="target-pill">
          <Crosshair /> {ctx.target.name}
          <button onClick={() => pointTo(ctx.target!)}>Tuju</button>
          <button onClick={() => ctx.setTarget(null)} aria-label="Hapus target">
            <X />
          </button>
        </div>
      )}

      {search && (
        <SearchSheet
          onClose={() => setSearch(false)}
          onPick={(o) => {
            ctx.setTarget(o);
            setSearch(false);
            if (!('planet' in o)) {
              pointTo(o);
              setSel(o);
            }
          }}
        />
      )}
      {layersOpen && <LayersSheet layers={layers} onToggle={toggleLayer} onClose={() => setLayersOpen(false)} />}
      {locOpen && (
        <LocationSheet
          loc={ctx.loc}
          onSave={(l) => {
            ctx.setLoc(l);
            setLocOpen(false);
          }}
          onClose={() => setLocOpen(false)}
        />
      )}
    </div>
  );
}

function InfoCard({
  o,
  now,
  loc,
  ctx,
  onClose,
  onPoint,
}: {
  o: SkyObject;
  now: Date;
  loc: Loc;
  ctx: AppCtx;
  onClose: () => void;
  onPoint: () => void;
}) {
  const v = eqToEnu(o.ra, o.dec, lstDeg(now, loc.lon), loc.lat);
  const alt = altOf(v),
    az = azOf(v);
  const planet = PLANETS.find((p) => p.nama === o.name);
  const body = planet?.body ?? (o.kind === 'moon' ? 'Moon' : o.kind === 'sun' ? 'Sun' : null);
  const rs = body ? riseSet(body as never, now, loc) : null;
  const c = o.constId ? CONST_BY_ID[o.constId] : null;
  const owned = c && ctx.captures.some((x) => x.constId === c.id);
  const dso = o.kind === 'dso' && o.refId ? DSO_BY_ID[o.refId] : null;
  const shower = o.kind === 'shower' && o.refId ? SHOWER_BY_ID[o.refId] : null;
  const sw = shower ? showerStatus(shower, now) : null;
  const learn = galleryFor(o);
  const kind = dso
    ? dsoKind(dso)
    : {
        star: 'Bintang',
        planet: 'Planet',
        moon: 'Satelit alami',
        sun: 'Bintang induk',
        const: 'Rasi bintang',
        dso: 'Objek langit dalam',
        shower: 'Hujan meteor',
      }[o.kind];
  const sub = c ? c.en : dso ? dsoCatalog(dso) : shower ? `radian · ${shower.id}` : '';
  return (
    <div className="info-card">
      <button className="close" onClick={onClose} aria-label="Tutup">
        <X />
      </button>
      <small>
        {kind}
        {sub ? ` · ${sub}` : ''}
      </small>
      <h2>
        {o.name}
        {c && NAMA_ID[c.id] ? <em> — {NAMA_ID[c.id]}</em> : null}
      </h2>
      <div className="stats">
        <span>
          Tinggi <b>{alt.toFixed(0)}°</b>
        </span>
        <span>
          Arah{' '}
          <b>
            {azName(az)} ({az.toFixed(0)}°)
          </b>
        </span>
        {o.mag != null && o.kind !== 'sun' && o.kind !== 'moon' && (
          <span>
            Mag <b>{o.mag.toFixed(1)}</b>
          </span>
        )}
        {dso && (
          <span>
            Ukuran <b>{dso.size >= 60 ? `${(dso.size / 60).toFixed(1)}°` : `${dso.size.toFixed(0)}′`}</b>
          </span>
        )}
        {shower && sw && (
          <>
            <span>
              Puncak <b>{fmtDate(sw.peak)}</b>
            </span>
            <span>
              Aktif{' '}
              <b>
                {fmtDate(sw.start)} – {fmtDate(sw.end)}
              </b>
            </span>
            <span>
              ZHR <b>{shower.zhr}</b>
            </span>
            <span>
              Kecepatan <b>{shower.speed} km/s</b>
            </span>
          </>
        )}
        {rs && (
          <span>
            Terbit <b>{fmtTime(rs.rise)}</b>
          </span>
        )}
        {rs && (
          <span>
            Terbenam <b>{fmtTime(rs.set)}</b>
          </span>
        )}
      </div>
      <p className="hint">
        {alt > 0 ? (
          <>
            <CircleCheck /> {shower ? 'Radian' : 'Sedang'} di atas horizon
          </>
        ) : (
          <>
            <CircleMinus /> {shower ? 'Radian' : 'Sedang'} di bawah horizon
          </>
        )}
      </p>
      {shower && sw && (
        <p className="hint">
          {sw.active
            ? `Sedang aktif — perkiraan ~${sw.rate} meteor/jam di langit gelap. `
            : `Belum aktif — mulai ${fmtDate(sw.start)}. `}
          Induk: {shower.parent}. Paling ramai setelah tengah malam, saat radian tinggi.
        </p>
      )}
      <div className="row">
        <button onClick={onPoint}>Tuju</button>
        <button onClick={() => ctx.setTarget(o)}>
          <Crosshair /> Jadikan target
        </button>
        {learn && (
          <button onClick={() => ctx.openGallery(learn.id)}>
            <BookOpen /> Pelajari
          </button>
        )}
        {c && (
          <button
            className="primary"
            onClick={() => {
              ctx.setTarget(o);
              ctx.go('capture');
            }}
          >
            <Camera /> {owned ? 'Potret lagi' : 'Potret & koleksi'}
          </button>
        )}
      </div>
    </div>
  );
}

function LayersSheet({
  layers,
  onToggle,
  onClose,
}: {
  layers: SkyLayers;
  onToggle: (k: keyof SkyLayers) => void;
  onClose: () => void;
}) {
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <h3>Lapisan langit</h3>
        <ul className="layer-list">
          {LAYER_INFO.map(({ key, icon: Icon, label, desc }) => (
            <li key={key}>
              <button
                role="switch"
                aria-checked={layers[key]}
                className={layers[key] ? 'on' : ''}
                onClick={() => onToggle(key)}
              >
                <Icon className="layer-icon" />
                <span className="grow">
                  <b>{label}</b>
                  <span className="muted">{desc}</span>
                </span>
                <span className="switch" />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function LocationSheet({ loc, onSave, onClose }: { loc: Loc; onSave: (l: Loc) => void; onClose: () => void }) {
  const [lat, setLat] = useState(String(loc.lat));
  const [lon, setLon] = useState(String(loc.lon));
  const [name, setName] = useState(loc.name);
  const [msg, setMsg] = useState('');
  const presets: Loc[] = [
    { name: 'Jakarta', lat: -6.2, lon: 106.82 },
    { name: 'Bandung (Bosscha)', lat: -6.825, lon: 107.616 },
    { name: 'Yogyakarta', lat: -7.8, lon: 110.36 },
    { name: 'Surabaya', lat: -7.25, lon: 112.75 },
    { name: 'Medan', lat: 3.59, lon: 98.67 },
    { name: 'Makassar', lat: -5.14, lon: 119.42 },
    { name: 'Kupang (Timau)', lat: -9.6, lon: 123.95 },
    { name: 'Jayapura', lat: -2.53, lon: 140.72 },
  ];
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <h3>Lokasi pengamatan</h3>
        <button
          className="primary wide"
          onClick={() => {
            setMsg('Mencari lokasi…');
            navigator.geolocation?.getCurrentPosition(
              (p) =>
                onSave({
                  lat: +p.coords.latitude.toFixed(3),
                  lon: +p.coords.longitude.toFixed(3),
                  name: 'Lokasi saya',
                }),
              (e) => setMsg('Gagal: ' + e.message),
            );
          }}
        >
          <LocateFixed /> Gunakan GPS
        </button>
        {msg && <p className="hint">{msg}</p>}
        <div className="preset-grid">
          {presets.map((p) => (
            <button key={p.name} onClick={() => onSave(p)}>
              {p.name}
            </button>
          ))}
        </div>
        <div className="form-row">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nama" />
          <input value={lat} onChange={(e) => setLat(e.target.value)} placeholder="Lintang" inputMode="decimal" />
          <input value={lon} onChange={(e) => setLon(e.target.value)} placeholder="Bujur" inputMode="decimal" />
        </div>
        <button
          className="wide"
          onClick={() => !isNaN(+lat) && !isNaN(+lon) && onSave({ name: name || 'Kustom', lat: +lat, lon: +lon })}
        >
          Simpan
        </button>
      </div>
    </div>
  );
}
