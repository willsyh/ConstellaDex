import { useState } from 'react';
import { LocateFixed, MapPin } from 'lucide-react';
import type { Loc } from '../lib/astro';

export const PRESET_LOCATIONS: Loc[] = [
  { name: 'Jakarta', lat: -6.2, lon: 106.82 },
  { name: 'Bandung (Bosscha)', lat: -6.825, lon: 107.616 },
  { name: 'Yogyakarta', lat: -7.8, lon: 110.36 },
  { name: 'Surabaya', lat: -7.25, lon: 112.75 },
  { name: 'Denpasar', lat: -8.65, lon: 115.22 },
  { name: 'Banda Aceh', lat: 5.55, lon: 95.32 },
  { name: 'Medan', lat: 3.59, lon: 98.67 },
  { name: 'Padang', lat: -0.95, lon: 100.35 },
  { name: 'Palembang', lat: -2.98, lon: 104.76 },
  { name: 'Pontianak', lat: -0.03, lon: 109.33 },
  { name: 'Balikpapan', lat: -1.24, lon: 116.85 },
  { name: 'Makassar', lat: -5.14, lon: 119.42 },
  { name: 'Manado', lat: 1.47, lon: 124.84 },
  { name: 'Kupang (Timau)', lat: -9.6, lon: 123.95 },
  { name: 'Ambon', lat: -3.69, lon: 128.18 },
  { name: 'Jayapura', lat: -2.53, lon: 140.72 },
];

/** Accepts "-6.2", "−6,2" (Indonesian decimal comma, typographic minus). NaN if not a number. */
const parseCoord = (s: string) => {
  const t = s.trim().replace('−', '-').replace(',', '.');
  return t === '' ? NaN : Number(t);
};

type GpsState = { s: 'idle' } | { s: 'locating' } | { s: 'error'; msg: string };

function gpsError(e: GeolocationPositionError) {
  if (e.code === e.PERMISSION_DENIED)
    return 'Izin lokasi ditolak. Izinkan akses lokasi di pengaturan, atau pilih lokasi secara manual di bawah.';
  if (e.code === e.TIMEOUT) return 'Lokasi tidak ditemukan dalam waktu yang wajar. Coba lagi di tempat terbuka, atau pilih manual.';
  return 'Lokasi perangkat tidak tersedia. Pilih lokasi secara manual di bawah.';
}

/** Ask the device for its position. */
export function useDeviceLocation(onFound: (l: Loc) => void) {
  const [gps, setGps] = useState<GpsState>({ s: 'idle' });
  const locate = () => {
    if (!navigator.geolocation) {
      setGps({ s: 'error', msg: 'Perangkat ini tidak mendukung lokasi. Pilih lokasi secara manual di bawah.' });
      return;
    }
    setGps({ s: 'locating' });
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setGps({ s: 'idle' });
        onFound({ lat: +p.coords.latitude.toFixed(3), lon: +p.coords.longitude.toFixed(3), name: 'Lokasi saya' });
      },
      (e) => setGps({ s: 'error', msg: gpsError(e) }),
      { timeout: 15000, maximumAge: 10 * 60e3 },
    );
  };
  return { gps, locate };
}

export function GpsButton({ onFound, className = 'primary wide' }: { onFound: (l: Loc) => void; className?: string }) {
  const { gps, locate } = useDeviceLocation(onFound);
  return (
    <>
      <button className={className} onClick={locate} disabled={gps.s === 'locating'}>
        <LocateFixed /> {gps.s === 'locating' ? 'Mencari lokasi…' : 'Gunakan lokasi perangkat'}
      </button>
      {gps.s === 'error' && (
        <p className="hint error" role="alert">
          {gps.msg}
        </p>
      )}
    </>
  );
}

/** Preset cities + a validated manual coordinate form. */
export function ManualLocation({ initial, onSave }: { initial?: Loc; onSave: (l: Loc) => void }) {
  const [name, setName] = useState(initial?.name ?? '');
  const [lat, setLat] = useState(initial ? String(initial.lat) : '');
  const [lon, setLon] = useState(initial ? String(initial.lon) : '');
  const [err, setErr] = useState('');

  const save = () => {
    const la = parseCoord(lat),
      lo = parseCoord(lon);
    if (!Number.isFinite(la) || la < -90 || la > 90) return setErr('Lintang harus angka antara −90 dan 90 (selatan negatif).');
    if (!Number.isFinite(lo) || lo < -180 || lo > 180) return setErr('Bujur harus angka antara −180 dan 180 (barat negatif).');
    setErr('');
    onSave({ name: name.trim() || 'Lokasi kustom', lat: +la.toFixed(4), lon: +lo.toFixed(4) });
  };

  return (
    <>
      <p className="picker-label">Pilih kota</p>
      <div className="preset-grid">
        {PRESET_LOCATIONS.map((p) => (
          <button key={p.name} className={initial?.name === p.name ? 'on' : ''} onClick={() => onSave(p)}>
            <MapPin /> {p.name}
          </button>
        ))}
      </div>
      <p className="picker-label">Atau masukkan koordinat</p>
      <div className="form-row">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nama tempat" aria-label="Nama tempat" />
      </div>
      <div className="form-row">
        <input
          value={lat}
          onChange={(e) => setLat(e.target.value)}
          placeholder="Lintang, mis. −6,2"
          inputMode="decimal"
          aria-label="Lintang"
        />
        <input
          value={lon}
          onChange={(e) => setLon(e.target.value)}
          placeholder="Bujur, mis. 106,8"
          inputMode="decimal"
          aria-label="Bujur"
        />
      </div>
      {err && (
        <p className="hint error" role="alert">
          {err}
        </p>
      )}
      <button className="wide" onClick={save}>
        Simpan koordinat
      </button>
    </>
  );
}
