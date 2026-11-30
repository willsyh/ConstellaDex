import { useMemo, useState } from 'react';
import { PLANETS } from '../lib/astro';
import { CONSTELLATIONS, NAMA_ID, STARS } from '../lib/sky';
import type { SkyObject } from './SkyCanvas';

interface Item {
  label: string;
  sub: string;
  obj: SkyObject | { planet: string; name: string };
}

export default function SearchSheet({ onPick, onClose }: { onPick: (o: Item['obj']) => void; onClose: () => void }) {
  const [q, setQ] = useState('');
  const items = useMemo<Item[]>(
    () => [
      { label: 'Bulan', sub: 'Tata Surya', obj: { planet: 'Moon', name: 'Bulan' } },
      ...PLANETS.map((p) => ({ label: p.nama, sub: 'Planet', obj: { planet: p.body as string, name: p.nama } })),
      ...CONSTELLATIONS.map((c) => ({
        label: c.name,
        sub: `Rasi · ${NAMA_ID[c.id] ?? c.en}`,
        obj: { kind: 'const' as const, name: c.name, ra: c.ra, dec: c.dec, constId: c.id },
      })),
      ...STARS.filter((s) => s[4])
        .slice(0, 300)
        .map((s) => ({
          label: s[4]!,
          sub: `Bintang · mag ${s[2].toFixed(1)}`,
          obj: { kind: 'star' as const, name: s[4]!, ra: s[0], dec: s[1], mag: s[2] },
        })),
    ],
    [],
  );
  const t = q.trim().toLowerCase();
  const res = t
    ? items.filter((i) => i.label.toLowerCase().includes(t) || i.sub.toLowerCase().includes(t)).slice(0, 40)
    : items.slice(0, 30);
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <input
          autoFocus
          className="search-input"
          placeholder="Cari rasi, planet, bintang…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <ul className="search-list">
          {res.map((i) => (
            <li key={i.sub + i.label}>
              <button onClick={() => onPick(i.obj)}>
                <b>{i.label}</b>
                <span>{i.sub}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
