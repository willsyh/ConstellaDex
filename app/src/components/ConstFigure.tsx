import type { Constellation } from '../lib/sky';

/** Small SVG drawing of a constellation's stick figure (tangent-plane projection). */
export default function ConstFigure({
  c,
  color = '#8fb2ff',
  size = 90,
}: {
  c: Constellation;
  color?: string;
  size?: number;
}) {
  const cosd = Math.cos((c.dec * Math.PI) / 180);
  const pts = c.lines.map((seg) =>
    seg.map(([ra, dec]) => {
      let dra = ra - c.ra;
      if (dra > 180) dra -= 360;
      if (dra < -180) dra += 360;
      return [-dra * cosd, -(dec - c.dec)] as [number, number];
    }),
  );
  const all = pts.flat();
  if (!all.length) return null;
  const xs = all.map((p) => p[0]),
    ys = all.map((p) => p[1]);
  const minX = Math.min(...xs),
    minY = Math.min(...ys);
  const span = Math.max(Math.max(...xs) - minX, Math.max(...ys) - minY) || 1;
  const pad = 10;
  const sc = (size - pad * 2) / span;
  const ox = (size - (Math.max(...xs) - minX) * sc) / 2,
    oy = (size - (Math.max(...ys) - minY) * sc) / 2;
  const tx = ([x, y]: [number, number]) => [ox + (x - minX) * sc, oy + (y - minY) * sc];
  return (
    <svg viewBox={`0 0 ${size} ${size}`} width="100%" height="100%" aria-hidden>
      {pts.map((seg, i) => (
        <polyline
          key={i}
          points={seg.map((p) => tx(p).join(',')).join(' ')}
          fill="none"
          stroke={color}
          strokeWidth={1.4}
          strokeOpacity={0.7}
        />
      ))}
      {all.map((p, i) => {
        const [x, y] = tx(p);
        return <circle key={i} cx={x} cy={y} r={2} fill="#fff" />;
      })}
    </svg>
  );
}
