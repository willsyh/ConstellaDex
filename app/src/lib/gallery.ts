import credits from '../data/gallery-credits.json';
import type { PickTarget } from '../App';
import type { SkyObject } from '../components/SkyCanvas';
import { DSO_BY_ID } from './deepsky';
import { STARS } from './sky';

export type GalleryCategory = 'solar' | 'nebula' | 'galaxy' | 'cluster' | 'star';
/** What you need to see it: naked eye, binoculars, telescope. */
export type Gear = 'mata' | 'binokuler' | 'teleskop';

/** Where the object is in the sky, for "Cari di langit". */
type Where = { planet: string } | { dso: string } | { star: string };

export interface GalleryItem {
  id: string;
  name: string;
  /** short type line, e.g. "Planet raksasa gas" */
  type: string;
  category: GalleryCategory;
  where: Where;
  facts: [string, string][];
  /** paragraphs */
  about: string[];
  trivia: string;
  gear: Gear;
  observe: string;
}

export const CATEGORY_NAME: Record<GalleryCategory, string> = {
  solar: 'Tata Surya',
  nebula: 'Nebula',
  galaxy: 'Galaksi',
  cluster: 'Gugus Bintang',
  star: 'Bintang',
};
export const GEAR_NAME: Record<Gear, string> = {
  mata: 'Mata telanjang',
  binokuler: 'Binokuler',
  teleskop: 'Teleskop',
};

export const GALLERY: GalleryItem[] = [
  // ---------- Tata Surya ----------
  {
    id: 'sun',
    name: 'Matahari',
    type: 'Bintang induk Tata Surya',
    category: 'solar',
    where: { planet: 'Sun' },
    facts: [
      ['Jarak', '149,6 juta km (1 SA)'],
      ['Diameter', '1,39 juta km (109× Bumi)'],
      ['Suhu permukaan', '± 5.500 °C'],
      ['Usia', '± 4,6 miliar tahun'],
    ],
    about: [
      'Matahari adalah bintang katai kuning biasa — tetapi karena begitu dekat, ia menguasai seluruh Tata Surya. Massanya mencakup 99,8% massa seluruh Tata Surya.',
      'Di intinya, hidrogen dilebur menjadi helium pada suhu sekitar 15 juta °C. Energi dari reaksi fusi inilah yang akhirnya sampai ke Bumi sebagai cahaya dan panas.',
    ],
    trivia: 'Cahaya Matahari butuh sekitar 8 menit 20 detik untuk sampai ke Bumi. Jadi Matahari yang kamu lihat adalah Matahari 8 menit yang lalu.',
    gear: 'mata',
    observe: 'JANGAN pernah menatap Matahari langsung atau lewat binokuler/teleskop tanpa filter Matahari khusus — bisa menyebabkan kebutaan permanen.',
  },
  {
    id: 'moon',
    name: 'Bulan',
    type: 'Satelit alami Bumi',
    category: 'solar',
    where: { planet: 'Moon' },
    facts: [
      ['Jarak rata-rata', '384.400 km'],
      ['Diameter', '3.474 km (¼ Bumi)'],
      ['Gravitasi', '⅙ gravitasi Bumi'],
      ['Satu putaran fase', '29,5 hari'],
    ],
    about: [
      'Bulan kemungkinan besar terbentuk dari puing tabrakan raksasa antara Bumi muda dan sebuah benda seukuran Mars, sekitar 4,5 miliar tahun lalu.',
      'Bagian gelap yang tampak di permukaannya disebut "maria" (lautan) — sebenarnya dataran lava beku. Bagian terang adalah dataran tinggi yang penuh kawah.',
    ],
    trivia: 'Bulan selalu menghadapkan sisi yang sama ke Bumi karena waktu rotasinya sama dengan waktu revolusinya. Bulan juga menjauh dari Bumi sekitar 3,8 cm per tahun.',
    gear: 'mata',
    observe: 'Waktu terbaik mengamati kawah bukan saat purnama, melainkan di sekitar fase kuartal: bayangan di garis batas terang-gelap membuat kawah tampak timbul.',
  },
  {
    id: 'mercury',
    name: 'Merkurius',
    type: 'Planet terdalam',
    category: 'solar',
    where: { planet: 'Mercury' },
    facts: [
      ['Jarak dari Matahari', '58 juta km (0,39 SA)'],
      ['Diameter', '4.879 km'],
      ['Satu tahun', '88 hari'],
      ['Suhu', '−180 hingga 430 °C'],
    ],
    about: [
      'Merkurius adalah planet terkecil dan tercepat di Tata Surya. Hampir tanpa atmosfer, panas di siang hari langsung lepas ke angkasa saat malam.',
      'Permukaannya penuh kawah mirip Bulan, dan ia menyusut perlahan seiring inti besinya mendingin — meninggalkan tebing-tebing raksasa sepanjang ratusan kilometer.',
    ],
    trivia: 'Walau paling dekat dengan Matahari, Merkurius bukan planet terpanas — gelar itu milik Venus.',
    gear: 'mata',
    observe: 'Sulit dilihat karena selalu dekat Matahari. Cari rendah di ufuk barat setelah Matahari terbenam, atau di ufuk timur sebelum fajar, saat elongasinya terbesar.',
  },
  {
    id: 'venus',
    name: 'Venus',
    type: 'Planet kebumian',
    category: 'solar',
    where: { planet: 'Venus' },
    facts: [
      ['Jarak dari Matahari', '108 juta km (0,72 SA)'],
      ['Diameter', '12.104 km'],
      ['Suhu permukaan', '± 465 °C'],
      ['Satu hari', '243 hari Bumi'],
    ],
    about: [
      'Venus berukuran hampir sama dengan Bumi, tetapi atmosfernya yang tebal dari karbon dioksida memerangkap panas — efek rumah kaca yang kebablasan. Tekanan di permukaannya 90 kali tekanan di Bumi.',
      'Awan asam sulfat yang memantulkan cahaya Matahari membuat Venus menjadi benda paling terang di langit malam setelah Bulan. Di Indonesia dikenal sebagai Bintang Kejora atau Bintang Timur.',
    ],
    trivia: 'Venus berputar sangat lambat dan berlawanan arah. Satu hari di Venus (243 hari) lebih panjang daripada satu tahunnya (225 hari).',
    gear: 'mata',
    observe: 'Mudah sekali: titik putih sangat terang di barat setelah senja atau di timur sebelum fajar. Dengan teleskop kecil, kamu bisa melihat fasenya seperti Bulan sabit.',
  },
  {
    id: 'mars',
    name: 'Mars',
    type: 'Planet merah',
    category: 'solar',
    where: { planet: 'Mars' },
    facts: [
      ['Jarak dari Matahari', '228 juta km (1,52 SA)'],
      ['Diameter', '6.779 km'],
      ['Satu hari', '24 jam 37 menit'],
      ['Satelit', 'Phobos & Deimos'],
    ],
    about: [
      'Warna merah Mars berasal dari debu besi oksida — karat — yang menutupi permukaannya. Ia punya musim, tudung es di kutub, dan badai debu yang kadang menyelimuti seluruh planet.',
      'Mars adalah rumah bagi Olympus Mons, gunung berapi tertinggi yang diketahui di Tata Surya, setinggi sekitar 22 km — hampir tiga kali Gunung Everest.',
    ],
    trivia: 'Dulu Mars punya air cair yang mengalir. Robot penjelajah seperti Curiosity dan Perseverance masih mencari jejak kehidupan mikroba purba di sana.',
    gear: 'mata',
    observe: 'Tampak sebagai "bintang" jingga kemerahan yang tidak berkelip. Paling terang saat oposisi (sekitar setiap 26 bulan), ketika Bumi berada di antara Mars dan Matahari.',
  },
  {
    id: 'jupiter',
    name: 'Jupiter',
    type: 'Planet raksasa gas',
    category: 'solar',
    where: { planet: 'Jupiter' },
    facts: [
      ['Jarak dari Matahari', '778 juta km (5,2 SA)'],
      ['Diameter', '139.820 km (11× Bumi)'],
      ['Satu hari', '± 10 jam'],
      ['Satu tahun', '11,9 tahun'],
    ],
    about: [
      'Jupiter adalah planet terbesar — semua planet lain bisa dimasukkan ke dalamnya. Ia sebagian besar tersusun dari hidrogen dan helium, seperti bintang yang tidak sempat menyala.',
      'Pita-pita berwarna di permukaannya adalah awan yang ditarik angin kencang. Bintik Merah Raksasa adalah badai yang telah berlangsung setidaknya ratusan tahun dan lebih lebar dari Bumi.',
    ],
    trivia: 'Rotasi Jupiter yang sangat cepat (± 10 jam) membuatnya tampak sedikit gepeng di kutub-kutubnya.',
    gear: 'binokuler',
    observe: 'Terlihat jelas dengan mata telanjang. Dengan binokuler yang dipegang stabil, kamu bisa melihat hingga empat bulan Galileo (Io, Europa, Ganimede, Kalisto) berjajar di sampingnya.',
  },
  {
    id: 'saturn',
    name: 'Saturnus',
    type: 'Planet bercincin',
    category: 'solar',
    where: { planet: 'Saturn' },
    facts: [
      ['Jarak dari Matahari', '1,43 miliar km (9,5 SA)'],
      ['Diameter', '116.460 km'],
      ['Satu tahun', '29,5 tahun'],
      ['Satelit terbesar', 'Titan'],
    ],
    about: [
      'Cincin Saturnus terbentang ratusan ribu kilometer, tetapi umumnya hanya setebal sekitar 10 meter hingga 1 kilometer. Cincin itu tersusun dari bongkahan es dan batuan, dari sebesar butir debu hingga sebesar rumah.',
      'Titan, satelit terbesarnya, punya atmosfer tebal dan danau metana cair — satu-satunya tempat selain Bumi yang diketahui memiliki cairan stabil di permukaannya.',
    ],
    trivia: 'Massa jenis Saturnus lebih kecil daripada air. Kalau ada bak mandi yang cukup besar, Saturnus akan mengapung!',
    gear: 'teleskop',
    observe: 'Tampak seperti bintang kekuningan dengan mata telanjang. Teleskop kecil dengan perbesaran sekitar 25× sudah cukup untuk melihat cincinnya — pemandangan yang tak terlupakan.',
  },
  {
    id: 'uranus',
    name: 'Uranus',
    type: 'Planet raksasa es',
    category: 'solar',
    where: { planet: 'Uranus' },
    facts: [
      ['Jarak dari Matahari', '2,87 miliar km (19,2 SA)'],
      ['Diameter', '50.724 km'],
      ['Kemiringan poros', '± 98°'],
      ['Ditemukan', '1781, William Herschel'],
    ],
    about: [
      'Uranus berputar dengan poros yang hampir rebah, sehingga ia seolah menggelinding mengelilingi Matahari. Akibatnya, tiap kutub mengalami siang terus-menerus selama sekitar 42 tahun, lalu malam selama 42 tahun.',
      'Warna biru kehijauannya berasal dari gas metana di atmosfer yang menyerap cahaya merah.',
    ],
    trivia: 'Uranus adalah planet pertama yang ditemukan dengan teleskop. Sebelumnya, orang hanya mengenal planet yang terlihat dengan mata telanjang.',
    gear: 'binokuler',
    observe: 'Tepat di batas penglihatan mata (magnitudo ± 5,7). Dengan binokuler dan peta, ia tampak seperti bintang kecil berwarna kehijauan.',
  },
  {
    id: 'neptune',
    name: 'Neptunus',
    type: 'Planet raksasa es',
    category: 'solar',
    where: { planet: 'Neptune' },
    facts: [
      ['Jarak dari Matahari', '4,5 miliar km (30 SA)'],
      ['Diameter', '49.244 km'],
      ['Satu tahun', '165 tahun'],
      ['Angin tercepat', '± 2.100 km/jam'],
    ],
    about: [
      'Neptunus adalah planet terjauh dari Matahari. Satu-satunya wahana yang pernah mengunjunginya adalah Voyager 2 pada tahun 1989 — foto di atas berasal dari kunjungan itu.',
      'Meski sangat jauh dari Matahari, Neptunus memiliki angin terkencang di Tata Surya, jauh lebih cepat daripada badai terkuat di Bumi.',
    ],
    trivia: 'Neptunus ditemukan lewat matematika: astronom memperhitungkan posisinya dari gangguan pada orbit Uranus, lalu menemukannya di dekat titik yang diramalkan pada 1846.',
    gear: 'teleskop',
    observe: 'Tidak terlihat dengan mata telanjang (magnitudo ± 7,8). Butuh binokuler besar atau teleskop dan peta bintang yang teliti — tampak sebagai titik kebiruan.',
  },

  // ---------- Nebula ----------
  {
    id: 'm42',
    name: 'Nebula Orion',
    type: 'Nebula pembentuk bintang · M42',
    category: 'nebula',
    where: { dso: 'M42' },
    facts: [
      ['Jarak', '± 1.340 tahun cahaya'],
      ['Lebar', '± 24 tahun cahaya'],
      ['Rasi', 'Orion'],
      ['Magnitudo', '4,0'],
    ],
    about: [
      'Nebula Orion adalah "pabrik bintang" besar terdekat dengan Bumi. Di dalam awan gas dan debu ini, ribuan bintang baru sedang terbentuk, sebagian dikelilingi piringan cikal-bakal planet.',
      'Cahayanya berasal dari gas hidrogen yang dipanaskan oleh sekelompok bintang muda yang sangat panas di pusatnya, yang dikenal sebagai Trapezium.',
    ],
    trivia: 'Foto Hubble ini adalah salah satu gambar astronomi paling tajam yang pernah dibuat — mosaik dari ratusan bidikan terpisah.',
    gear: 'mata',
    observe: 'Cari tiga bintang sejajar Sabuk Orion, lalu "pedang" yang menggantung di dekatnya. Bintang tengah pedang yang tampak kabur itulah M42. Paling bagus Desember–Maret.',
  },
  {
    id: 'm1',
    name: 'Nebula Kepiting',
    type: 'Sisa supernova · M1',
    category: 'nebula',
    where: { dso: 'M1' },
    facts: [
      ['Jarak', '± 6.500 tahun cahaya'],
      ['Ledakan teramati', 'Tahun 1054'],
      ['Rasi', 'Taurus'],
      ['Pusat', 'Pulsar (bintang neutron)'],
    ],
    about: [
      'Nebula Kepiting adalah puing dari bintang yang meledak sebagai supernova. Astronom Tiongkok mencatat "bintang tamu" yang muncul di tahun 1054 dan cukup terang untuk terlihat di siang hari selama berminggu-minggu.',
      'Di pusatnya tersisa sebuah pulsar — bintang neutron seukuran kota yang berputar sekitar 30 kali per detik, memancarkan berkas radiasi seperti mercusuar.',
    ],
    trivia: 'M1 adalah objek pertama dalam katalog Charles Messier. Ia membuat katalog itu agar tidak keliru mengira objek kabur seperti ini sebagai komet.',
    gear: 'teleskop',
    observe: 'Terletak dekat ujung "tanduk" Taurus (bintang Zeta Tauri). Dengan teleskop kecil tampak sebagai bercak kabur lonjong; detail filamennya hanya muncul di foto.',
  },
  {
    id: 'm16',
    name: 'Pilar Penciptaan',
    type: 'Bagian Nebula Elang · M16',
    category: 'nebula',
    where: { dso: 'M16' },
    facts: [
      ['Jarak', '± 5.700 tahun cahaya'],
      ['Tinggi pilar terbesar', '± 4 tahun cahaya'],
      ['Rasi', 'Serpens'],
      ['Foto Hubble', '1995'],
    ],
    about: [
      'Tiga pilar raksasa dari gas dingin dan debu ini berada di dalam Nebula Elang. Di ujung-ujungnya, gas memadat dan melahirkan bintang-bintang baru.',
      'Sinar ultraviolet dari bintang-bintang muda di sekitarnya perlahan mengikis pilar-pilar ini — seperti pahatan angin pada batu di gurun.',
    ],
    trivia: 'Foto Hubble tahun 1995 ini menjadi salah satu foto ruang angkasa paling terkenal sepanjang masa. Bentuk tangga di pojoknya berasal dari susunan kamera Hubble saat itu.',
    gear: 'teleskop',
    observe: 'Gugus bintang dan kabut Nebula Elang terlihat dengan binokuler di langit gelap, tetapi pilarnya hanya tampak dalam foto. Paling tinggi di langit Indonesia Juni–September.',
  },
  {
    id: 'm57',
    name: 'Nebula Cincin',
    type: 'Nebula planeter · M57',
    category: 'nebula',
    where: { dso: 'M57' },
    facts: [
      ['Jarak', '± 2.500 tahun cahaya'],
      ['Rasi', 'Lyra'],
      ['Usia', '± 4.000 tahun'],
      ['Magnitudo', '8,8'],
    ],
    about: [
      'Nebula Cincin adalah lapisan luar sebuah bintang mirip Matahari yang terlempar di akhir hidupnya. Bintang inti yang tersisa — katai putih — menerangi gas itu dari tengah.',
      'Meski namanya "nebula planeter", ia tidak ada hubungannya dengan planet. Nama itu muncul karena di teleskop zaman dulu bentuknya bulat seperti cakram planet.',
    ],
    trivia: 'Inilah kira-kira nasib Matahari kita sekitar 5 miliar tahun lagi: mengembang menjadi raksasa merah, lalu melepaskan lapisan luarnya menjadi nebula seperti ini.',
    gear: 'teleskop',
    observe: 'Terletak di antara dua bintang bawah rasi Lyra, dekat Vega. Teleskop kecil menampilkan cincin kecil seperti donat asap. Dari Indonesia, cari di langit utara Juni–Oktober.',
  },
  {
    id: 'm8',
    name: 'Nebula Laguna',
    type: 'Nebula pembentuk bintang · M8',
    category: 'nebula',
    where: { dso: 'M8' },
    facts: [
      ['Jarak', '± 4.100 tahun cahaya'],
      ['Lebar', '± 110 tahun cahaya'],
      ['Rasi', 'Sagitarius'],
      ['Magnitudo', '6,0'],
    ],
    about: [
      'Nebula Laguna adalah awan gas raksasa yang berpendar merah muda karena hidrogen yang tereksitasi oleh bintang-bintang muda yang panas.',
      'Sebuah lajur debu gelap membelah nebula ini — bentuk "laguna" yang memberi namanya. Di dalamnya terdapat gumpalan-gumpalan gelap kecil tempat bintang sedang lahir.',
    ],
    trivia: 'Di langit, Nebula Laguna tampak sekitar tiga kali lebih lebar daripada Bulan purnama.',
    gear: 'binokuler',
    observe: 'Di langit gelap, terlihat dengan mata telanjang sebagai bercak kabur di atas "teko" Sagitarius. Di Indonesia, ia melintas tinggi di atas kepala Juni–Agustus.',
  },
  {
    id: 'carina',
    name: 'Nebula Carina',
    type: 'Nebula raksasa · NGC 3372',
    category: 'nebula',
    where: { dso: 'NGC 3372' },
    facts: [
      ['Jarak', '± 7.500 tahun cahaya'],
      ['Lebar', '± 300 tahun cahaya'],
      ['Rasi', 'Carina'],
      ['Bintang terkenal', 'Eta Carinae'],
    ],
    about: [
      'Nebula Carina empat kali lebih besar dan lebih terang daripada Nebula Orion, tetapi kurang terkenal karena hanya terlihat baik dari belahan Bumi selatan.',
      'Di dalamnya terdapat Eta Carinae, sistem bintang raksasa yang sangat tidak stabil. Pada 1843 ia meletus hebat dan sempat menjadi bintang terterang kedua di langit.',
    ],
    trivia: 'Indonesia termasuk tempat yang beruntung: dari sini Nebula Carina bisa dilihat, sementara dari sebagian besar Eropa dan Amerika Utara ia tak pernah terbit.',
    gear: 'mata',
    observe: 'Di langit gelap terlihat dengan mata telanjang sebagai bercak terang di Bima Sakti selatan, dekat Salib Selatan. Paling bagus Februari–Mei.',
  },

  // ---------- Galaksi ----------
  {
    id: 'm31',
    name: 'Galaksi Andromeda',
    type: 'Galaksi spiral · M31',
    category: 'galaxy',
    where: { dso: 'M31' },
    facts: [
      ['Jarak', '± 2,5 juta tahun cahaya'],
      ['Diameter', '± 220.000 tahun cahaya'],
      ['Jumlah bintang', '± 1 triliun'],
      ['Rasi', 'Andromeda'],
    ],
    about: [
      'Andromeda adalah galaksi spiral besar terdekat dengan Bima Sakti dan anggota terbesar Grup Lokal, kumpulan galaksi tempat kita berada.',
      'Andromeda dan Bima Sakti sedang saling mendekat. Dalam sekitar 4–5 miliar tahun keduanya akan bertabrakan dan perlahan menyatu menjadi satu galaksi elips raksasa.',
    ],
    trivia: 'Cahaya Andromeda yang sampai ke matamu malam ini berangkat sekitar 2,5 juta tahun lalu — saat nenek moyang manusia baru mulai membuat alat batu.',
    gear: 'mata',
    observe: 'Di langit gelap terlihat sebagai bercak kabur lonjong. Dari Indonesia, ia rendah di langit utara — paling tinggi sekitar Oktober–Desember pukul 21.00.',
  },
  {
    id: 'm51',
    name: 'Galaksi Pusaran Air',
    type: 'Galaksi spiral berinteraksi · M51',
    category: 'galaxy',
    where: { dso: 'M51' },
    facts: [
      ['Jarak', '± 30 juta tahun cahaya'],
      ['Diameter', '± 76.000 tahun cahaya'],
      ['Rasi', 'Canes Venatici'],
      ['Pendamping', 'NGC 5195'],
    ],
    about: [
      'M51 adalah contoh klasik galaksi spiral yang dilihat tepat dari atas. Lengan-lengan spiralnya dipenuhi gugus bintang biru muda dan nebula merah muda.',
      'Galaksi kecil di ujung salah satu lengannya, NGC 5195, sedang berpapasan dengan M51. Tarikan gravitasinya membantu membentuk lengan spiral yang begitu jelas.',
    ],
    trivia: 'M51 adalah galaksi pertama yang diketahui berbentuk spiral, diamati oleh Lord Rosse pada 1845 dengan teleskop raksasa buatannya sendiri.',
    gear: 'teleskop',
    observe: 'Dekat ujung "pegangan" Biduk (Beruang Besar). Dari Indonesia cukup rendah di utara; teleskop kecil menampilkan dua inti kabur, spiralnya butuh langit sangat gelap. Terbaik Maret–Juni.',
  },
  {
    id: 'm104',
    name: 'Galaksi Sombrero',
    type: 'Galaksi spiral · M104',
    category: 'galaxy',
    where: { dso: 'M104' },
    facts: [
      ['Jarak', '± 31 juta tahun cahaya'],
      ['Diameter', '± 50.000 tahun cahaya'],
      ['Rasi', 'Virgo'],
      ['Lubang hitam pusat', '± 1 miliar massa Matahari'],
    ],
    about: [
      'Kita melihat Galaksi Sombrero hampir dari samping. Lajur debu gelap yang melintang di tepinya dan tonjolan pusat yang terang membuatnya mirip topi sombrero Meksiko.',
      'Di pusatnya bersembunyi lubang hitam supermasif dengan massa sekitar satu miliar kali Matahari — salah satu yang terbesar di galaksi-galaksi terdekat.',
    ],
    trivia: 'Tonjolan pusat Sombrero sangat besar dan kaya gugus bola — diperkirakan ia punya hampir 2.000 gugus bola, sepuluh kali lebih banyak dari Bima Sakti.',
    gear: 'teleskop',
    observe: 'Terletak di perbatasan Virgo dan Corvus, mudah dicapai dari Indonesia karena dekat ekuator langit. Teleskop kecil menampilkan lonjong terang; lajur debunya butuh teleskop lebih besar. Terbaik April–Juni.',
  },
  {
    id: 'lmc',
    name: 'Awan Magellan Besar',
    type: 'Galaksi satelit Bima Sakti',
    category: 'galaxy',
    where: { dso: 'PGC 17223' },
    facts: [
      ['Jarak', '± 160.000 tahun cahaya'],
      ['Diameter', '± 14.000 tahun cahaya'],
      ['Rasi', 'Dorado & Mensa'],
      ['Supernova terkenal', 'SN 1987A'],
    ],
    about: [
      'Awan Magellan Besar adalah galaksi kecil yang mengorbit Bima Sakti. Di langit selatan ia tampak seperti potongan Bima Sakti yang terlepas.',
      'Di dalamnya terdapat Nebula Tarantula, daerah pembentukan bintang paling aktif di Grup Lokal. Pada 1987, sebuah bintang di sana meledak sebagai supernova terdekat yang teramati sejak teleskop ditemukan.',
    ],
    trivia: 'Namanya berasal dari pelayaran Ferdinand Magellan, tetapi pelaut dan masyarakat di belahan selatan sudah mengenalnya ribuan tahun sebelumnya.',
    gear: 'mata',
    observe: 'Terlihat dengan mata telanjang sebagai awan samar di langit selatan, jauh dari polusi cahaya. Dari Indonesia posisinya rendah; makin ke selatan (NTT, Papua bagian selatan) makin tinggi. Terbaik Desember–Februari.',
  },
  {
    id: 'milkyway',
    name: 'Bima Sakti',
    type: 'Galaksi rumah kita',
    category: 'galaxy',
    where: { dso: 'GC' },
    facts: [
      ['Diameter', '± 100.000 tahun cahaya'],
      ['Jumlah bintang', '100–400 miliar'],
      ['Jarak Matahari ke pusat', '± 26.000 tahun cahaya'],
      ['Lubang hitam pusat', 'Sagittarius A*'],
    ],
    about: [
      'Pita cahaya samar yang membentang di langit gelap adalah galaksi kita sendiri, dilihat dari dalam. Cahayanya berasal dari miliaran bintang yang terlalu jauh untuk terlihat satu per satu.',
      'Bagian paling terang dan tebal mengarah ke rasi Sagitarius, yaitu ke pusat galaksi. Di sana bersembunyi Sagittarius A*, lubang hitam bermassa sekitar 4 juta kali Matahari.',
    ],
    trivia: 'Matahari membutuhkan sekitar 230 juta tahun untuk sekali mengelilingi pusat Bima Sakti. Terakhir kali Matahari berada di posisi ini, dinosaurus baru mulai muncul.',
    gear: 'mata',
    observe: 'Butuh langit benar-benar gelap, jauh dari lampu kota dan tanpa Bulan. Dari Indonesia, inti Bima Sakti paling megah sekitar Mei–Agustus, melintang tinggi di langit selatan.',
  },

  // ---------- Gugus ----------
  {
    id: 'm45',
    name: 'Pleiades',
    type: 'Gugus bintang terbuka · M45',
    category: 'cluster',
    where: { dso: 'M45' },
    facts: [
      ['Jarak', '± 444 tahun cahaya'],
      ['Usia', '± 100 juta tahun'],
      ['Jumlah anggota', '± 1.000 bintang'],
      ['Rasi', 'Taurus'],
    ],
    about: [
      'Pleiades adalah kelompok bintang muda dan panas yang lahir dari awan yang sama. Di Indonesia dikenal sebagai Bintang Tujuh, dan sejak dulu dipakai petani di berbagai daerah Nusantara sebagai penanda musim tanam.',
      'Kabut biru di foto adalah awan debu yang kebetulan sedang dilewati gugus ini, memantulkan cahaya biru dari bintang-bintangnya.',
    ],
    trivia: 'Banyak budaya di dunia menyebutnya "tujuh saudari", padahal kebanyakan orang hanya bisa melihat enam bintang dengan mata telanjang.',
    gear: 'mata',
    observe: 'Mudah: gerombolan kecil bintang biru di Taurus, di "atas" Aldebaran. Paling indah dengan binokuler. Terbaik November–Februari.',
  },
  {
    id: 'omegacen',
    name: 'Omega Centauri',
    type: 'Gugus bola · NGC 5139',
    category: 'cluster',
    where: { dso: 'NGC 5139' },
    facts: [
      ['Jarak', '± 17.000 tahun cahaya'],
      ['Jumlah bintang', '± 10 juta'],
      ['Diameter', '± 150 tahun cahaya'],
      ['Rasi', 'Centaurus'],
    ],
    about: [
      'Omega Centauri adalah gugus bola terbesar dan paling terang di Bima Sakti — bola rapat berisi sekitar sepuluh juta bintang tua.',
      'Bintang-bintangnya punya usia dan komposisi yang beragam, berbeda dari gugus bola biasa. Banyak astronom menduga ia sebenarnya inti sebuah galaksi kerdil yang ditelan Bima Sakti.',
    ],
    trivia: 'Karena tampak seperti bintang biasa dengan mata telanjang, Ptolemeus mencatatnya sebagai bintang hampir 2.000 tahun lalu — baru pada 1677 Edmond Halley menyadari bahwa ia adalah gugus.',
    gear: 'mata',
    observe: 'Terlihat dengan mata telanjang sebagai "bintang" kabur di Centaurus, di atas Salib Selatan. Indonesia lokasi yang bagus untuk melihatnya. Terbaik Maret–Juli.',
  },
  {
    id: 'm13',
    name: 'Gugus Besar Hercules',
    type: 'Gugus bola · M13',
    category: 'cluster',
    where: { dso: 'M13' },
    facts: [
      ['Jarak', '± 22.000 tahun cahaya'],
      ['Jumlah bintang', '± 300.000'],
      ['Usia', '± 12 miliar tahun'],
      ['Rasi', 'Hercules'],
    ],
    about: [
      'M13 adalah gugus bola paling terkenal di langit utara: ratusan ribu bintang tua yang terikat gravitasi dalam bola berdiameter sekitar 145 tahun cahaya.',
      'Bintang-bintangnya termasuk yang tertua di Bima Sakti — terbentuk tak lama setelah galaksi kita lahir.',
    ],
    trivia: 'Pada 1974, teleskop radio Arecibo mengirim pesan bergambar ke arah M13. Pesan itu baru akan tiba sekitar 22.000 tahun lagi.',
    gear: 'binokuler',
    observe: 'Di sisi "Batu Kunci" Hercules. Binokuler menampilkannya sebagai bola kabur; teleskop 15 cm mulai memecahnya menjadi bintang. Dari Indonesia, cari di langit utara Mei–Agustus.',
  },

  // ---------- Bintang ----------
  {
    id: 'betelgeuse',
    name: 'Betelgeuse',
    type: 'Bintang maharaksasa merah',
    category: 'star',
    where: { star: 'Betelgeuse' },
    facts: [
      ['Jarak', '± 550 tahun cahaya'],
      ['Jari-jari', '± 750× Matahari'],
      ['Rasi', 'Orion'],
      ['Magnitudo', '± 0,5 (berubah-ubah)'],
    ],
    about: [
      'Betelgeuse adalah salah satu bintang terbesar yang bisa dilihat dengan mata telanjang. Jika diletakkan di posisi Matahari, permukaannya akan melewati orbit Mars.',
      'Foto ini diambil teleskop radio ALMA dan merupakan salah satu dari sedikit gambar yang memperlihatkan permukaan bintang lain sebagai cakram, bukan sekadar titik.',
    ],
    trivia: 'Akhir 2019 hingga awal 2020, Betelgeuse meredup drastis ("Great Dimming") karena awan debu yang dilepaskannya. Suatu hari — mungkin dalam 100.000 tahun — ia akan meledak sebagai supernova.',
    gear: 'mata',
    observe: 'Bintang jingga kemerahan di "bahu" Orion, berseberangan dengan Rigel yang biru. Bandingkan warna keduanya. Terbaik Desember–April.',
  },
  {
    id: 'sirius',
    name: 'Sirius',
    type: 'Bintang paling terang di langit malam',
    category: 'star',
    where: { star: 'Sirius' },
    facts: [
      ['Jarak', '8,6 tahun cahaya'],
      ['Magnitudo', '−1,46'],
      ['Rasi', 'Canis Major'],
      ['Pendamping', 'Sirius B (katai putih)'],
    ],
    about: [
      'Sirius tampak paling terang bukan karena paling besar, melainkan karena dekat: hanya 8,6 tahun cahaya. Ia sekitar dua kali lebih masif dan 25 kali lebih terang daripada Matahari.',
      'Titik kecil di kiri bawah foto Hubble ini adalah Sirius B, katai putih seukuran Bumi tetapi bermassa hampir sama dengan Matahari — sisa bintang yang sudah mati.',
    ],
    trivia: 'Di Mesir kuno, terbitnya Sirius tepat sebelum fajar menandai datangnya banjir tahunan Sungai Nil, dasar kalender pertanian mereka.',
    gear: 'mata',
    observe: 'Tak mungkin terlewat: bintang putih kebiruan paling terang, mengikuti Orion. Saat rendah di ufuk, ia berkelip warna-warni karena turbulensi atmosfer. Terbaik Desember–April.',
  },
];

export const GALLERY_BY_ID = Object.fromEntries(GALLERY.map((g) => [g.id, g]));

export const galleryImage = (id: string, thumb = false) => `gallery/${id}${thumb ? '-t' : ''}.webp`;
export const galleryCredit = (id: string) => (credits as Record<string, { author: string; license: string; source: string }>)[id];

/** Target for "Cari di langit". */
export function galleryTarget(g: GalleryItem): PickTarget | null {
  const w = g.where;
  if ('planet' in w) return { planet: w.planet, name: g.name };
  if ('dso' in w) {
    const d = DSO_BY_ID[w.dso];
    return d ? { kind: 'dso', name: d.name, ra: d.ra, dec: d.dec, mag: d.mag, refId: d.id } : null;
  }
  const s = STARS.find((x) => x[4] === w.star);
  return s ? { kind: 'star', name: w.star, ra: s[0], dec: s[1], mag: s[2] } : null;
}

/** The gallery entry for a sky object, if it has one (so the info card can link to it). */
export function galleryFor(o: SkyObject): GalleryItem | undefined {
  return GALLERY.find((g) => {
    const w = g.where;
    if ('dso' in w) return o.kind === 'dso' && o.refId === w.dso;
    if ('star' in w) return o.kind === 'star' && o.name === w.star;
    return (o.kind === 'planet' || o.kind === 'moon' || o.kind === 'sun') && o.name === g.name;
  });
}

// ---------- reading progress ----------
const KEY = 'galleryRead';
export function readGallery(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(KEY) ?? '[]') as string[]);
  } catch {
    return new Set();
  }
}
export function markGalleryRead(id: string) {
  const s = readGallery();
  if (s.has(id)) return s;
  s.add(id);
  localStorage.setItem(KEY, JSON.stringify([...s]));
  return s;
}
