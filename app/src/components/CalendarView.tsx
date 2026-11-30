import { useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Crosshair, Eclipse, Leaf, Moon, Orbit, Sparkles } from 'lucide-react';
import type { AppCtx } from '../App';
import { moonInfo } from '../lib/astro';
import {
  EVENT_COLOR,
  EVENT_TYPE_NAME,
  dayKey,
  eventTimeLabel,
  monthEvents,
  viewEventInSky,
  type EventType,
  type SkyEvent,
} from '../lib/events';
import { Meteor } from './icons';

const WEEKDAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const ICON: Record<EventType, typeof Moon | typeof Meteor> = {
  moon: Moon,
  eclipse: Eclipse,
  meteor: Meteor,
  season: Leaf,
  planet: Orbit,
  conjunction: Sparkles,
};

export function EventCard({ e, ctx, compact }: { e: SkyEvent; ctx: AppCtx; compact?: boolean }) {
  const Icon = ICON[e.type];
  return (
    <article className={`event-card ${compact ? 'compact' : ''}`} style={{ '--ev': EVENT_COLOR[e.type] } as React.CSSProperties}>
      <Icon className="event-icon" />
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

export default function CalendarView({ ctx }: { ctx: AppCtx }) {
  const today = new Date();
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [selected, setSelected] = useState(() => dayKey(today));

  const events = useMemo(() => monthEvents(month.getFullYear(), month.getMonth(), ctx.loc), [month, ctx.loc]);
  const byDay = useMemo(() => {
    const m = new Map<string, SkyEvent[]>();
    for (const e of events) m.set(dayKey(e), [...(m.get(dayKey(e)) ?? []), e]);
    return m;
  }, [events]);

  // Monday-first grid with leading blanks.
  const first = (month.getDay() + 6) % 7;
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];

  const shift = (n: number) => {
    const m = new Date(month.getFullYear(), month.getMonth() + n, 1);
    setMonth(m);
    setSelected(dayKey(m));
  };
  const goToday = () => {
    setMonth(new Date(today.getFullYear(), today.getMonth(), 1));
    setSelected(dayKey(today));
  };

  const [sy, sm, sd] = selected.split('-').map(Number);
  const selDate = new Date(sy, sm - 1, sd, 21);
  const selEvents = byDay.get(selected) ?? [];
  const moon = moonInfo(selDate);

  return (
    <div className="calendar">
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

      <div className="cal-grid" role="grid">
        {WEEKDAYS.map((w) => (
          <span key={w} className="cal-wd">
            {w}
          </span>
        ))}
        {cells.map((d, i) => {
          if (d == null) return <span key={`b${i}`} />;
          const key = `${month.getFullYear()}-${month.getMonth() + 1}-${d}`;
          const evs = byDay.get(key) ?? [];
          const isToday = key === dayKey(today);
          return (
            <button
              key={key}
              className={`cal-day ${key === selected ? 'sel' : ''} ${isToday ? 'today' : ''}`}
              onClick={() => setSelected(key)}
              aria-label={`${d}${evs.length ? `, ${evs.length} event` : ''}`}
            >
              <span>{d}</span>
              <span className="dots">
                {[...new Set(evs.map((e) => e.type))].slice(0, 3).map((t) => (
                  <i key={t} style={{ background: EVENT_COLOR[t] }} />
                ))}
              </span>
            </button>
          );
        })}
      </div>

      <div className="cal-legend">
        {(Object.keys(EVENT_COLOR) as EventType[]).map((t) => (
          <span key={t}>
            <i style={{ background: EVENT_COLOR[t] }} /> {EVENT_TYPE_NAME[t]}
          </span>
        ))}
      </div>

      <h2>{selDate.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
      <p className="muted">
        <Moon /> Malam ini Bulan {moon.nama} · {Math.round(moon.frac * 100)}% terang
      </p>
      {selEvents.length ? (
        <section className="list">
          {selEvents.map((e) => (
            <EventCard key={e.id} e={e} ctx={ctx} />
          ))}
        </section>
      ) : (
        <p className="muted">Tidak ada event khusus di tanggal ini — malam yang cocok untuk menjelajah rasi bintang.</p>
      )}

      <h2>Semua event bulan ini</h2>
      <section className="list">
        {events.map((e) => (
          <button key={e.id} className="list-row cal-row" onClick={() => setSelected(dayKey(e))}>
            <i className="cal-dot" style={{ background: EVENT_COLOR[e.type] }} />
            <span className="grow">
              <b>{e.title}</b>
              <br />
              <span className="muted">{eventTimeLabel(e)}</span>
            </span>
            {e.visible === false && <span className="tag">Tidak terlihat</span>}
          </button>
        ))}
      </section>
    </div>
  );
}
