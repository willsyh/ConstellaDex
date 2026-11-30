# ConstellaDex 🌌

Aplikasi web (PWA-ready) untuk pecinta astronomi — gabungan ide dari Stellarium, Sky Map,
Star Walk 2 dan Sky Tonight, plus fitur **memotret rasi bintang dan mengoleksinya sebagai pencapaian**.

## Fitur

| Tab | Isi |
| --- | --- |
| 🌌 **Langit** | Peta langit real-time (4.086 bintang s/d mag 5.8, 88 rasi IAU, Matahari, Bulan, 7 planet). Geser/pinch untuk menjelajah, **mode AR** (kompas + giroskop HP), mesin waktu ±12 jam, pencarian objek + panah penunjuk target, info terbit/terbenam, mode malam merah. |
| 🌙 **Malam Ini** | Jam terbenam/terbit Matahari, jendela gelap astronomis, fase Bulan, indeks kegelapan langit, visibilitas planet, dan rasi terbaik malam ini (ditandai ✨ jika belum dikoleksi). |
| 📸 **Potret** | Kamera belakang + overlay langit AR. Arahkan lingkaran bidik ke rasi; aplikasi mengenali rasinya, dan rasi harus di atas horizon agar bisa dipotret. Foto disimpan dengan garis rasi + keterangan. Tanpa kamera tersedia mode simulasi. |
| 🏆 **Koleksi** | Progres x/88, 15 pencapaian (Cahaya Pertama, Pemburu Zodiak, Gubuk Penceng, Burung Hantu, Bidik Sempurna, …), galeri foto per rasi. |

Semua data tersimpan lokal di perangkat (IndexedDB) — tanpa server, tanpa akun.

## Menjalankan

```bash
cd app
npm install
npm run dev          # http://localhost:5173 (desktop)
npm run dev:phone    # HTTPS di jaringan lokal → buka https://<IP-PC>:5173 di HP
```

Kamera dan sensor arah di HP **hanya jalan lewat HTTPS**, jadi pakai `dev:phone` lalu terima
peringatan sertifikat self-signed di browser HP.

## Struktur

```
app/scripts/build-sky.mjs     # membuat src/data/sky.json dari data d3-celestial (npm run sky)
app/src/lib/sky.ts            # katalog, konversi RA/Dek → Alt/Az, proyeksi stereografis, deteksi rasi
app/src/lib/astro.ts          # posisi planet/Bulan/Matahari, fase, terbit/terbenam (astronomy-engine)
app/src/lib/orientation.ts    # sensor HP → arah kamera (mode AR)
app/src/lib/db.ts             # penyimpanan foto (IndexedDB)
app/src/lib/achievements.ts   # definisi pencapaian
app/src/components/SkyCanvas.tsx  # renderer langit (canvas)
app/src/pages/*               # 4 tab aplikasi
```

Data bintang & rasi: [d3-celestial](https://github.com/ofrohn/d3-celestial) (BSD-3-Clause, © Olaf Frohn).
Perhitungan astronomi: [astronomy-engine](https://github.com/cosinekitty/astronomy) (MIT).
