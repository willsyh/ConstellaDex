import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Full-screen intro film: on first open the full flight past the constellations
 * into a black hole (intro.mp4, 16.6 s); on later opens just the dive into the
 * black hole (intro-short.mp4, 3.8 s, the last part of the same render).
 * Source: video/splash (HyperFrames).
 *
 * It should feel like part of the app, not a video player: always muted (which also
 * lets it autoplay everywhere), no controls, and hidden until the first frame is
 * actually playing so Android's WebView never flashes its grey "play" placeholder.
 */

// 1×1 transparent GIF. Without a poster, Android WebView draws a play-button placeholder.
const BLANK_POSTER = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
// Never keep the user waiting on a stalled video: longest film (16.6 s) plus slack.
const MAX_MS = { full: 20000, short: 7000 };

export default function IntroSplash({ short, onDone }: { short: boolean; onDone: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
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
    v.muted = true;
    v.play().catch(finish);
    const guard = window.setTimeout(finish, short ? MAX_MS.short : MAX_MS.full);
    return () => window.clearTimeout(guard);
  }, [finish, short]);

  return (
    <div className={`intro ${leaving ? 'leaving' : ''}`} aria-hidden="true">
      <video
        ref={video}
        className={playing ? 'playing' : ''}
        src={short ? 'intro-short.mp4' : 'intro.mp4'}
        poster={BLANK_POSTER}
        muted
        autoPlay
        playsInline
        preload="auto"
        disablePictureInPicture
        controls={false}
        onPlaying={() => setPlaying(true)}
        onEnded={finish}
        onError={finish}
      />
    </div>
  );
}
