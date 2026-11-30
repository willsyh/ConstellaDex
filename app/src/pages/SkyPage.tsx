import { useEffect, useState } from 'react';
import type { AppCtx } from '../App';
import SearchSheet from '../components/SearchSheet';
import SkyCanvas, { type AimInfo, type SkyObject } from '../components/SkyCanvas';
import { fmtTime, lstDeg, riseSet, PLANETS, type Loc } from '../lib/astro';
import { useDeviceBasis } from '../lib/orientation';
import { CONST_BY_ID, NAMA_ID, altOf, azOf, eqToEnu } from '../lib/sky';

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
  const [lines, setLines] = useState(true);
  const [labels, setLabels] = useState(true);
  const [aim, setAim] = useState<AimInfo | null>(null);
  const [locOpen, setLocOpen] = useState(false);
  const [clock, setClock] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setClock(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const now = new Date(clock + ctx.timeOffset);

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
        showLines={lines}
        showLabels={labels}
        highlight={sel?.constId ?? aim?.c.id ?? null}
        target={ctx.target}
        onSelect={setSel}
        onAim={setAim}
      />

      <header className="topbar">
        <button className="chip" onClick={() => setLocOpen(true)}>
          📍 {ctx.loc.name}
        </button>
        <div className="clock">
          <b>{now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</b>
          <span>{now.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' })}</span>
        </div>
        <button className="icon-btn" onClick={() => setSearch(true)} aria-label="Cari">
          🔍
        </button>
      </header>

      <div className="side-tools">
        <button
          className={ar.status === 'on' ? 'on' : ''}
          onClick={() => (ar.status === 'off' ? ar.start() : ar.stop())}
          title="Mode AR: arahkan HP ke langit"
        >
          {ar.status === 'waiting' ? '…' : 'AR'}
        </button>
        <button className={lines ? 'on' : ''} onClick={() => setLines(!lines)} title="Garis rasi">
          ✦
        </button>
        <button className={labels ? 'on' : ''} onClick={() => setLabels(!labels)} title="Label">
          Aa
        </button>
        <button className={night ? 'on red' : ''} onClick={() => setNight(!night)} title="Mode malam (merah)">
          ◐
        </button>
      </div>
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
          🎯 {ctx.target.name}
          <button onClick={() => pointTo(ctx.target!)}>Tuju</button>
          <button onClick={() => ctx.setTarget(null)}>✕</button>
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
  const kind = {
    star: 'Bintang',
    planet: 'Planet',
    moon: 'Satelit alami',
    sun: 'Bintang induk',
    const: 'Rasi bintang',
  }[o.kind];
  return (
    <div className="info-card">
      <button className="close" onClick={onClose}>
        ✕
      </button>
      <small>
        {kind}
        {c ? ` · ${c.en}` : ''}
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
      <p className="hint">{alt > 0 ? '✅ Sedang di atas horizon' : '⛔ Sedang di bawah horizon'}</p>
      <div className="row">
        <button onClick={onPoint}>Tuju</button>
        <button onClick={() => ctx.setTarget(o)}>🎯 Jadikan target</button>
        {c && (
          <button
            className="primary"
            onClick={() => {
              ctx.setTarget(o);
              ctx.go('capture');
            }}
          >
            {owned ? '📸 Potret lagi' : '📸 Potret & koleksi'}
          </button>
        )}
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
          📡 Gunakan GPS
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
