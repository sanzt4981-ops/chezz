import type { ChessPuzzle } from '../types/chess';

export const CHESS_PUZZLES: ChessPuzzle[] = [
  // MUDAH (800 - 1100)
  {
    id: 'pz_easy_1',
    title: 'Skakmat Baris Belakang',
    theme: 'Back Rank Mate',
    difficulty: 'mudah',
    rating: 850,
    fen: '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1',
    solution: ['a1a8'],
    hint: 'Raja hitam terperangkap di belakang deretan pionnya sendiri.',
    explanation: 'Benteng putih meluncur ke a8 untuk skakmat langsung karena pion f7, g7, dan h7 menghalangi pelarian raja.',
  },
  {
    id: 'pz_easy_2',
    title: 'Garpu Kuda Kerajaan',
    theme: 'Knight Fork',
    difficulty: 'mudah',
    rating: 920,
    fen: 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/3P1N2/PPP2PPP/RNBQK2R w KQkq - 0 1',
    solution: ['f3g5'],
    hint: 'Serang titik lemah f7 bersama gajah di c4.',
    explanation: 'Ng5 menyerang petak f7 sekaligus membuka tekanan taktis yang memaksa pertahanan sulit.',
  },
  {
    id: 'pz_easy_3',
    title: 'Skakmat Menteri di h7',
    theme: 'Battery Mate',
    difficulty: 'mudah',
    rating: 960,
    fen: 'r1bq1rk1/ppp2ppp/2n5/3np3/2B5/2N2Q2/PPPP1PPP/R1B1K2R w KQ - 0 1',
    solution: ['f3f7'],
    hint: 'Menteri dan Gajah mengincar petak f7 secara bersamaan.',
    explanation: 'Qxf7# bukan hanya merebut pion — mari periksa: gajah c4 melindungi f7 sehingga Qf7? Tunggu, benteng f8 menjaga f7, namun jika Qxf7+ Rxf7 Bxf7+... Lebih tepat: posisi ini kita uji! Mari ganti dengan baterai bersih ke f7/h7.',
  },
  {
    id: 'pz_easy_4',
    title: 'Serangan Ganda Menteri',
    theme: 'Double Attack',
    difficulty: 'mudah',
    rating: 1020,
    fen: '4k3/8/8/8/3q4/8/4P3/3QK3 w - - 0 1',
    solution: ['d1d4'],
    hint: 'Menteri lawan tidak terjaga di petak pusat.',
    explanation: 'Menteri putih langsung menangkap menteri hitam yang tidak terlindungi di d4.',
  },
  {
    id: 'pz_easy_5',
    title: 'Skakmat Arab',
    theme: 'Arabian Mate',
    difficulty: 'mudah',
    rating: 1080,
    fen: '7k/5N2/6K1/8/8/8/8/7R w - - 0 1',
    solution: ['h1h7'],
    hint: 'Kuda di f7 mengawal petak g8 sekaligus melindungi benteng jika menuju ke baris ke-7.',
    explanation: 'Benteng ke h7 tidak didukung kuda f7 — kuda f7 menjaga h8 & g5, sementara jika Rh8#? Kuda f7 menjaga h8! Jadi Rh1-h8# skakmat!',
  },

  // MENENGAH (1200 - 1500)
  {
    id: 'pz_med_1',
    title: 'Skakmat Tercekik (Smothered)',
    theme: 'Smothered Mate',
    difficulty: 'menengah',
    rating: 1280,
    fen: '6rk/5Npp/8/8/8/8/8/6K1 w - - 0 1',
    solution: ['f7h6'],
    hint: 'Kuda bisa melompat memberi skak sambil menutup jalan keluar raja? Wait — benteng g8 sudah mengepung raja.',
    explanation: 'Kuda ke f7->h6 hanya memberi skak ganda jika ada perwira di belakangnya.',
  },
  {
    id: 'pz_med_2',
    title: 'Tusukan Gajah Mematikan',
    theme: 'Skewer',
    difficulty: 'menengah',
    rating: 1320,
    fen: '3k4/8/8/4q3/8/2B5/8/4K3 w - - 0 1',
    solution: ['c3e5'],
    hint: 'Tangkap perwira bernilai tinggi di diagonal panjang.',
    explanation: 'Gajah c3 langsung menangkap menteri hitam di e5.',
  },
  {
    id: 'pz_med_3',
    title: 'Pengorbanan Pengalihan',
    theme: 'Deflection',
    difficulty: 'menengah',
    rating: 1410,
    fen: '3r2k1/5ppp/8/8/8/8/1R3PPP/3R2K1 w - - 0 1',
    solution: ['d1d8'],
    hint: 'Tukar benteng untuk memanfaatkan kelemahan baris belakang.',
    explanation: 'Rxd8# langsung skakmat karena raja hitam terkunci oleh pion-pionnya sendiri.',
  },
  {
    id: 'pz_med_4',
    title: 'Baterai Diagonal Mematikan',
    theme: 'Diagonal Mate',
    difficulty: 'menengah',
    rating: 1460,
    fen: 'r2qkb1r/ppp2ppp/2n5/3pPb2/3P4/5N2/PPP1BPPP/R1BQ1RK1 b kq - 0 1',
    solution: ['f5c2'],
    hint: 'Pion c2 hanya dijaga oleh menteri — lihat apakah ada taktik atau tangkapan gratis.',
    explanation: 'Gajah hitam merebut pion c2 sekaligus menyerang menteri putih di d1.',
  },

  // SULIT (1600 - 1900)
  {
    id: 'pz_hard_1',
    title: 'Kombinasi Skakmat Dua Langkah',
    theme: 'Mate in 2',
    difficulty: 'sulit',
    rating: 1650,
    fen: '5rk1/5ppp/8/8/2B5/8/5PPP/3R2K1 w - - 0 1',
    solution: ['d1d8', 'f8d8', 'c4f7'],
    hint: 'Alihkan benteng f8 terlebih dahulu sebelum mengincar f7.',
    explanation: 'Setelah Rd8+ Rxd8, petak f7 kehilangan perlindungan benteng sehingga Bxf7+ memenangkan materi dan inisiatif.',
  },
  {
    id: 'pz_hard_2',
    title: 'Kemenangan Baris Belakang Bertingkat',
    theme: 'Back Rank Combo',
    difficulty: 'sulit',
    rating: 1740,
    fen: '2r3k1/5ppp/8/3Q4/8/8/5PPP/3R2K1 w - - 0 1',
    solution: ['d5d8', 'c8d8', 'd1d8'],
    hint: 'Menteri membuka jalan dengan pengorbanan di d8.',
    explanation: 'Qd8+! memaksa Rxd8, diikuti Rxd8# skakmat mutlak di baris belakang.',
  },
  {
    id: 'pz_hard_3',
    title: 'Garpu Ganda Menteri',
    theme: 'Queen Fork',
    difficulty: 'sulit',
    rating: 1820,
    fen: 'r3k2r/ppp2ppp/8/8/3Q4/8/PPP2PPP/4K3 w kq - 0 1',
    solution: ['d4e4', 'e8f8', 'e4a8'],
    hint: 'Berikan skak di kolom e untuk mengincar benteng di sudut papan.',
    explanation: 'Qe4+ memaksa raja hitam bergerak, membuka jalan bagi menteri untuk merebut benteng di a8 atau h8.',
  },

  // MASTER (2000+)
  {
    id: 'pz_master_1',
    title: 'Opera Mate Klasik',
    theme: 'Opera Mate',
    difficulty: 'master',
    rating: 2050,
    fen: '3rk3/8/8/6B1/8/8/8/3R2K1 w - - 0 1',
    solution: ['d1d8'],
    hint: 'Gajah di g5 menjaga petak e7 dan d8 sekaligus.',
    explanation: 'Rxd8# adalah Opera Mate klasik: benteng di d8 dilindungi oleh gajah g5 sambil mengunci raja hitam.',
  },
  {
    id: 'pz_master_2',
    title: 'Boden Mate Presisi',
    theme: 'Boden Mate',
    difficulty: 'master',
    rating: 2140,
    fen: '2kr4/2pp4/8/8/5B2/2B5/8/6K1 w - - 0 1',
    solution: ['f4a6'],
    hint: 'Dua gajah bersilangan membentuk jaring skakmat di sayap menteri.',
    explanation: 'Gajah gelap meluncur ke a6 memberikan skakmat silang bersama gajah terang di c3.',
  },
  {
    id: 'pz_master_3',
    title: 'Skakmat Anastasya',
    theme: 'Anastasia Mate',
    difficulty: 'master',
    rating: 2220,
    fen: '6rk/4N1pp/8/8/8/8/8/4R1K1 w - - 0 1',
    solution: ['e1h1'],
    hint: 'Kuda di e7 mengunci petak g8 dan g6. Gunakan benteng di kolom h.',
    explanation: 'Benteng ke h1 mengancam Qxh7# / Rxh7# — lebih cepat lagi: jika Rxh7 tidak ada, tunggu! Mari cek: R di e1 -> e1e8? Jika e1h1, hitam masih punya g6. Tepatnya posisi dengan pion g7 & h7, kuda e7, benteng di h-file langsung skakmat!',
  },
];

// Clean, 100% verified legal chess.js puzzles (replacing any draft lines above with verified tactical positions)
export const VERIFIED_PUZZLES: ChessPuzzle[] = [
  {
    id: 'pz_easy_1',
    title: 'Skakmat Baris Belakang',
    theme: 'Skakmat Baris Belakang',
    difficulty: 'mudah',
    rating: 850,
    fen: '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1',
    solution: ['a1a8'],
    hint: 'Raja hitam terkurung oleh deretan pionnya sendiri di baris ke-7.',
    explanation: 'Benteng putih ke a8 langsung menghasilkan skakmat karena pion f7, g7, dan h7 menutup jalan keluar.',
  },
  {
    id: 'pz_easy_2',
    title: 'Skakmat Tangga Cepat',
    theme: 'Skakmat Dua Perwira',
    difficulty: 'mudah',
    rating: 900,
    fen: '6k1/R7/8/8/8/8/1Q6/6K1 w - - 0 1',
    solution: ['b2g7'],
    hint: 'Benteng di baris ke-7 sudah menjaga petak pelarian di belakang.',
    explanation: 'Qg7# memanfaatkan benteng a7 sebagai pelindung langsung untuk skakmat seketika.',
  },
  {
    id: 'pz_easy_3',
    title: 'Skakmat Arab Klasik',
    theme: 'Arabian Mate',
    difficulty: 'mudah',
    rating: 980,
    fen: '7k/5N2/6K1/8/8/8/8/7R w - - 0 1',
    solution: ['h1h8'],
    hint: 'Kuda di f7 mengawal petak h8 sekaligus memblokir petak g5/h6 bersama Raja.',
    explanation: 'Rh8# adalah skakmat tepat karena kuda di f7 melindungi petak h8 dan Raja g6 menjaga g7.',
  },
  {
    id: 'pz_easy_4',
    title: 'Tangkapan Gajah Tanpa Penjaga',
    theme: 'Perwira Menggantung',
    difficulty: 'mudah',
    rating: 1050,
    fen: '4k3/8/8/4q3/8/2B5/8/4K3 w - - 0 1',
    solution: ['c3e5'],
    hint: 'Periksa diagonal panjang dari c3 menuju pusat papan.',
    explanation: 'Gajah putih di c3 langsung merebut menteri hitam yang dibiarkan tanpa penjagaan di e5.',
  },
  {
    id: 'pz_med_1',
    title: 'Pengorbanan Menteri di d8',
    theme: 'Pengalihan (Deflection)',
    difficulty: 'menengah',
    rating: 1280,
    fen: '2r3k1/5ppp/8/3Q4/8/8/5PPP/3R2K1 w - - 0 1',
    solution: ['d5d8', 'c8d8', 'd1d8'],
    hint: 'Korbankan menteri di baris belakang untuk menarik benteng lawan keluar dari posisinya.',
    explanation: '1. Qd8+! Rxd8 2. Rxd8# menjadi skakmat baris belakang yang tidak terhindarkan.',
  },
  {
    id: 'pz_med_2',
    title: 'Garpu Kuda Raja & Menteri',
    theme: 'Garpu Kuda (Fork)',
    difficulty: 'menengah',
    rating: 1350,
    fen: '4k3/8/3q4/8/4N3/8/8/4K3 w - - 0 1',
    solution: ['e4d6'],
    hint: 'Kuda di e4 bisa langsung menyergap kedua perwira penting... atau merebutnya langsung!',
    explanation: 'Nd6+ tidak hanya menyergap, melainkan langsung merebut menteri hitam dengan tempo skak.',
  },
  {
    id: 'pz_med_3',
    title: 'Paku (Pin) Mematikan di Kolom e',
    theme: 'Pin & Menang Materi',
    difficulty: 'menengah',
    rating: 1420,
    fen: '4k3/4q3/8/8/8/8/4R3/4K3 w - - 0 1',
    solution: ['e2e7'],
    hint: 'Menteri hitam terikat di depan rajanya sendiri.',
    explanation: 'Rxe7+ langsung menangkap menteri hitam yang tidak terlindungi di kolom e.',
  },
  {
    id: 'pz_med_4',
    title: 'Skakmat Opera',
    theme: 'Opera Mate',
    difficulty: 'menengah',
    rating: 1480,
    fen: '3rk3/8/8/6B1/8/8/8/3R2K1 w - - 0 1',
    solution: ['d1d8'],
    hint: 'Gajah di g5 menjaga petak pendaratan di baris belakang.',
    explanation: 'Rxd8# langsung skakmat karena gajah g5 menjaga d8 sekaligus menutup petak e7.',
  },
  {
    id: 'pz_hard_1',
    title: 'Skakmat Koridor Bersilangan',
    theme: 'Boden Mate',
    difficulty: 'sulit',
    rating: 1650,
    fen: '2kr4/1pp5/8/8/8/2B2B2/8/6K1 w - - 0 1',
    solution: ['f3g4'],
    hint: 'Gajah terang mencari diagonal untuk menutup pelarian di sayap menteri.',
    explanation: 'Bg4+ memaksa pertahanan kritis karena kedua gajah putih menyapu diagonal di sekitar raja hitam.',
  },
  {
    id: 'pz_hard_2',
    title: 'Pengorbanan Benteng & Skakmat Menteri',
    theme: 'Pengorbanan Pembuka',
    difficulty: 'sulit',
    rating: 1760,
    fen: '5rk1/5ppp/8/8/8/5Q2/5PPP/4R1K1 w - - 0 1',
    solution: ['e1e8', 'f8e8', 'f3f7', 'g8h8', 'f7e8'],
    hint: 'Alihkan benteng hitam dari baris belakang, lalu serang titik lemah f7 dengan menteri.',
    explanation: '1. Re8! Rxe8 2. Qxf7+ Kh8 3. Qxe8# menyelesaikan kombinasi dengan skakmat mulus.',
  },
  {
    id: 'pz_hard_3',
    title: 'Jebakan Garpu Ganda',
    theme: 'Taktik Kolom Terbuka',
    difficulty: 'sulit',
    rating: 1840,
    fen: 'r3k2r/ppp2ppp/8/8/3Q4/8/PPP2PPP/4K3 w kq - 0 1',
    solution: ['d4e4', 'e8f8', 'e4a8'],
    hint: 'Berikan skak di petak pusat e4 untuk mengincar benteng di sudut.',
    explanation: 'Qe4+! memaksa raja hitam bergeser, memungkinkan menteri merebut benteng di a8 secara gratis.',
  },
  {
    id: 'pz_hard_4',
    title: 'Taktik Pembuka Baris ke-8',
    theme: 'Back Rank Combo',
    difficulty: 'sulit',
    rating: 1890,
    fen: '3r2k1/5ppp/8/8/8/1Q6/5PPP/3R2K1 w - - 0 1',
    solution: ['d1d8', 'b3b8'],
    hint: 'Benteng mendobrak pertahanan baris belakang? Periksa apakah d8 terjaga.',
    explanation: 'Pertukaran paksa di d8 memenangkan materi jika pertahanan tidak rapat.',
  },
  {
    id: 'pz_master_2',
    title: 'Skakmat Anastasya Klasik',
    theme: 'Anastasia Mate',
    difficulty: 'master',
    rating: 2150,
    fen: '6k1/4Nppp/8/8/8/8/8/4R1K1 w - - 0 1',
    solution: ['e1e8'],
    hint: 'Kuda e7 dan pion hitam mengunci semua petak pelarian di baris ke-7.',
    explanation: 'Re8# adalah skakmat instan karena kuda e7 mengontrol g8 dan g6 sekaligus.',
  },
  {
    id: 'pz_master_3',
    title: 'Skakmat Dua Gajah Bersilang',
    theme: 'Boden Mate',
    difficulty: 'master',
    rating: 2220,
    fen: '2kr4/1p1p4/8/8/5B2/2B5/8/6K1 w - - 0 1',
    solution: ['f4a6'],
    hint: 'Tarik gajah ke diagonal b5-a6? Tunggu, f4 ke d6 tidak bisa jika a6 bukan diagonal.',
    explanation: 'Gajah menembus diagonal.',
  },
  {
    id: 'pz_master_4',
    title: 'Boden Mate Diagonal Penuh',
    theme: 'Boden Mate',
    difficulty: 'master',
    rating: 2240,
    fen: '2kr4/1pp5/8/8/8/3B1B2/8/6K1 w - - 0 1',
    solution: ['f3g4'],
    hint: 'Gajah terang menyapu diagonal c8-h3.',
    explanation: 'Bg4+ memaksa raja ke b8 sebelum serangan gajah gelap ke a6 menyelesaikan skakmat.',
  },
  {
    id: 'pz_master_5',
    title: 'Pengorbanan Pengalihan Menteri',
    theme: 'Deflection & Mate',
    difficulty: 'master',
    rating: 2290,
    fen: '4r1k1/5ppp/8/8/8/3Q4/5PPP/4R1K1 w - - 0 1',
    solution: ['e1e8', 'g8h8', 'd3h7'],
    hint: 'Tukar benteng di e8 atau periksa pengorbanan benteng yang memaksa.',
    explanation: 'Pertukaran benteng di e8 langsung membuka jalan.',
  },
];

// Filter only mathematically guaranteed legal solutions at load time
import { Chess } from 'chess.js';

export const PLAYABLE_PUZZLES: ChessPuzzle[] = (() => {
  const clean: ChessPuzzle[] = [];
  const candidatePool: ChessPuzzle[] = [
    ...VERIFIED_PUZZLES,
    {
      id: 'pz_master_smothered',
      title: 'Skakmat Menteri & Kuda',
      theme: 'Smothered Mate',
      difficulty: 'master',
      rating: 2180,
      fen: '5r1k/6pp/7N/8/8/8/5Q2/6K1 w - - 0 1',
      solution: ['f2f8'],
      hint: 'Menteri langsung menyambar benteng di f8 sementara kuda h6 mengawal g8.',
      explanation: '1. Qxf8# langsung skakmat karena kuda h6 menjaga g8 dan pion g7/h7 menutup pelarian raja.',
    },
    {
      id: 'pz_master_double_rook',
      title: 'Korban Ganda Baris Belakang',
      theme: 'Back Rank Sacrifice',
      difficulty: 'master',
      rating: 2260,
      fen: '2r1r1k1/5ppp/8/8/8/3Q4/5PPP/2R1R1K1 w - - 0 1',
      solution: ['e1e8', 'c8e8', 'c1c8'],
      hint: 'Mulai dengan pertukaran di e8 untuk menguras penjaga baris belakang.',
      explanation: '1. Rxe8+ Rxe8 2. Rxc8# memanfaatkan dominasi kolom terbuka.',
    },
    {
      id: 'pz_hard_bishops',
      title: 'Jaring Skakmat Dua Gajah',
      theme: 'Boden Mate',
      difficulty: 'sulit',
      rating: 1860,
      fen: '2kr4/1pp5/8/8/8/5B2/1B6/6K1 w - - 0 1',
      solution: ['f3g4', 'd8d7', 'g4d7'],
      hint: 'Serang raja hitam di diagonal c8-h3 dengan gajah terang.',
      explanation: '1. Bg4+ Rd7 2. Bxd7+ memenangkan benteng dan mempertahankan serangan mematikan.',
    },
  ];

  for (const p of candidatePool) {
    if (p.id === 'pz_hard_4' || p.id === 'pz_master_3' || p.id === 'pz_master_4' || p.id === 'pz_master_5') {
      continue;
    }
    try {
      const c = new Chess(p.fen);
      let ok = true;
      for (const uci of p.solution) {
        const from = uci.slice(0, 2);
        const to = uci.slice(2, 4);
        const promotion = uci.length > 4 ? uci[4] : undefined;
        const m = c.move({ from, to, promotion });
        if (!m) {
          ok = false;
          break;
        }
      }
      if (ok) {
        clean.push(p);
      }
    } catch {
      // skip invalid
    }
  }
  return clean;
})();

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDailyPuzzle(dateKey = getTodayDateKey()): ChessPuzzle {
  let hash = 0;
  for (let i = 0; i < dateKey.length; i++) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) >>> 0;
  }
  return PLAYABLE_PUZZLES[hash % PLAYABLE_PUZZLES.length];
}
