import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { AppCtx, Tab } from '../App';

/**
 * First-run guided tour, narrated by LINTANG — the app's star-guide "system",
 * which speaks through glowing holographic windows.
 */

interface Step {
  /** element to spotlight; omitted = message in the middle of the screen */
  target?: string;
  /** switch to this tab first */
  tab?: Tab;
  /** big boot-up style line (first step) */
  boot?: boolean;
  /** text; *words* are emphasised */
  text: string;
}

const STEPS: Step[] = [
  { tab: 'sky', boot: true, text: 'Sistem pemandu bintang, *LINTANG*, diaktifkan!' },
  {
    text: 'Halo, penjelajah baru! Aku *Lintang* — penjaga peta langit ini. Mulai sekarang, aku yang menemanimu berkeliling alam semesta.',
  },
  {
    text: 'Yang kamu lihat ini adalah *langit di atas kepalamu*, saat ini juga. Geser untuk menjelajah, cubit untuk memperbesar, dan ketuk bintang atau planet untuk mengenalnya.',
  },
  { target: '.topbar .chip', text: 'Langit ini dihitung khusus untuk *lokasimu*. Pindah kota? Ketuk di sini.' },
  {
    target: 'button[aria-label="Cari"]',
    text: 'Mencari sesuatu? Ketik nama rasi, planet, atau galaksi — aku akan *menunjukkan arahnya*.',
  },
  {
    target: '.side-tools button:first-child',
    text: 'Mode *AR*! Angkat ponselmu ke langit sungguhan, dan peta ini akan mengikuti arah pandangmu.',
  },
  {
    target: 'button[aria-label="Lapisan langit"]',
    text: 'Atur apa yang tampil: garis rasi, planet, *galaksi & nebula*, sampai hujan meteor.',
  },
  {
    target: '.side-tools button[title="Mode malam (merah)"]',
    text: 'Mengamati di luar rumah? Nyalakan *mode malam merah* agar matamu tetap terbiasa gelap.',
  },
  {
    target: 'button[aria-label="Layar penuh"]',
    text: 'Ingin menikmati langit tanpa gangguan? *Layar penuh*. Ketuk langit sekali lagi untuk kembali.',
  },
  {
    target: '.sky-hud',
    text: 'Kompas dan koordinat tengah layar. Para pengamat sejati menyebutnya *Az/Alt* dan *RA/Dec*.',
  },
  { target: '.time-bar', text: 'Aku bisa *memutar waktu*. Geser untuk melihat langit beberapa jam ke depan atau ke belakang.' },
  {
    tab: 'tonight',
    target: '.tabbar button:nth-child(2)',
    text: '*Malam Ini*: apa yang layak dilihat, plus *kalender* gerhana, supermoon, dan hujan meteor.',
  },
  {
    tab: 'capture',
    target: '.tabbar button:nth-child(3)',
    text: 'Inilah misi utamamu: *potret rasi bintang*. Setiap rasi baru masuk ke koleksimu.',
  },
  {
    tab: 'gallery',
    target: '.tabbar button:nth-child(4)',
    text: 'Galeri Langit: foto asli dari *Hubble* dan observatorium dunia. Tempat terbaik untuk belajar.',
  },
  {
    tab: 'collection',
    target: '.tabbar button:nth-child(5)',
    text: '88 rasi menunggu untuk dikoleksi. Sanggupkah kamu menjadi *Master ConstellaDex*?',
  },
  {
    tab: 'sky',
    text: 'Tur selesai. Misi pertamamu: *potret satu rasi bintang malam ini*. Aku mengawasimu dari balik layar~',
  },
];

const PAD = 8;
const GAP = 14;

/** "a *b* c" → spans with the starred parts emphasised. */
function Rich({ text, shown }: { text: string; shown: number }) {
  const out: React.ReactNode[] = [];
  let i = 0;
  text.split('*').forEach((part, k) => {
    const vis = part.slice(0, Math.max(0, shown - i));
    i += part.length;
    if (vis) out.push(k % 2 ? <em key={k}>{vis}</em> : <span key={k}>{vis}</span>);
  });
  return <>{out}</>;
}

type Rect = { x: number; y: number; w: number; h: number };

export default function Tour({ ctx, onDone }: { ctx: AppCtx; onDone: () => void }) {
  const [i, setI] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const [shown, setShown] = useState(0);
  const [sulk, setSulk] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const [boxH, setBoxH] = useState(0);
  // Direction of travel, so a step with no target on screen is skipped the right way.
  const dir = useRef<1 | -1>(1);

  const step = STEPS[i];
  const plain = step.text.replaceAll('*', '');
  const typing = shown < plain.length;

  // Go to the step's tab, then find its target once the page has rendered.
  useLayoutEffect(() => {
    if (step.tab) ctx.go(step.tab);
    ctx.setImmersive(false);
    let raf = 0;
    const measure = () => {
      const el = step.target ? document.querySelector(step.target) : null;
      if (step.target && !el) {
        // Target not on screen (e.g. the compass layer is off): skip this step.
        setI((n) => Math.min(Math.max(n + dir.current, 0), STEPS.length - 1));
        return;
      }
      if (!el) return setRect(null);
      const r = el.getBoundingClientRect();
      setRect({ x: r.left - PAD, y: r.top - PAD, w: r.width + PAD * 2, h: r.height + PAD * 2 });
    };
    const t = window.setTimeout(() => (raf = requestAnimationFrame(measure)), 80);
    window.addEventListener('resize', measure);
    return () => {
      window.clearTimeout(t);
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', measure);
    };
    // ctx changes identity every render; the step is what matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i]);

  // Typewriter.
  useEffect(() => {
    setShown(0);
    const id = window.setInterval(() => setShown((n) => n + 1), 22);
    return () => window.clearInterval(id);
  }, [i]);

  useLayoutEffect(() => {
    if (box.current) setBoxH(box.current.offsetHeight);
  }, [i, shown, rect]);

  const finish = useCallback(() => {
    localStorage.setItem('tourDone', '1');
    ctx.go('sky');
    onDone();
  }, [ctx, onDone]);

  const next = () => {
    if (typing) return setShown(plain.length);
    dir.current = 1;
    if (i === STEPS.length - 1) finish();
    else setI(i + 1);
  };
  const back = () => {
    dir.current = -1;
    if (i > 0) setI(i - 1);
  };
  const skip = () => {
    setSulk(true);
    window.setTimeout(finish, 2600);
  };

  // Place the window below the target if it fits, otherwise above; centred if no target.
  const vw = window.innerWidth,
    vh = window.innerHeight;
  const width = Math.min(360, vw - 24);
  let style: React.CSSProperties;
  if (!rect) style = { width, left: (vw - width) / 2, top: Math.max(24, (vh - boxH) / 2) };
  else {
    const below = rect.y + rect.h + GAP;
    const top = below + boxH < vh - 12 ? below : Math.max(12, rect.y - GAP - boxH);
    const left = Math.min(Math.max(12, rect.x + rect.w / 2 - width / 2), vw - width - 12);
    style = { width, left, top };
  }

  if (sulk)
    return (
      <div className="tour" aria-live="polite">
        <div className="tour-dim" />
        <div className="holo holo-sulk" style={{ width, left: (vw - width) / 2, top: vh / 2 - 60 }}>
          <HoloChrome />
          <p className="holo-text">
            [Sistem <em>LINTANG</em> sedikit kecewa padamu.]
          </p>
          <p className="holo-small">(Tur bisa diulang kapan saja dari panel Lapisan.)</p>
        </div>
      </div>
    );

  return (
    <div className="tour" role="dialog" aria-label="Tur pengenalan bersama Lintang">
      {rect ? (
        <div className="tour-spot" style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h }} />
      ) : (
        <div className="tour-dim" />
      )}
      {/* Swallow taps on the app underneath; tapping anywhere advances like Lanjut. */}
      <div className="tour-catch" onClick={next} />

      <div
        key={i}
        ref={box}
        className={`holo ${step.boot ? 'holo-boot' : ''}`}
        style={style}
        onClick={next}
        aria-live="polite"
      >
        <HoloChrome />
        <p className="holo-text">
          [<Rich text={step.text} shown={shown} />
          {typing ? <span className="holo-caret" /> : ']'}
        </p>
        <div className="holo-actions" onClick={(e) => e.stopPropagation()}>
          <span className="holo-count">
            {i + 1}/{STEPS.length}
          </span>
          {i < STEPS.length - 1 && (
            <button className="holo-link" onClick={skip}>
              Lewati tur
            </button>
          )}
          {i > 0 && (
            <button className="holo-btn ghost" onClick={back}>
              Kembali
            </button>
          )}
          <button className="holo-btn" onClick={next}>
            {i === STEPS.length - 1 ? 'Mulai menjelajah' : i === 0 ? 'Halo, Lintang!' : 'Lanjut'}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Decorative frame bits: header glyphs and data-glitch specks. */
function HoloChrome() {
  return (
    <>
      <span className="holo-glyphs" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      <span className="holo-bits b1" aria-hidden="true" />
      <span className="holo-bits b2" aria-hidden="true" />
      <span className="holo-name" aria-hidden="true">
        ✦ LINTANG
      </span>
    </>
  );
}
