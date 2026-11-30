import { useCallback, useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';

/**
 * Full-screen intro film shown the first time the app opens: a flight past the
 * constellations that ends by falling into a black hole and out into the app.
 * Source: video/splash (HyperFrames) -> public/intro.mp4.
 */
export default function IntroSplash({ onDone }: { onDone: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const done = useRef(false);

  const finish = useCallback(() => {
    if (done.current) return;
    done.current = true;
    setLeaving(true);
    window.setTimeout(onDone, 600);
  }, [onDone]);

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      finish();
      return;
    }
    // Browsers block autoplay with sound until the user interacts: fall back to muted.
    v.play().catch(() => {
      v.muted = true;
      setMuted(true);
      v.play().catch(finish);
    });
  }, [finish]);

  const toggleSound = () => {
    const v = video.current;
    if (!v) return;
    v.muted = !v.muted;
    setMuted(v.muted);
  };

  return (
    <div className={`intro ${leaving ? 'leaving' : ''}`} role="dialog" aria-label="Intro ConstellaDex">
      <video ref={video} src="intro.mp4" playsInline preload="auto" onEnded={finish} onError={finish} />
      <button className="intro-sound" onClick={toggleSound} aria-label={muted ? 'Nyalakan suara' : 'Matikan suara'}>
        {muted ? <VolumeX className="ico" /> : <Volume2 className="ico" />}
      </button>
      <button className="intro-skip" onClick={finish}>
        Lewati
      </button>
    </div>
  );
}
