import { useEffect, useMemo, useState } from 'react';
import { BookOpenCheck, ChevronLeft, ChevronRight, Crosshair, Eye, Lightbulb, Telescope, X } from 'lucide-react';
import type { AppCtx } from '../App';
import { lstDeg, solarSystem } from '../lib/astro';
import {
  CATEGORY_NAME,
  GALLERY,
  GALLERY_BY_ID,
  GEAR_NAME,
  galleryCredit,
  galleryImage,
  galleryTarget,
  markGalleryRead,
  readGallery,
  type GalleryCategory,
  type GalleryItem,
} from '../lib/gallery';
import { altOf, azOf, eqToEnu } from '../lib/sky';

type Filter = 'all' | GalleryCategory;

export default function GalleryPage({ ctx }: { ctx: AppCtx }) {
  const [filter, setFilter] = useState<Filter>('all');
  const [read, setRead] = useState(readGallery);
  const open = ctx.galleryId ? GALLERY_BY_ID[ctx.galleryId] : null;
  const list = filter === 'all' ? GALLERY : GALLERY.filter((g) => g.category === filter);

  useEffect(() => {
    if (open) setRead(markGalleryRead(open.id));
  }, [open]);

  return (
    <div className="scroll-page">
      <h1>Galeri Langit</h1>
      <p className="muted">
        Foto-foto terbaik dari teleskop luar angkasa dan observatorium dunia. Ketuk untuk mempelajarinya, lalu cari
        objeknya di langitmu.
      </p>
      <div className="learn-progress">
        <BookOpenCheck />
        <span>
          <b>{read.size}</b>/{GALLERY.length} dipelajari
        </span>
        <div className="meter small">
          <i style={{ width: `${(read.size / GALLERY.length) * 100}%` }} />
        </div>
      </div>

      <div className="seg">
        {(['all', 'solar', 'nebula', 'galaxy', 'cluster', 'star'] as Filter[]).map((f) => (
          <button key={f} className={filter === f ? 'on' : ''} onClick={() => setFilter(f)}>
            {f === 'all' ? 'Semua' : CATEGORY_NAME[f]}
          </button>
        ))}
      </div>

      <section className="gallery-grid">
        {list.map((g) => (
          <button key={g.id} className="gallery-card" onClick={() => ctx.openGallery(g.id)}>
            <img src={galleryImage(g.id, true)} alt={g.name} loading="lazy" />
            <span className="cap">
              <b>{g.name}</b>
              <small>{g.type}</small>
            </span>
            {read.has(g.id) && <BookOpenCheck className="read-badge" aria-label="Sudah dipelajari" />}
          </button>
        ))}
      </section>

      {open && (
        <GalleryDetail
          g={open}
          ctx={ctx}
          list={list.some((x) => x.id === open.id) ? list : GALLERY}
          onClose={() => ctx.openGallery(null)}
        />
      )}
    </div>
  );
}

function GalleryDetail({ g, ctx, list, onClose }: { g: GalleryItem; ctx: AppCtx; list: GalleryItem[]; onClose: () => void }) {
  const credit = galleryCredit(g.id);
  const i = list.findIndex((x) => x.id === g.id);
  const prev = list[(i - 1 + list.length) % list.length];
  const next = list[(i + 1) % list.length];
  const target = useMemo(() => galleryTarget(g), [g]);

  // Is it up right now? (Planets move, so resolve them for the current time.)
  const dir = useMemo(() => {
    const now = new Date(Date.now() + ctx.timeOffset);
    let pos: { ra: number; dec: number } | undefined;
    if (target && 'planet' in target) pos = solarSystem(now, ctx.loc).find((b) => b.id === target.planet);
    else if (target) pos = target;
    if (!pos) return null;
    const v = eqToEnu(pos.ra, pos.dec, lstDeg(now, ctx.loc.lon), ctx.loc.lat);
    return { alt: altOf(v), az: azOf(v) };
  }, [target, ctx.timeOffset, ctx.loc]);
  const alt = dir?.alt ?? null;

  return (
    <div className="gallery-detail" role="dialog" aria-label={g.name}>
      <div className="gd-hero">
        <img src={galleryImage(g.id)} alt={g.name} />
        <button className="gd-close" onClick={onClose} aria-label="Tutup">
          <X />
        </button>
        <button className="gd-nav left" onClick={() => ctx.openGallery(prev.id)} aria-label={`Sebelumnya: ${prev.name}`}>
          <ChevronLeft />
        </button>
        <button className="gd-nav right" onClick={() => ctx.openGallery(next.id)} aria-label={`Berikutnya: ${next.name}`}>
          <ChevronRight />
        </button>
      </div>
      {credit && (
        <p className="gd-credit">
          Foto: {credit.author} ·{' '}
          <a href={credit.source} target="_blank" rel="noreferrer">
            {credit.license}
          </a>
        </p>
      )}

      <div className="gd-body">
        <small className="gd-kind">
          {CATEGORY_NAME[g.category]} · {g.type}
        </small>
        <h2>{g.name}</h2>
        <div className="gd-tags">
          <span className="tag">
            <Telescope /> {GEAR_NAME[g.gear]}
          </span>
          {alt != null && (
            <span className={`tag ${alt > 0 ? 'ok' : ''}`}>
              <Eye /> {alt > 0 ? `Di atas horizon · ${alt.toFixed(0)}°` : 'Sedang di bawah horizon'}
            </span>
          )}
        </div>

        <dl className="gd-facts">
          {g.facts.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>

        {g.about.map((p) => (
          <p key={p.slice(0, 20)}>{p}</p>
        ))}

        <div className="gd-box trivia">
          <b>
            <Lightbulb /> Tahukah kamu?
          </b>
          <p>{g.trivia}</p>
        </div>
        <div className="gd-box">
          <b>
            <Telescope /> Cara mengamati
          </b>
          <p>{g.observe}</p>
        </div>

        {target && (
          <button
            className="primary wide"
            onClick={() => {
              ctx.setTarget(target);
              // Turn the view toward it too, like the sky card's "Tuju".
              if (dir) {
                ctx.view.current.az = dir.az;
                ctx.view.current.alt = Math.max(-20, dir.alt);
              }
              ctx.openGallery(null);
              ctx.go('sky');
            }}
          >
            <Crosshair /> Cari di langit
          </button>
        )}
      </div>
    </div>
  );
}
