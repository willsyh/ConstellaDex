import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, CalendarDays, MapPin, Sparkles, Sunset } from 'lucide-react';
import * as A from 'astronomy-engine';
import type { AppCtx } from '../App';
import ConstFigure from '../components/ConstFigure';
import { PLANETS, fmtDate, fmtTime, lstDeg, moonInfo, nightWindow, riseSet, solarSystem } from '../lib/astro';
import { DSOS, dsoKind, showersAround } from '../lib/deepsky';
import { CONSTELLATIONS, altOf, displayName, eqToEnu } from '../lib/sky';
import { Meteor } from '../components/icons';
import CalendarView, { EventCard } from '../components/CalendarView';
import { upcomingEvents } from '../lib/events';

export default function TonightPage({ ctx }: { ctx: AppCtx }) {
  const [view, setView] = useState<'tonight' | 'calendar'>('tonight');
  const switcher = (
    <div className="seg page-switch" role="tablist">
      <button role="tab" aria-selected={view === 'tonight'} className={view === 'tonight' ? 'on' : ''} onClick={() => setView('tonight')}>
        Malam Ini
      </button>
      <button role="tab" aria-selected={view === 'calendar'} className={view === 'calendar' ? 'on' : ''} onClick={() => setView('calendar')}>
        <CalendarDays /> Kalender
      </button>
    </div>
  );
  if (view === 'calendar')
    return (
      <div className="scroll-page">
        {switcher}
        <h1>Kalender Langit</h1>
        <p className="muted">
          <MapPin /> {ctx.loc.name} · fase Bulan, gerhana, hujan meteor, planet & konjungsi
        </p>
        <CalendarView ctx={ctx} />
      </div>
    );
  return <TonightView ctx={ctx} switcher={switcher} onCalendar={() => setView('calendar')} />;
}

function TonightView({ ctx, switcher, onCalendar }: { ctx: AppCtx; switcher: React.ReactNode; onCalendar: () => void }) {
  const { loc } = ctx;
  const data = useMemo(() => {
    const now = new Date(Date.now() + ctx.timeOffset);
    const night = nightWindow(now, loc);
    const sun = riseSet(A.Body.Sun, now, loc);
    const moon = moonInfo(now);
    const moonRs = riseSet(A.Body.Moon, now, loc);
    // "Mid-night" sample: middle of the dark window, or 21:00 local if none.
    const mid =
      night.dusk && night.dawn
        ? new Date((night.dusk.getTime() + night.dawn.getTime()) / 2)
        : new Date(new Date(now).setHours(21, 0, 0, 0));
    const samples = [night.dusk ?? mid, mid, night.dawn ?? mid];
    const obs = new A.Observer(loc.lat, loc.lon, 0);
    const solar = solarSystem(now, loc);
    const planets = PLANETS.map((p) => {
      const rs = riseSet(p.body, now, loc);
      const maxAlt = Math.max(
        ...samples.map((t) => {
          const eq = A.Equator(p.body, t, obs, true, true);
          return A.Horizon(t, obs, eq.ra, eq.dec).altitude;
        }),
      );
      const pos = solar.find((b) => b.id === p.body)!;
      return { ...p, rs, maxAlt, mag: pos.mag };
    });
    const best = CONSTELLATIONS.map((c) => ({
      c,
      alt: Math.max(...samples.map((t) => altOf(eqToEnu(c.ra, c.dec, lstDeg(t, loc.lon), loc.lat)))),
      nowAlt: altOf(eqToEnu(c.ra, c.dec, lstDeg(now, loc.lon), loc.lat)),
    }))
      .filter((x) => x.alt > 30)
      .sort((a, b) => a.c.rank - b.c.rank || b.alt - a.alt);
    const maxAltOf = (ra: number, dec: number) =>
      Math.max(...samples.map((t) => altOf(eqToEnu(ra, dec, lstDeg(t, loc.lon), loc.lat))));
    // Showpieces for binoculars / small telescopes: bright and well up during the night.
    const dsos = DSOS.filter((d) => d.mag <= 6.5)
      .map((d) => ({ d, alt: maxAltOf(d.ra, d.dec) }))
      .filter((x) => x.alt > 30)
      .sort((a, b) => a.d.mag - b.d.mag);
    const showers = showersAround(now);
    const upcoming = upcomingEvents(now, loc, 3);
    return { now, night, sun, moon, moonRs, planets, best, dsos, showers, upcoming };
  }, [ctx.timeOffset, loc]);

  const owned = new Set(ctx.captures.map((c) => c.constId));
  const { moon } = data;
  const darkness = 1 - moon.frac;
  const score = Math.round(darkness * 100);

  return (
    <div className="scroll-page">
      {switcher}
      <h1>Malam Ini</h1>
      <p className="muted">
        <MapPin /> {loc.name} · {data.now.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' })}
      </p>

      <section className="cards-2">
        <div className="card">
          <small>Matahari</small>
          <div className="big">
            <Sunset /> {fmtTime(data.sun.set)}
          </div>
          <p className="muted">Terbenam · terbit {fmtTime(data.sun.rise)}</p>
          <p className="muted">
            Gelap total {fmtTime(data.night.dusk)} – {fmtTime(data.night.dawn)}
          </p>
        </div>
        <div className="card moon-card">
          <MoonIcon angle={moon.phaseAngle} />
          <div>
            <small>Bulan</small>
            <div className="big">{moon.nama}</div>
            <p className="muted">
              {Math.round(moon.frac * 100)}% terang · terbit {fmtTime(data.moonRs.rise)}
            </p>
            <p className="muted">
              Purnama {fmtDate(moon.nextFull)} · Bulan baru {fmtDate(moon.nextNew)}
            </p>
          </div>
        </div>
      </section>

      <section className="card">
        <small>Indeks kegelapan langit (pengaruh Bulan)</small>
        <div className="meter">
          <i style={{ width: `${score}%` }} />
        </div>
        <p className="muted">
          {score > 70
            ? 'Sangat baik untuk berburu rasi redup'
            : score > 40
              ? 'Cukup — rasi terang tetap mudah dilihat'
              : 'Bulan terang — fokus ke rasi & planet terang'}
        </p>
      </section>

      <div className="section-head">
        <h2>Event mendatang</h2>
        <button className="link-btn" onClick={onCalendar}>
          <CalendarDays /> Lihat kalender
        </button>
      </div>
      <section className="list">
        {data.upcoming.map((e) => (
          <EventCard key={e.id} e={e} ctx={ctx} compact />
        ))}
      </section>

      <h2>Planet</h2>
      <section className="list">
        {data.planets.map((p) => (
          <button
            key={p.body}
            className="list-row"
            onClick={() => {
              ctx.setTarget({ planet: p.body, name: p.nama });
              ctx.go('sky');
            }}
          >
            <span className="dot" style={{ background: p.color }} />
            <b>{p.nama}</b>
            <span className="muted">mag {p.mag.toFixed(1)}</span>
            <span className="grow" />
            <span className="muted">
              <ArrowUp />
              {fmtTime(p.rs.rise)} <ArrowDown />
              {fmtTime(p.rs.set)}
            </span>
            <span className={`tag ${p.maxAlt > 15 ? 'ok' : ''}`}>{p.maxAlt > 15 ? 'Terlihat' : 'Rendah'}</span>
          </button>
        ))}
      </section>

      <h2>Hujan meteor</h2>
      <section className="list">
        {[...data.showers.active, ...data.showers.upcoming.slice(0, data.showers.active.length ? 2 : 3)].map(
          ({ s, st }) => (
            <button
              key={s.id}
              className="list-row"
              onClick={() => {
                ctx.setTarget({ kind: 'shower', name: `Hujan meteor ${s.name}`, ra: s.ra, dec: s.dec, refId: s.id });
                ctx.go('sky');
              }}
            >
              <Meteor className={st.active ? 'accent' : 'muted'} />
              <span className="grow">
                <b>{s.name}</b>
                <br />
                <span className="muted">
                  Puncak {fmtDate(st.peak)} · ZHR {s.zhr}
                </span>
              </span>
              {st.active ? (
                <span className="tag ok">Aktif · ~{st.rate}/jam</span>
              ) : (
                <span className="tag">Mulai {fmtDate(st.start)}</span>
              )}
            </button>
          ),
        )}
      </section>

      <h2>Objek langit dalam</h2>
      <p className="muted">Galaksi, nebula & gugus terang yang tinggi malam ini — paling bagus dengan binokuler.</p>
      <section className="list">
        {data.dsos.slice(0, 8).map(({ d, alt }) => (
          <button
            key={d.id}
            className="list-row"
            onClick={() => {
              ctx.setTarget({ kind: 'dso', name: d.name, ra: d.ra, dec: d.dec, mag: d.mag, refId: d.id });
              ctx.go('sky');
            }}
          >
            <span className="grow">
              <b>{d.name}</b>
              <br />
              <span className="muted">
                {dsoKind(d)} · {d.id} · mag {d.mag.toFixed(1)}
              </span>
            </span>
            <span className="tag ok">maks {alt.toFixed(0)}°</span>
          </button>
        ))}
      </section>

      <h2>Rasi terbaik malam ini</h2>
      <p className="muted">Rasi yang naik lebih dari 30° malam ini. Yang belum kamu koleksi ditandai <Sparkles className="accent" />.</p>
      <section className="const-grid">
        {data.best.slice(0, 24).map(({ c, nowAlt }) => (
          <button
            key={c.id}
            className={`const-tile ${owned.has(c.id) ? 'owned' : ''}`}
            onClick={() => {
              ctx.setTarget({ kind: 'const', name: c.name, ra: c.ra, dec: c.dec, constId: c.id });
              ctx.go('sky');
            }}
          >
            <div className="fig">
              <ConstFigure c={c} size={80} />
            </div>
            <b>{c.name}</b>
            <span className="muted">{displayName(c)}</span>
            <span className="muted">{nowAlt > 0 ? `kini ${nowAlt.toFixed(0)}°` : 'belum terbit'}</span>
            {!owned.has(c.id) && <Sparkles className="badge-new" />}
          </button>
        ))}
      </section>
    </div>
  );
}

function MoonIcon({ angle }: { angle: number }) {
  // angle 0 = new, 180 = full. Draw lit part with an ellipse terminator.
  const k = Math.cos((angle * Math.PI) / 180); // 1 new → -1 full
  const waxing = angle < 180;
  const rx = Math.abs(k) * 30;
  const litRight = waxing;
  const d = `M40 10 A30 30 0 0 ${litRight ? 1 : 0} 40 70 A${rx} 30 0 0 ${k > 0 === litRight ? 0 : 1} 40 10`;
  return (
    <svg viewBox="0 0 80 80" width="64" height="64" aria-hidden>
      <circle cx="40" cy="40" r="30" fill="#1d2233" />
      <path d={d} fill="#f4eed8" />
    </svg>
  );
}
