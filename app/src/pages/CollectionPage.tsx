import { useEffect, useMemo, useState } from 'react';
import { Camera, Crosshair, Monitor, Smartphone } from 'lucide-react';
import type { AppCtx } from '../App';
import ConstFigure from '../components/ConstFigure';
import { evaluate } from '../lib/achievements';
import { deleteCapture, type Capture } from '../lib/db';
import { CONSTELLATIONS, NAMA_ID, ZODIAC, displayName, type Constellation } from '../lib/sky';

type Filter = 'all' | 'owned' | 'missing' | 'zodiac';

export default function CollectionPage({ ctx }: { ctx: AppCtx }) {
  const [filter, setFilter] = useState<Filter>('all');
  const [open, setOpen] = useState<Constellation | null>(null);
  const byConst = useMemo(() => {
    const m = new Map<string, Capture[]>();
    for (const c of ctx.captures) m.set(c.constId, [...(m.get(c.constId) ?? []), c]);
    return m;
  }, [ctx.captures]);
  const achievements = useMemo(() => evaluate(ctx.captures), [ctx.captures]);
  const owned = byConst.size;
  const list = CONSTELLATIONS.filter((c) =>
    filter === 'owned'
      ? byConst.has(c.id)
      : filter === 'missing'
        ? !byConst.has(c.id)
        : filter === 'zodiac'
          ? ZODIAC.includes(c.id)
          : true,
  ).sort((a, b) => Number(byConst.has(b.id)) - Number(byConst.has(a.id)) || a.name.localeCompare(b.name));

  return (
    <div className="scroll-page">
      <div className="brand">
        <img src="/logo.png" alt="ConstellaDex" />
        <div>
          <small>ConstellaDex</small>
          <h1>Koleksi Rasi</h1>
        </div>
      </div>
      <div className="progress-hero">
        <div className="ring" style={{ ['--p' as string]: `${(owned / 88) * 360}deg` }}>
          <b>{owned}</b>
          <span>/88</span>
        </div>
        <div>
          <p>
            <b>{ctx.captures.length}</b> foto · <b>{achievements.filter((a) => a.done).length}</b>/{achievements.length}{' '}
            pencapaian
          </p>
          <p className="muted">Potret setiap rasi IAU di langit malam untuk melengkapi ConstellaDex-mu.</p>
        </div>
      </div>

      <h2>Pencapaian</h2>
      <section className="ach-list">
        {achievements.map((a) => (
          <div key={a.id} className={`ach ${a.done ? 'done' : ''}`}>
            <a.icon className="ach-icon" />
            <div className="grow">
              <b>{a.title}</b>
              <span className="muted">{a.desc}</span>
              <div className="meter small">
                <i style={{ width: `${(a.cur / a.target) * 100}%` }} />
              </div>
            </div>
            <span className="muted">
              {a.cur}/{a.target}
            </span>
          </div>
        ))}
      </section>

      <h2>Rasi Bintang</h2>
      <div className="seg">
        {(
          [
            ['all', 'Semua'],
            ['owned', 'Terkoleksi'],
            ['missing', 'Belum'],
            ['zodiac', 'Zodiak'],
          ] as [Filter, string][]
        ).map(([id, l]) => (
          <button key={id} className={filter === id ? 'on' : ''} onClick={() => setFilter(id)}>
            {l}
          </button>
        ))}
      </div>
      <section className="const-grid">
        {list.map((c) => {
          const caps = byConst.get(c.id);
          return (
            <button key={c.id} className={`const-tile ${caps ? 'owned' : 'locked'}`} onClick={() => setOpen(c)}>
              <div className="fig">
                {caps ? (
                  <PhotoThumb blob={caps[0].photo} alt={c.name} />
                ) : (
                  <ConstFigure c={c} size={80} color="#5a6a96" />
                )}
              </div>
              <b>{c.name}</b>
              <span className="muted">{caps ? `${caps.length} foto` : displayName(c)}</span>
            </button>
          );
        })}
      </section>

      {open && <Detail c={open} caps={byConst.get(open.id) ?? []} ctx={ctx} onClose={() => setOpen(null)} />}
    </div>
  );
}

function PhotoThumb({ blob, alt }: { blob: Blob; alt: string }) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    const u = URL.createObjectURL(blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [blob]);
  return url ? <img src={url} alt={alt} /> : null;
}

function Detail({ c, caps, ctx, onClose }: { c: Constellation; caps: Capture[]; ctx: AppCtx; onClose: () => void }) {
  const zodiac = ZODIAC.includes(c.id);
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="result-head">
          <div className="fig small">
            <ConstFigure c={c} size={60} color="#ffd666" />
          </div>
          <div>
            <h2 style={{ margin: 0 }}>{c.name}</h2>
            <span className="muted">
              {displayName(c)}
              {NAMA_ID[c.id] ? ` · ${c.en}` : ''}
              {zodiac ? ' · Zodiak' : ''}
            </span>
          </div>
        </div>
        <p className="muted">
          Posisi: Asensio rekta {(c.ra / 15).toFixed(1)} jam, deklinasi {c.dec.toFixed(0)}°.{' '}
          {c.dec > 30
            ? 'Rasi langit utara.'
            : c.dec < -30
              ? 'Rasi langit selatan.'
              : 'Rasi dekat ekuator langit — terlihat dari seluruh Indonesia.'}
        </p>
        {caps.length === 0 && <p>Belum ada foto. Cari rasi ini di langit lalu potret untuk mengoleksinya!</p>}
        <div className="photo-grid">
          {caps.map((x) => (
            <figure key={x.id}>
              <PhotoThumb blob={x.photo} alt={c.name} />
              <figcaption>
                {new Date(x.takenAt).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}
                <br />
                {x.source === 'camera' ? (
                  x.mode === 'ar' ? (
                    <>
                      <Smartphone /> AR
                    </>
                  ) : (
                    <>
                      <Camera /> Kamera
                    </>
                  )
                ) : (
                  <>
                    <Monitor /> Simulasi
                  </>
                )}{' '}
                · tinggi{' '}
                {x.altitude.toFixed(0)}°
                <button
                  className="link"
                  onClick={async () => {
                    if (confirm('Hapus foto ini?')) {
                      await deleteCapture(x.id);
                      await ctx.refreshCaptures();
                    }
                  }}
                >
                  Hapus
                </button>
              </figcaption>
            </figure>
          ))}
        </div>
        <div className="row">
          <button onClick={onClose}>Tutup</button>
          <button
            className="primary"
            onClick={() => {
              ctx.setTarget({ kind: 'const', name: c.name, ra: c.ra, dec: c.dec, constId: c.id });
              ctx.go('sky');
            }}
          >
            <Crosshair /> Cari di langit
          </button>
        </div>
      </div>
    </div>
  );
}
