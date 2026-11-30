import { useMemo, useState } from 'react';
import * as A from 'astronomy-engine';
import { CalendarDays, ChevronLeft, ChevronRight, Crosshair } from 'lucide-react';
import type { AppCtx } from '../App';
import { moonInfo } from '../lib/astro';
import { SHOWERS, showerStatus } from '../lib/deepsky';
import {
  EVENT_COLOR,
  EVENT_TYPE_NAME,
  dayKey,
  eventTab,
  eventTimeLabel,
  monthEvents,
  viewEventInSky,
  type EventTab,
  type SkyEvent,
} from '../lib/events';
import EventGlyph, { MoonDisc } from './EventGlyph';

const WEEKDAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const TABS: [EventTab, string][] = [
  ['all', 'Semua'],
  ['moon', 'Bulan'],
  ['meteor', 'Meteor'],
  ['sky', 'Langit'],
];
/** Corners of a day cell, in the order icons fill them. */
const CORNERS = ['tl', 'tr', 'bl', 'br'] as const;

export function EventCard({ e, ctx, compact }: { e: SkyEvent; ctx: AppCtx; compact?: boolean }) {
  return (
    <article className={`event-card ${compact ? 'compact' : ''}`} style={{ '--ev': EVENT_COLOR[e.type] } as React.CSSProperties}>
      <EventGlyph glyph={e.glyph} size={30} className="event-icon" />
      <div className="grow">
        <small>
          {EVENT_TYPE_NAME[e.type]} · {eventTimeLabel(e)}
        </small>
        <b>{e.title}</b>
        {!compact && <p>{e.desc}</p>}
        <div className="event-actions">
          {e.visible !== undefined && (
            <span className={`tag ${e.visible ? 'ok' : ''}`}>{e.visible ? 'Terlihat dari lokasimu' : 'Tidak terlihat dari lokasimu'}</span>
          )}
          {e.target && (
            <button onClick={() => viewEventInSky(e, ctx)}>
              <Crosshair /> Lihat di langit
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

/** Showers active on the night that starts on this date (evaluated at 23:00). */
function activeShowers(y: number, m: number, d: number) {
  const t = new Date(y, m, d, 23);
  return SHOWERS.map((s) => ({ s, st: showerStatus(s, t) }))
    .filter((x) => x.st.active)
    .sort((a, b) => b.st.rate - a.st.rate);
}

export default function CalendarView({ ctx }: { ctx: AppCtx }) {
  const today = new Date();
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [selected, setSelected] = useState(() => dayKey(today));
  const [tab, setTab] = useState<EventTab>('all');

  const y = month.getFullYear(),
    m = month.getMonth();
  const days = new Date(y, m + 1, 0).getDate();
  const first = (month.getDay() + 6) % 7; // Monday-first

  const allEvents = useMemo(() => monthEvents(y, m, ctx.loc), [y, m, ctx.loc]);
  const events = tab === 'all' ? allEvents : allEvents.filter((e) => eventTab(e) === tab);
  const byDay = useMemo(() => {
    const map = new Map<string, SkyEvent[]>();
    for (const e of events) map.set(dayKey(e), [...(map.get(dayKey(e)) ?? []), e]);
    return map;
  }, [events]);

  // Per-night extras for the Bulan and Meteor tabs.
  const phases = useMemo(() => Array.from({ length: days }, (_, i) => A.MoonPhase(new Date(y, m, i + 1, 21))), [y, m, days]);
  const meteorNights = useMemo(
    () => (tab === 'meteor' ? Array.from({ length: days }, (_, i) => activeShowers(y, m, i + 1)) : []),
    [tab, y, m, days],
  );

  const shift = (n: number) => {
    const d = new Date(y, m + n, 1);
    setMonth(d);
    setSelected(dayKey(d));
  };
  const goToday = () => {
    setMonth(new Date(today.getFullYear(), today.getMonth(), 1));
    setSelected(dayKey(today));
  };

  const [sy, sm, sd] = selected.split('-').map(Number);
  const selDate = new Date(sy, sm - 1, sd, 21);
  const selEvents = byDay.get(selected) ?? [];
  const selShowers = tab === 'meteor' || tab === 'all' ? activeShowers(sy, sm - 1, sd) : [];
  const moon = moonInfo(selDate);
  const cells = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);

  return (
    <div className="calendar">
      <div className="cal-tabs" role="tablist">
        {TABS.map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>

      <div className="cal-head">
        <button className="icon-btn" onClick={() => shift(-1)} aria-label="Bulan sebelumnya">
          <ChevronLeft />
        </button>
        <h2>{month.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}</h2>
        <button className="icon-btn" onClick={() => shift(1)} aria-label="Bulan berikutnya">
          <ChevronRight />
        </button>
        <button className="cal-today" onClick={goToday}>
          <CalendarDays /> Hari ini
        </button>
      </div>

      <div className="cal-board">
        <div className="cal-grid" role="grid">
          {WEEKDAYS.map((w) => (
            <span key={w} className="cal-wd">
              {w}
            </span>
          ))}
          {cells.map((d, i) => {
            if (d == null) return <span key={`b${i}`} className="cal-cell empty" />;
            const key = `${y}-${m + 1}-${d}`;
            const evs = byDay.get(key) ?? [];
            const isSel = key === selected;
            const isToday = key === dayKey(today);
            const label = `${d}${evs.length ? `, ${evs.length} event` : ''}`;
            return (
              <button
                key={key}
                className={`cal-cell ${isSel ? 'sel' : ''} ${isToday ? 'today' : ''} ${tab} ${tab === 'meteor' && evs.length ? 'peak-night' : ''}`}
                onClick={() => setSelected(key)}
                aria-label={label}
                aria-selected={isSel}
              >
                {tab === 'moon' ? (
                  <>
                    <svg viewBox="0 0 24 24" className="cal-moon" aria-hidden="true">
                      <MoonDisc angle={phases[d - 1]} r={10} />
                    </svg>
                    <span className="num">{d}</span>
                    {evs.length > 0 && <i className="cal-flag" style={{ background: EVENT_COLOR[evs[0].type] }} />}
                  </>
                ) : tab === 'meteor' ? (
                  <>
                    <span className="num">{d}</span>
                    {evs.length > 0 ? (
                      <EventGlyph glyph={evs[0].glyph} size={32} className="cal-ico peak" />
                    ) : (
                      meteorNights[d - 1]?.length > 0 && (
                        <EventGlyph
                          glyph={{ g: 'meteor' }}
                          size={17}
                          // quiet nights (only a handful per hour) are drawn fainter
                          className={`cal-ico tr ${meteorNights[d - 1][0].st.rate < 10 ? 'faint' : ''}`}
                        />
                      )
                    )}
                  </>
                ) : (
                  <>
                    <span className="num">{d}</span>
                    {(evs.length > 4 ? evs.slice(0, 3) : evs).map((e, j) => (
                      <EventGlyph key={e.id} glyph={e.glyph} size={24} className={`cal-ico ${CORNERS[j]}`} />
                    ))}
                    {evs.length > 4 && <span className="cal-more br">+{evs.length - 3}</span>}
                  </>
                )}
              </button>
            );
          })}
        </div>
        <span className="cal-pill" aria-hidden="true">
          {selDate.toLocaleDateString('id-ID', { day: 'numeric', month: 'long' })}
        </span>
      </div>

      <h2>{selDate.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
      <div className="cal-moonline">
        <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
          <MoonDisc angle={moon.phaseAngle} r={10} />
        </svg>
        <span>
          Bulan <b>{moon.nama}</b> · {Math.round(moon.frac * 100)}% terang
        </span>
      </div>
      {selShowers.length > 0 && (
        <p className="muted cal-showers">
          Hujan meteor aktif malam ini: {selShowers.map((x) => `${x.s.name} (~${x.st.rate}/jam)`).join(', ')}
        </p>
      )}
      {selEvents.length ? (
        <section className="list">
          {selEvents.map((e) => (
            <EventCard key={e.id} e={e} ctx={ctx} />
          ))}
        </section>
      ) : (
        <p className="muted">
          {tab === 'all'
            ? 'Tidak ada event khusus di tanggal ini — malam yang cocok untuk menjelajah rasi bintang.'
            : 'Tidak ada event jenis ini di tanggal ini.'}
        </p>
      )}

      <h2>
        {{ all: 'Semua event', moon: 'Event Bulan', meteor: 'Hujan meteor', sky: 'Event langit' }[tab]} di{' '}
        {month.toLocaleDateString('id-ID', { month: 'long' })}
      </h2>
      <section className="list">
        {events.map((e) => (
          <button key={e.id} className="list-row cal-row" onClick={() => setSelected(dayKey(e))}>
            <EventGlyph glyph={e.glyph} size={26} />
            <span className="grow">
              <b>{e.title}</b>
              <br />
              <span className="muted">{eventTimeLabel(e)}</span>
            </span>
            {e.visible === false && <span className="tag">Tidak terlihat</span>}
          </button>
        ))}
        {!events.length && <p className="muted">Tidak ada event jenis ini bulan ini.</p>}
      </section>
    </div>
  );
}
