import { useCallback, useEffect, useRef, useState } from 'react';
import type { Basis, Vec3 } from './sky';
import { rad } from './sky';

type IOSOrientationEvent = DeviceOrientationEvent & { webkitCompassHeading?: number };
type PermissionCtor = { requestPermission?: () => Promise<'granted' | 'denied'> };

/** Device orientation (W3C alpha/beta/gamma) → camera basis in ENU coordinates. */
function basisFromEuler(alpha: number, beta: number, gamma: number, screenAngle: number): Basis {
  const a = alpha * rad,
    b = beta * rad,
    g = gamma * rad;
  const rot = (v: Vec3): Vec3 => {
    // R = Rz(alpha) · Rx(beta) · Ry(gamma)
    let [x, y, z] = v;
    [x, z] = [Math.cos(g) * x + Math.sin(g) * z, -Math.sin(g) * x + Math.cos(g) * z];
    [y, z] = [Math.cos(b) * y - Math.sin(b) * z, Math.sin(b) * y + Math.cos(b) * z];
    [x, y] = [Math.cos(a) * x - Math.sin(a) * y, Math.sin(a) * x + Math.cos(a) * y];
    return [x, y, z];
  };
  const t = screenAngle * rad;
  return {
    f: rot([0, 0, -1]),
    r: rot([Math.cos(t), -Math.sin(t), 0]),
    u: rot([Math.sin(t), Math.cos(t), 0]),
  };
}

export type ArStatus = 'off' | 'waiting' | 'on' | 'denied' | 'unsupported';

/**
 * AR mode: follows the phone's compass + gyroscope. The latest basis lives in a ref so the
 * canvas can read it every frame without re-rendering React.
 */
export function useDeviceBasis() {
  const basis = useRef<Basis | null>(null);
  const [status, setStatus] = useState<ArStatus>('off');
  const listening = useRef(false);

  const stop = useCallback(() => {
    listening.current = false;
    basis.current = null;
    setStatus('off');
  }, []);

  const start = useCallback(async () => {
    if (typeof DeviceOrientationEvent === 'undefined') return setStatus('unsupported');
    const ctor = DeviceOrientationEvent as unknown as PermissionCtor;
    if (ctor.requestPermission) {
      try {
        if ((await ctor.requestPermission()) !== 'granted') return setStatus('denied');
      } catch {
        return setStatus('denied');
      }
    }
    listening.current = true;
    setStatus('waiting');
  }, []);

  useEffect(() => {
    if (status !== 'waiting' && status !== 'on') return;
    let gotAbsolute = false;
    const handle = (e: DeviceOrientationEvent, absolute: boolean) => {
      if (!listening.current || e.alpha == null || e.beta == null || e.gamma == null) return;
      if (absolute) gotAbsolute = true;
      else if (gotAbsolute) return; // prefer the absolute (compass) stream when present
      let alpha = e.alpha;
      const heading = (e as IOSOrientationEvent).webkitCompassHeading;
      if (heading != null) alpha = 360 - heading;
      const angle = screen.orientation?.angle ?? 0;
      basis.current = basisFromEuler(alpha, e.beta, e.gamma, angle);
      setStatus((s) => (s === 'on' ? s : 'on'));
    };
    const abs = (e: Event) => handle(e as DeviceOrientationEvent, true);
    const rel = (e: Event) => handle(e as DeviceOrientationEvent, (e as DeviceOrientationEvent).absolute);
    window.addEventListener('deviceorientationabsolute', abs);
    window.addEventListener('deviceorientation', rel);
    const timeout = setTimeout(() => {
      if (!basis.current) setStatus('unsupported');
    }, 2500);
    return () => {
      clearTimeout(timeout);
      window.removeEventListener('deviceorientationabsolute', abs);
      window.removeEventListener('deviceorientation', rel);
    };
  }, [status]);

  return { basis, status, start, stop };
}
