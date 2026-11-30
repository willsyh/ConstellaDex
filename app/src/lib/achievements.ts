import {
  ArrowUpToLine,
  BookOpen,
  BowArrow,
  Compass,
  Contrast,
  Cross,
  Crown,
  Earth,
  GraduationCap,
  MoonStar,
  Orbit,
  Smartphone,
  Sparkles,
  Star,
  Sunrise,
  Telescope,
  Trophy,
  type LucideIcon,
} from 'lucide-react';
import type { Capture } from './db';
import { GALLERY, readGallery } from './gallery';
import { CONST_BY_ID, CONSTELLATIONS, ZODIAC } from './sky';

export interface Achievement {
  id: string;
  icon: LucideIcon;
  title: string;
  desc: string;
  /** progress [current, target] */
  progress: (caps: Capture[], ids: Set<string>) => [number, number];
}

const countIn = (ids: Set<string>, list: string[]) => list.filter((x) => ids.has(x)).length;
const north = CONSTELLATIONS.filter((c) => c.dec > 30).map((c) => c.id);
const south = CONSTELLATIONS.filter((c) => c.dec < -30).map((c) => c.id);
const major = CONSTELLATIONS.filter((c) => c.rank === 1).map((c) => c.id);
const localHour = (c: Capture) => new Date(c.takenAt).getHours();

export const ACHIEVEMENTS: Achievement[] = [
  {
    id: 'first',
    icon: Telescope,
    title: 'Cahaya Pertama',
    desc: 'Potret rasi bintang pertamamu',
    progress: (_, s) => [Math.min(s.size, 1), 1],
  },
  {
    id: 'c5',
    icon: Star,
    title: 'Pengamat Muda',
    desc: 'Koleksi 5 rasi berbeda',
    progress: (_, s) => [Math.min(s.size, 5), 5],
  },
  {
    id: 'c20',
    icon: Sparkles,
    title: 'Penjelajah Langit',
    desc: 'Koleksi 20 rasi berbeda',
    progress: (_, s) => [Math.min(s.size, 20), 20],
  },
  {
    id: 'c44',
    icon: Contrast,
    title: 'Separuh Langit',
    desc: 'Koleksi 44 rasi berbeda',
    progress: (_, s) => [Math.min(s.size, 44), 44],
  },
  {
    id: 'c88',
    icon: Trophy,
    title: 'Master ConstellaDex',
    desc: 'Koleksi seluruh 88 rasi IAU',
    progress: (_, s) => [s.size, 88],
  },
  {
    id: 'zodiac',
    icon: Orbit,
    title: 'Pemburu Zodiak',
    desc: 'Koleksi ke-12 rasi zodiak',
    progress: (_, s) => [countIn(s, ZODIAC), 12],
  },
  {
    id: 'major',
    icon: Crown,
    title: 'Bintang Utama',
    desc: 'Koleksi semua rasi besar & terang',
    progress: (_, s) => [countIn(s, major), major.length],
  },
  {
    id: 'cross',
    icon: Cross,
    title: 'Gubuk Penceng',
    desc: 'Potret Crux, penunjuk arah selatan',
    progress: (_, s) => [countIn(s, ['Cru']), 1],
  },
  {
    id: 'hunter',
    icon: BowArrow,
    title: 'Sang Pemburu',
    desc: 'Potret Orion & Scorpius — musuh abadi',
    progress: (_, s) => [countIn(s, ['Ori', 'Sco']), 2],
  },
  {
    id: 'north',
    icon: Compass,
    title: 'Langit Utara',
    desc: 'Koleksi 5 rasi di belahan utara (Dek > +30°)',
    progress: (_, s) => [Math.min(countIn(s, north), 5), 5],
  },
  {
    id: 'south',
    icon: Earth,
    title: 'Langit Selatan',
    desc: 'Koleksi 5 rasi di belahan selatan (Dek < −30°)',
    progress: (_, s) => [Math.min(countIn(s, south), 5), 5],
  },
  {
    id: 'owl',
    icon: MoonStar,
    title: 'Burung Hantu',
    desc: 'Memotret antara pukul 00.00–04.00',
    progress: (c) => [c.some((x) => localHour(x) < 4) ? 1 : 0, 1],
  },
  {
    id: 'ar',
    icon: Smartphone,
    title: 'Bidik Sempurna',
    desc: '10 potret dengan mode AR + kamera asli',
    progress: (c) => [Math.min(c.filter((x) => x.mode === 'ar' && x.source === 'camera').length, 10), 10],
  },
  {
    id: 'low',
    icon: Sunrise,
    title: 'Di Ujung Cakrawala',
    desc: 'Potret rasi yang tingginya < 15° dari horizon',
    progress: (c) => [c.some((x) => x.altitude < 15) ? 1 : 0, 1],
  },
  {
    id: 'zenith',
    icon: ArrowUpToLine,
    title: 'Tepat di Atas Kepala',
    desc: 'Potret rasi yang tingginya > 75°',
    progress: (c) => [c.some((x) => x.altitude > 75) ? 1 : 0, 1],
  },
  {
    id: 'learn10',
    icon: BookOpen,
    title: 'Kutu Buku Langit',
    desc: 'Pelajari 10 objek di Galeri Langit',
    progress: () => [Math.min(readGallery().size, 10), 10],
  },
  {
    id: 'learnall',
    icon: GraduationCap,
    title: 'Ensiklopedia Berjalan',
    desc: 'Pelajari semua objek di Galeri Langit',
    progress: () => [readGallery().size, GALLERY.length],
  },
];

export function evaluate(caps: Capture[]) {
  const ids = new Set(caps.map((c) => c.constId).filter((id) => CONST_BY_ID[id]));
  return ACHIEVEMENTS.map((a) => {
    const [cur, target] = a.progress(caps, ids);
    return { ...a, cur, target, done: cur >= target };
  });
}
