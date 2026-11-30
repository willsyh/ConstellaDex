import { useCallback, useEffect, useRef, useState } from 'react';
import type { SkyObject, View } from './components/SkyCanvas';
import { solarSystem, type Loc } from './lib/astro';
import { listCaptures, type Capture } from './lib/db';
import SkyPage from './pages/SkyPage';
import TonightPage from './pages/TonightPage';
import CapturePage from './pages/CapturePage';
import CollectionPage from './pages/CollectionPage';

export type Tab = 'sky' | 'tonight' | 'capture' | 'collection';
export type PickTarget = SkyObject | { planet: string; name: string };

export interface AppCtx {
  loc: Loc;
  setLoc: (l: Loc) => void;
  timeOffset: number;
  setTimeOffset: (n: number) => void;
  target: SkyObject | null;
  setTarget: (o: PickTarget | null) => void;
  view: React.MutableRefObject<View>;
  captures: Capture[];
  refreshCaptures: () => Promise<Capture[]>;
  go: (t: Tab) => void;
}

const DEFAULT_LOC: Loc = { lat: -6.2, lon: 106.82, name: 'Jakarta' };

function loadLoc(): Loc {
  try {
    return JSON.parse(localStorage.getItem('loc') ?? '') as Loc;
  } catch {
    return DEFAULT_LOC;
  }
}

export default function App() {
  const [tab, setTab] = useState<Tab>('sky');
  const [loc, setLocState] = useState<Loc>(loadLoc);
  const [timeOffset, setTimeOffset] = useState(0);
  const [target, setTargetState] = useState<SkyObject | null>(null);
  const [captures, setCaptures] = useState<Capture[]>([]);
  const [night, setNight] = useState(() => localStorage.getItem('night') === '1');
  const view = useRef<View>({ az: 180, alt: 35, fov: 90 });

  const setLoc = useCallback((l: Loc) => {
    setLocState(l);
    localStorage.setItem('loc', JSON.stringify(l));
  }, []);

  const refreshCaptures = useCallback(async () => {
    const c = await listCaptures();
    setCaptures(c);
    return c;
  }, []);

  useEffect(() => {
    void refreshCaptures();
    // First launch: try to use the device's real location.
    if (!localStorage.getItem('loc') && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (p) => setLoc({ lat: +p.coords.latitude.toFixed(3), lon: +p.coords.longitude.toFixed(3), name: 'Lokasi saya' }),
        () => setLoc(DEFAULT_LOC),
        { timeout: 8000 },
      );
    }
  }, [refreshCaptures, setLoc]);

  useEffect(() => {
    localStorage.setItem('night', night ? '1' : '0');
  }, [night]);

  const setTarget = useCallback(
    (o: PickTarget | null) => {
      if (o && 'planet' in o) {
        const b = solarSystem(new Date(Date.now() + timeOffset), loc).find((x) => x.id === o.planet);
        setTargetState(b ? { kind: b.kind, name: b.nama, ra: b.ra, dec: b.dec, mag: b.mag } : null);
      } else setTargetState(o);
    },
    [loc, timeOffset],
  );

  const ctx: AppCtx = {
    loc,
    setLoc,
    timeOffset,
    setTimeOffset,
    target,
    setTarget,
    view,
    captures,
    refreshCaptures,
    go: setTab,
  };

  return (
    <div className={`app ${night ? 'night' : ''}`}>
      <main className="page">
        {tab === 'sky' && <SkyPage ctx={ctx} night={night} setNight={setNight} />}
        {tab === 'tonight' && <TonightPage ctx={ctx} />}
        {tab === 'capture' && <CapturePage ctx={ctx} />}
        {tab === 'collection' && <CollectionPage ctx={ctx} />}
      </main>
      <nav className="tabbar">
        {(
          [
            ['sky', '🌌', 'Langit'],
            ['tonight', '🌙', 'Malam Ini'],
            ['capture', '📸', 'Potret'],
            ['collection', '🏆', 'Koleksi'],
          ] as [Tab, string, string][]
        ).map(([id, icon, label]) => (
          <button key={id} className={tab === id ? 'active' : ''} onClick={() => setTab(id)}>
            <span className="ico">{icon}</span>
            {label}
          </button>
        ))}
      </nav>
    </div>
  );
}
