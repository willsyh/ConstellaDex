import type { Glyph } from '../lib/events';

const LIT = '#f4eed8';
const DARK = '#2a3150';

/**
 * Moon disc lit for a phase angle (0 = new, 90 = first quarter, 180 = full, 270 = last quarter):
 * the lit limb is an arc, the terminator a half-ellipse.
 */
export function MoonDisc({ angle, cx = 12, cy = 12, r = 9 }: { angle: number; cx?: number; cy?: number; r?: number }) {
  const a = ((angle % 360) + 360) % 360;
  const k = Math.cos((a * Math.PI) / 180); // 1 new → −1 full
  const litRight = a < 180;
  const rx = Math.abs(k) * r;
  const d = `M${cx} ${cy - r} A${r} ${r} 0 0 ${litRight ? 1 : 0} ${cx} ${cy + r} A${rx} ${r} 0 0 ${k > 0 === litRight ? 0 : 1} ${cx} ${cy - r}`;
  return (
    <>
      <circle cx={cx} cy={cy} r={r} fill={DARK} stroke="rgba(200,210,255,0.35)" strokeWidth="0.6" />
      <path d={d} fill={LIT} />
    </>
  );
}

function Sparkle({ x, y, s, color }: { x: number; y: number; s: number; color: string }) {
  return (
    <path
      d={`M${x} ${y - s} Q${x} ${y} ${x + s} ${y} Q${x} ${y} ${x} ${y + s} Q${x} ${y} ${x - s} ${y} Q${x} ${y} ${x} ${y - s}Z`}
      fill={color}
    />
  );
}

/** Small illustrated icon for a calendar event. */
export default function EventGlyph({ glyph, size = 22, className }: { glyph: Glyph; size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={`glyph ${className ?? ''}`} aria-hidden="true">
      {draw(glyph)}
    </svg>
  );
}

function draw(g: Glyph) {
  switch (g.g) {
    case 'phase':
      return (
        <>
          {g.ring && <circle cx="12" cy="12" r="11" fill="none" stroke="#ffd666" strokeWidth="1.2" />}
          <MoonDisc angle={g.angle} r={g.ring ? 8.5 : 9} />
        </>
      );
    case 'moonNear':
      return (
        <>
          <MoonDisc angle={150} cx={9} cy={14} r={7} />
          {g.star ? <Sparkle x={19} y={5.5} s={4} color={g.color} /> : <circle cx="19" cy="5.5" r="3.4" fill={g.color} />}
        </>
      );
    case 'apsis':
      return (
        <>
          <circle cx="12" cy="12" r="10.5" fill="none" stroke="rgba(200,210,255,0.35)" strokeWidth="0.8" strokeDasharray="2 2" />
          <MoonDisc angle={180} r={5} />
          {g.near ? (
            <path d="M3 8 L6.5 12 L3 16 M21 8 L17.5 12 L21 16" stroke="#7cf3c4" strokeWidth="1.6" fill="none" strokeLinecap="round" />
          ) : (
            <path d="M6.5 8 L3 12 L6.5 16 M17.5 8 L21 12 L17.5 16" stroke="#9fb0ff" strokeWidth="1.6" fill="none" strokeLinecap="round" />
          )}
        </>
      );
    case 'lunarEclipse':
      return (
        <>
          <defs>
            <radialGradient id="blood" cx="40%" cy="35%" r="70%">
              <stop offset="0" stopColor="#ff9a6b" />
              <stop offset="1" stopColor="#8a2a1c" />
            </radialGradient>
          </defs>
          <circle cx="12" cy="12" r="9" fill="url(#blood)" />
          <circle cx="12" cy="12" r="10.5" fill="none" stroke="#ff8a5c" strokeOpacity="0.5" strokeWidth="1" />
        </>
      );
    case 'solarEclipse':
      return (
        <>
          {Array.from({ length: 8 }, (_, i) => {
            const a = (i * Math.PI) / 4;
            return (
              <line
                key={i}
                x1={12 + Math.cos(a) * 9.5}
                y1={12 + Math.sin(a) * 9.5}
                x2={12 + Math.cos(a) * 11.5}
                y2={12 + Math.sin(a) * 11.5}
                stroke="#ffd666"
                strokeWidth="1.4"
                strokeLinecap="round"
              />
            );
          })}
          <circle cx="12" cy="12" r="8" fill="#ffd666" />
          <circle cx="13.6" cy="11" r="7" fill="#0b0f22" />
        </>
      );
    case 'meteor':
      return (
        <>
          <defs>
            <linearGradient id="streak" x1="0" y1="1" x2="1" y2="0">
              <stop offset="0" stopColor="#ffb27a" stopOpacity="0" />
              <stop offset="1" stopColor="#ffe6c4" />
            </linearGradient>
          </defs>
          <path d="M3 17 L13 7 M7 21 L19 9 M12 22 L20 14" stroke="url(#streak)" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="19" cy="9" r="1.8" fill="#fff4e0" />
        </>
      );
    case 'season':
      return (
        <>
          {Array.from({ length: 8 }, (_, i) => {
            const a = (i * Math.PI) / 4;
            return (
              <line
                key={i}
                x1={12 + Math.cos(a) * 7.5}
                y1={12 + Math.sin(a) * 7.5}
                x2={12 + Math.cos(a) * 10.5}
                y2={12 + Math.sin(a) * 10.5}
                stroke="#ffd666"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            );
          })}
          <circle cx="12" cy="12" r="5.5" fill="#ffd666" />
        </>
      );
    case 'planet':
      return (
        <>
          {g.ring && <ellipse cx="12" cy="12" rx="11" ry="3.6" fill="none" stroke={g.color} strokeWidth="1.3" transform="rotate(-20 12 12)" />}
          <circle cx="12" cy="12" r="6.5" fill={g.color} />
          <circle cx="10" cy="10" r="2" fill="#fff" opacity="0.35" />
        </>
      );
    case 'elong':
      return (
        <>
          <path d="M5.5 18.5 Q8 6 18 5.5" fill="none" stroke="rgba(200,210,255,0.4)" strokeWidth="1" strokeDasharray="2 2" />
          <circle cx="5.5" cy="18.5" r="3.4" fill="#ffd666" />
          <circle cx="18" cy="5.5" r="3.6" fill={g.color} />
        </>
      );
    case 'pair':
      return (
        <>
          <circle cx="9" cy="13" r="5" fill={g.a} />
          <circle cx="16.5" cy="9" r="4" fill={g.b} stroke="#0b0f22" strokeWidth="1" />
        </>
      );
  }
}
