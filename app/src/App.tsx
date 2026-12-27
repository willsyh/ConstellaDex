import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, Images, MoonStar, Sparkles, Trophy, type LucideIcon } from 'lucide-react';
import type { SkyObject, View } from './components/SkyCanvas';
import { solarSystem, type Loc } from './lib/astro';
import { listCaptures, type Capture } from './lib/db';
import SkyPage from './pages/SkyPage';
import TonightPage from './pages/TonightPage';
import CapturePage from './pages/CapturePage';
import CollectionPage from './pages/CollectionPage';
import GalleryPage from './pages/GalleryPage';
import { markGalleryRead } from './lib/gallery';
import IntroSplash from './components/IntroSplash';
import LocationOnboarding from './components/LocationOnboarding';
import Tour from './components/Tour';

export type Tab = 'sky' | 'tonight' | 'capture' | 'gallery' | 'collection';
export type PickTarget = SkyObject | { planet: string; name: string };

export interface AppCtx {
  loc: Loc;
  setLoc: (l: Loc) => void;
  timeOffset: number;
  setTimeOffset: (n: number) => void;
  target: SkyObject | null;
  /** Planets/Moon/Sun are resolved to their position at `at` (default: the sky's current time). */
  setTarget: (o: PickTarget | null, at?: Date) => void;
  view: React.MutableRefObject<View>;
  captures: Capture[];
  refreshCaptures: () => Promise<Capture[]>;
  go: (t: Tab) => void;
  /** Gallery entry shown in the detail view (null = grid) */
  /** Sky tab only: all controls hidden so the sky fills the screen */
  immersive: boolean;
  setImmersive: (b: boolean) => void;
  /** Replay the guided tour with Lintang */
  startTour: () => void;
  galleryId: string | null;
  /** Open a gallery entry (switching to the Galeri tab), or close it with null */
  openGallery: (id: string | null) => void;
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
  // First launch: no saved location yet, so ask for one (after the intro) before showing the sky.
  const [needLoc, setNeedLoc] = useState(() => !localStorage.getItem('loc'));
  // ...then, once, the guided tour.
  const [tour, setTour] = useState(() => !localStorage.getItem('tourDone'));
  const [timeOffset, setTimeOffset] = useState(0);
  const [target, setTargetState] = useState<SkyObject | null>(null);
  const [captures, setCaptures] = useState<Capture[]>([]);
  const [night, setNight] = useState(() => localStorage.getItem('night') === '1');
  // Full intro on the first open, the short black-hole dive after that.
  const [intro, setIntro] = useState(true);
  const [introShort] = useState(() => localStorage.getItem('introSeen') === '1');
  // The app glides into place as the black hole opens onto it.
  const [arriving, setArriving] = useState(false);
  const revealApp = useCallback(() => setArriving(true), []);
  const endIntro = useCallback(() => {
    localStorage.setItem('introSeen', '1');
    setIntro(false);
  }, []);
  const view = useRef<View>({ az: 180, alt: 35, fov: 90 });
  const [galleryId, setGalleryId] = useState<string | null>(null);
  const [immersive, setImmersive] = useState(false);
  // Every tab switch goes through here so the sky's immersive mode never carries over.
  const go = useCallback((t: Tab) => {
    setImmersive(false);
    setTab(t);
  }, []);
  const openGallery = useCallback((id: string | null) => {
    setGalleryId(id);
    if (id) {
      markGalleryRead(id);
      go('gallery');
    }
  }, [go]);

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
  }, [refreshCaptures]);

  useEffect(() => {
    localStorage.setItem('night', night ? '1' : '0');
  }, [night]);

  const setTarget = useCallback(
    (o: PickTarget | null, at?: Date) => {
      if (o && 'planet' in o) {
        const b = solarSystem(at ?? new Date(Date.now() + timeOffset), loc).find((x) => x.id === o.planet);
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
    go,
    galleryId,
    openGallery,
    immersive,
    setImmersive,
    startTour: () => setTour(true),
  };

  return (
    <>
      <div
        className={`app ${night ? 'night' : ''} ${tab === 'sky' ? 'sky-mode' : ''} ${tab === 'sky' && immersive ? 'immersive' : ''} ${arriving ? 'arriving' : ''}`}
        onAnimationEnd={(e) => e.target === e.currentTarget && setArriving(false)}
      >
        <main className="page">
          {tab === 'sky' && <SkyPage ctx={ctx} night={night} setNight={setNight} />}
          {tab === 'tonight' && <TonightPage ctx={ctx} />}
          {tab === 'capture' && <CapturePage ctx={ctx} />}
          {tab === 'gallery' && <GalleryPage ctx={ctx} />}
          {tab === 'collection' && <CollectionPage ctx={ctx} />}
        </main>
        <nav className="tabbar">
          {(
            [
              ['sky', Sparkles, 'Langit'],
              ['tonight', MoonStar, 'Malam Ini'],
              ['capture', Camera, 'Potret'],
              ['gallery', Images, 'Galeri'],
              ['collection', Trophy, 'Koleksi'],
            ] as [Tab, LucideIcon, string][]
          ).map(([id, Icon, label]) => (
            <button
              key={id}
              className={tab === id ? 'active' : ''}
              onClick={() => go(id)}
            >
              <Icon className="ico" />
              {label}
            </button>
          ))}
        </nav>
      </div>
      {/* Outside .app so night mode's red filter doesn't tint the intro */}
      {intro && <IntroSplash short={introShort} onReveal={revealApp} onDone={endIntro} />}
      {!intro && needLoc && (
        <LocationOnboarding
          onDone={(l) => {
            setLoc(l);
            setNeedLoc(false);
          }}
        />
      )}
      {!intro && !needLoc && tour && <Tour ctx={ctx} onDone={() => setTour(false)} />}
    </>
  );
}
