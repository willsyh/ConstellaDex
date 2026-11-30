import { useMemo, useState } from 'react';
import { PLANETS } from '../lib/astro';
import { DSOS, SHOWERS, dsoCatalog, dsoKind } from '../lib/deepsky';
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
      ...DSOS.map((d) => ({
        label: d.name,
        sub: `${dsoKind(d)} · ${dsoCatalog(d)}`,
        obj: { kind: 'dso' as const, name: d.name, ra: d.ra, dec: d.dec, mag: d.mag, refId: d.id },
      })),
      ...SHOWERS.map((sh) => ({
        label: `Hujan meteor ${sh.name}`,
        sub: `Hujan meteor · puncak ${sh.peak[1]}/${sh.peak[0]}`,
        obj: { kind: 'shower' as const, name: `Hujan meteor ${sh.name}`, ra: sh.ra, dec: sh.dec, refId: sh.id },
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
          placeholder="Cari rasi, planet, bintang, galaksi, M31…"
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
