import { useState } from 'react';
import { ChevronLeft, LocateFixed, MapPin } from 'lucide-react';
import type { Loc } from '../lib/astro';
import { ManualLocation, useDeviceLocation } from './LocationPicker';

/**
 * First-run step: the sky depends on where you stand, so ask before showing it.
 * Either the device's location or one the user picks.
 */
export default function LocationOnboarding({ onDone }: { onDone: (l: Loc) => void }) {
  const [manual, setManual] = useState(false);
  const { gps, locate } = useDeviceLocation(onDone);

  return (
    <div className="onboard" role="dialog" aria-label="Atur lokasi pengamatan">
      <div className="onboard-inner">
        {!manual ? (
          <>
            <img src="logo.png" alt="" className="onboard-logo" />
            <h1>Di mana kamu melihat langit?</h1>
            <p className="muted">
              Posisi bintang, planet, dan rasi bergantung pada lokasimu. ConstellaDex memakainya untuk menghitung langit
              yang benar-benar terlihat dari tempatmu.
            </p>

            <button className="onboard-option primary" onClick={locate} disabled={gps.s === 'locating'}>
              <LocateFixed />
              <span>
                <b>{gps.s === 'locating' ? 'Mencari lokasi…' : 'Gunakan lokasi perangkat'}</b>
                <small>Paling akurat — memakai GPS HP-mu</small>
              </span>
            </button>
            {gps.s === 'error' && (
              <p className="hint error" role="alert">
                {gps.msg}
              </p>
            )}

            <button className="onboard-option" onClick={() => setManual(true)}>
              <MapPin />
              <span>
                <b>Atur lokasi sendiri</b>
                <small>Pilih kota atau masukkan koordinat</small>
              </span>
            </button>

            <p className="onboard-note">
              Lokasi hanya disimpan di perangkat ini dan bisa diubah kapan saja lewat tombol lokasi di layar Langit.
            </p>
          </>
        ) : (
          <>
            <button className="link onboard-back" onClick={() => setManual(false)}>
              <ChevronLeft /> Kembali
            </button>
            <h1>Atur lokasi sendiri</h1>
            <p className="muted">Pilih kota terdekat, atau masukkan lintang dan bujur tempat pengamatanmu.</p>
            <ManualLocation onSave={onDone} />
          </>
        )}
      </div>
    </div>
  );
}
