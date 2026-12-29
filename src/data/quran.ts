export interface QuranSurahMeta {
  nomor: number; // 1..114
  nama: string;
  jumlahAyat: number;
  tempatTurun: 'Makkiyah' | 'Madaniyah';
}

export interface JuzBoundary {
  juz: number; // 1..30
  surah: number; // 1..114
  ayat: number; // 1..jumlahAyat
}

export interface JuzSegment {
  key: string; // e.g. "j29-s67"
  juz: number;
  urutanDalamJuz: number; // 1-based
  surahNomor: number;
  namaSurah: string;
  totalAyatSurah: number;
  ayatMulai: number;
  ayatSelesai: number;
  jumlahAyatSegmen: number;
  isPartial: boolean;
}

/** Master lengkap 114 Surah Al-Qur'an (6.236 ayat) */
export const QURAN_SURAHS: QuranSurahMeta[] = [
  { nomor: 1, nama: 'Al-Fatihah', jumlahAyat: 7, tempatTurun: 'Makkiyah' },
  { nomor: 2, nama: 'Al-Baqarah', jumlahAyat: 286, tempatTurun: 'Madaniyah' },
  { nomor: 3, nama: 'Ali ‘Imran', jumlahAyat: 200, tempatTurun: 'Madaniyah' },
  { nomor: 4, nama: 'An-Nisa’', jumlahAyat: 176, tempatTurun: 'Madaniyah' },
  { nomor: 5, nama: 'Al-Ma’idah', jumlahAyat: 120, tempatTurun: 'Madaniyah' },
  { nomor: 6, nama: 'Al-An‘am', jumlahAyat: 165, tempatTurun: 'Makkiyah' },
  { nomor: 7, nama: 'Al-A‘raf', jumlahAyat: 206, tempatTurun: 'Makkiyah' },
  { nomor: 8, nama: 'Al-Anfal', jumlahAyat: 75, tempatTurun: 'Madaniyah' },
  { nomor: 9, nama: 'At-Taubah', jumlahAyat: 129, tempatTurun: 'Madaniyah' },
  { nomor: 10, nama: 'Yunus', jumlahAyat: 109, tempatTurun: 'Makkiyah' },
  { nomor: 11, nama: 'Hud', jumlahAyat: 123, tempatTurun: 'Makkiyah' },
  { nomor: 12, nama: 'Yusuf', jumlahAyat: 111, tempatTurun: 'Makkiyah' },
  { nomor: 13, nama: 'Ar-Ra‘d', jumlahAyat: 43, tempatTurun: 'Madaniyah' },
  { nomor: 14, nama: 'Ibrahim', jumlahAyat: 52, tempatTurun: 'Makkiyah' },
  { nomor: 15, nama: 'Al-Hijr', jumlahAyat: 99, tempatTurun: 'Makkiyah' },
  { nomor: 16, nama: 'An-Nahl', jumlahAyat: 128, tempatTurun: 'Makkiyah' },
  { nomor: 17, nama: 'Al-Isra’', jumlahAyat: 111, tempatTurun: 'Makkiyah' },
  { nomor: 18, nama: 'Al-Kahf', jumlahAyat: 110, tempatTurun: 'Makkiyah' },
  { nomor: 19, nama: 'Maryam', jumlahAyat: 98, tempatTurun: 'Makkiyah' },
  { nomor: 20, nama: 'Taha', jumlahAyat: 135, tempatTurun: 'Makkiyah' },
  { nomor: 21, nama: 'Al-Anbiya’', jumlahAyat: 112, tempatTurun: 'Makkiyah' },
  { nomor: 22, nama: 'Al-Hajj', jumlahAyat: 78, tempatTurun: 'Madaniyah' },
  { nomor: 23, nama: 'Al-Mu’minun', jumlahAyat: 118, tempatTurun: 'Makkiyah' },
  { nomor: 24, nama: 'An-Nur', jumlahAyat: 64, tempatTurun: 'Madaniyah' },
  { nomor: 25, nama: 'Al-Furqan', jumlahAyat: 77, tempatTurun: 'Makkiyah' },
  { nomor: 26, nama: 'Asy-Syu‘ara’', jumlahAyat: 227, tempatTurun: 'Makkiyah' },
  { nomor: 27, nama: 'An-Naml', jumlahAyat: 93, tempatTurun: 'Makkiyah' },
  { nomor: 28, nama: 'Al-Qasas', jumlahAyat: 88, tempatTurun: 'Makkiyah' },
  { nomor: 29, nama: 'Al-‘Ankabut', jumlahAyat: 69, tempatTurun: 'Makkiyah' },
  { nomor: 30, nama: 'Ar-Rum', jumlahAyat: 60, tempatTurun: 'Makkiyah' },
  { nomor: 31, nama: 'Luqman', jumlahAyat: 34, tempatTurun: 'Makkiyah' },
  { nomor: 32, nama: 'As-Sajdah', jumlahAyat: 30, tempatTurun: 'Makkiyah' },
  { nomor: 33, nama: 'Al-Ahzab', jumlahAyat: 73, tempatTurun: 'Madaniyah' },
  { nomor: 34, nama: 'Saba’', jumlahAyat: 54, tempatTurun: 'Makkiyah' },
  { nomor: 35, nama: 'Fatir', jumlahAyat: 45, tempatTurun: 'Makkiyah' },
  { nomor: 36, nama: 'Yasin', jumlahAyat: 83, tempatTurun: 'Makkiyah' },
  { nomor: 37, nama: 'As-Saffat', jumlahAyat: 182, tempatTurun: 'Makkiyah' },
  { nomor: 38, nama: 'Sad', jumlahAyat: 88, tempatTurun: 'Makkiyah' },
  { nomor: 39, nama: 'Az-Zumar', jumlahAyat: 75, tempatTurun: 'Makkiyah' },
  { nomor: 40, nama: 'Gafir', jumlahAyat: 85, tempatTurun: 'Makkiyah' },
  { nomor: 41, nama: 'Fussilat', jumlahAyat: 54, tempatTurun: 'Makkiyah' },
  { nomor: 42, nama: 'Asy-Syura', jumlahAyat: 53, tempatTurun: 'Makkiyah' },
  { nomor: 43, nama: 'Az-Zukhruf', jumlahAyat: 89, tempatTurun: 'Makkiyah' },
  { nomor: 44, nama: 'Ad-Dukhan', jumlahAyat: 59, tempatTurun: 'Makkiyah' },
  { nomor: 45, nama: 'Al-Jasiyah', jumlahAyat: 37, tempatTurun: 'Makkiyah' },
  { nomor: 46, nama: 'Al-Ahqaf', jumlahAyat: 35, tempatTurun: 'Makkiyah' },
  { nomor: 47, nama: 'Muhammad', jumlahAyat: 38, tempatTurun: 'Madaniyah' },
  { nomor: 48, nama: 'Al-Fath', jumlahAyat: 29, tempatTurun: 'Madaniyah' },
  { nomor: 49, nama: 'Al-Hujurat', jumlahAyat: 18, tempatTurun: 'Madaniyah' },
  { nomor: 50, nama: 'Qaf', jumlahAyat: 45, tempatTurun: 'Makkiyah' },
  { nomor: 51, nama: 'Az-Zariyat', jumlahAyat: 60, tempatTurun: 'Makkiyah' },
  { nomor: 52, nama: 'At-Tur', jumlahAyat: 49, tempatTurun: 'Makkiyah' },
  { nomor: 53, nama: 'An-Najm', jumlahAyat: 62, tempatTurun: 'Makkiyah' },
  { nomor: 54, nama: 'Al-Qamar', jumlahAyat: 55, tempatTurun: 'Makkiyah' },
  { nomor: 55, nama: 'Ar-Rahman', jumlahAyat: 78, tempatTurun: 'Madaniyah' },
  { nomor: 56, nama: 'Al-Waqi‘ah', jumlahAyat: 96, tempatTurun: 'Makkiyah' },
  { nomor: 57, nama: 'Al-Hadid', jumlahAyat: 29, tempatTurun: 'Madaniyah' },
  { nomor: 58, nama: 'Al-Mujadilah', jumlahAyat: 22, tempatTurun: 'Madaniyah' },
  { nomor: 59, nama: 'Al-Hasyr', jumlahAyat: 24, tempatTurun: 'Madaniyah' },
  { nomor: 60, nama: 'Al-Mumtahanah', jumlahAyat: 13, tempatTurun: 'Madaniyah' },
  { nomor: 61, nama: 'As-Saff', jumlahAyat: 14, tempatTurun: 'Madaniyah' },
  { nomor: 62, nama: 'Al-Jumu‘ah', jumlahAyat: 11, tempatTurun: 'Madaniyah' },
  { nomor: 63, nama: 'Al-Munafiqun', jumlahAyat: 11, tempatTurun: 'Madaniyah' },
  { nomor: 64, nama: 'At-Tagabun', jumlahAyat: 18, tempatTurun: 'Madaniyah' },
  { nomor: 65, nama: 'At-Talaq', jumlahAyat: 12, tempatTurun: 'Madaniyah' },
  { nomor: 66, nama: 'At-Tahrim', jumlahAyat: 12, tempatTurun: 'Madaniyah' },
  { nomor: 67, nama: 'Al-Mulk', jumlahAyat: 30, tempatTurun: 'Makkiyah' },
  { nomor: 68, nama: 'Al-Qalam', jumlahAyat: 52, tempatTurun: 'Makkiyah' },
  { nomor: 69, nama: 'Al-Haqqah', jumlahAyat: 52, tempatTurun: 'Makkiyah' },
  { nomor: 70, nama: 'Al-Ma‘arij', jumlahAyat: 44, tempatTurun: 'Makkiyah' },
  { nomor: 71, nama: 'Nuh', jumlahAyat: 28, tempatTurun: 'Makkiyah' },
  { nomor: 72, nama: 'Al-Jinn', jumlahAyat: 28, tempatTurun: 'Makkiyah' },
  { nomor: 73, nama: 'Al-Muzzammil', jumlahAyat: 20, tempatTurun: 'Makkiyah' },
  { nomor: 74, nama: 'Al-Muddassir', jumlahAyat: 56, tempatTurun: 'Makkiyah' },
  { nomor: 75, nama: 'Al-Qiyamah', jumlahAyat: 40, tempatTurun: 'Makkiyah' },
  { nomor: 76, nama: 'Al-Insan', jumlahAyat: 31, tempatTurun: 'Madaniyah' },
  { nomor: 77, nama: 'Al-Mursalat', jumlahAyat: 50, tempatTurun: 'Makkiyah' },
  { nomor: 78, nama: 'An-Naba’', jumlahAyat: 40, tempatTurun: 'Makkiyah' },
  { nomor: 79, nama: 'An-Nazi‘at', jumlahAyat: 46, tempatTurun: 'Makkiyah' },
  { nomor: 80, nama: '‘Abasa', jumlahAyat: 42, tempatTurun: 'Makkiyah' },
  { nomor: 81, nama: 'At-Takwir', jumlahAyat: 29, tempatTurun: 'Makkiyah' },
  { nomor: 82, nama: 'Al-Infitar', jumlahAyat: 19, tempatTurun: 'Makkiyah' },
  { nomor: 83, nama: 'Al-Mutaffifin', jumlahAyat: 36, tempatTurun: 'Makkiyah' },
  { nomor: 84, nama: 'Al-Insyiqaq', jumlahAyat: 25, tempatTurun: 'Makkiyah' },
  { nomor: 85, nama: 'Al-Buruj', jumlahAyat: 22, tempatTurun: 'Makkiyah' },
  { nomor: 86, nama: 'At-Tariq', jumlahAyat: 17, tempatTurun: 'Makkiyah' },
  { nomor: 87, nama: 'Al-A‘la', jumlahAyat: 19, tempatTurun: 'Makkiyah' },
  { nomor: 88, nama: 'Al-Gasyiyah', jumlahAyat: 26, tempatTurun: 'Makkiyah' },
  { nomor: 89, nama: 'Al-Fajr', jumlahAyat: 30, tempatTurun: 'Makkiyah' },
  { nomor: 90, nama: 'Al-Balad', jumlahAyat: 20, tempatTurun: 'Makkiyah' },
  { nomor: 91, nama: 'Asy-Syams', jumlahAyat: 15, tempatTurun: 'Makkiyah' },
  { nomor: 92, nama: 'Al-Lail', jumlahAyat: 21, tempatTurun: 'Makkiyah' },
  { nomor: 93, nama: 'Ad-Duha', jumlahAyat: 11, tempatTurun: 'Makkiyah' },
  { nomor: 94, nama: 'Asy-Syarh', jumlahAyat: 8, tempatTurun: 'Makkiyah' },
  { nomor: 95, nama: 'At-Tin', jumlahAyat: 8, tempatTurun: 'Makkiyah' },
  { nomor: 96, nama: 'Al-‘Alaq', jumlahAyat: 19, tempatTurun: 'Makkiyah' },
  { nomor: 97, nama: 'Al-Qadr', jumlahAyat: 5, tempatTurun: 'Makkiyah' },
  { nomor: 98, nama: 'Al-Bayyinah', jumlahAyat: 8, tempatTurun: 'Madaniyah' },
  { nomor: 99, nama: 'Az-Zalzalah', jumlahAyat: 8, tempatTurun: 'Madaniyah' },
  { nomor: 100, nama: 'Al-‘Adiyat', jumlahAyat: 11, tempatTurun: 'Makkiyah' },
  { nomor: 101, nama: 'Al-Qari‘ah', jumlahAyat: 11, tempatTurun: 'Makkiyah' },
  { nomor: 102, nama: 'At-Takasur', jumlahAyat: 8, tempatTurun: 'Makkiyah' },
  { nomor: 103, nama: 'Al-‘Asr', jumlahAyat: 3, tempatTurun: 'Makkiyah' },
  { nomor: 104, nama: 'Al-Humazah', jumlahAyat: 9, tempatTurun: 'Makkiyah' },
  { nomor: 105, nama: 'Al-Fil', jumlahAyat: 5, tempatTurun: 'Makkiyah' },
  { nomor: 106, nama: 'Quraisy', jumlahAyat: 4, tempatTurun: 'Makkiyah' },
  { nomor: 107, nama: 'Al-Ma‘un', jumlahAyat: 7, tempatTurun: 'Makkiyah' },
  { nomor: 108, nama: 'Al-Kausar', jumlahAyat: 3, tempatTurun: 'Makkiyah' },
  { nomor: 109, nama: 'Al-Kafirun', jumlahAyat: 6, tempatTurun: 'Makkiyah' },
  { nomor: 110, nama: 'An-Nasr', jumlahAyat: 3, tempatTurun: 'Madaniyah' },
  { nomor: 111, nama: 'Al-Lahab', jumlahAyat: 5, tempatTurun: 'Makkiyah' },
  { nomor: 112, nama: 'Al-Ikhlas', jumlahAyat: 4, tempatTurun: 'Makkiyah' },
  { nomor: 113, nama: 'Al-Falaq', jumlahAyat: 5, tempatTurun: 'Makkiyah' },
  { nomor: 114, nama: 'An-Nas', jumlahAyat: 6, tempatTurun: 'Makkiyah' },
];

export const SURAH_BY_NO = new Map<number, QuranSurahMeta>(
  QURAN_SURAHS.map((s) => [s.nomor, s]),
);

/** Batas awal setiap Juz (1..30) sesuai Mushaf Madinah / Utsmani */
export const JUZ_BOUNDARIES: JuzBoundary[] = [
  { juz: 1, surah: 1, ayat: 1 },
  { juz: 2, surah: 2, ayat: 142 },
  { juz: 3, surah: 2, ayat: 253 },
  { juz: 4, surah: 3, ayat: 93 },
  { juz: 5, surah: 4, ayat: 24 },
  { juz: 6, surah: 4, ayat: 148 },
  { juz: 7, surah: 5, ayat: 82 },
  { juz: 8, surah: 6, ayat: 111 },
  { juz: 9, surah: 7, ayat: 88 },
  { juz: 10, surah: 8, ayat: 41 },
  { juz: 11, surah: 9, ayat: 93 },
  { juz: 12, surah: 11, ayat: 6 },
  { juz: 13, surah: 12, ayat: 53 },
  { juz: 14, surah: 15, ayat: 1 },
  { juz: 15, surah: 17, ayat: 1 },
  { juz: 16, surah: 18, ayat: 75 },
  { juz: 17, surah: 21, ayat: 1 },
  { juz: 18, surah: 23, ayat: 1 },
  { juz: 19, surah: 25, ayat: 21 },
  { juz: 20, surah: 27, ayat: 56 },
  { juz: 21, surah: 29, ayat: 46 },
  { juz: 22, surah: 33, ayat: 31 },
  { juz: 23, surah: 36, ayat: 28 },
  { juz: 24, surah: 39, ayat: 32 },
  { juz: 25, surah: 41, ayat: 47 },
  { juz: 26, surah: 46, ayat: 1 },
  { juz: 27, surah: 51, ayat: 31 },
  { juz: 28, surah: 58, ayat: 1 },
  { juz: 29, surah: 67, ayat: 1 },
  { juz: 30, surah: 78, ayat: 1 },
];

export const PESANTREN_JUZ_ORDER: number[] = [
  30, 29, 28, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18,
  19, 20, 21, 22, 23, 24, 25, 26, 27,
];

export const MUSHAF_JUZ_ORDER: number[] = Array.from({ length: 30 }, (_, i) => i + 1);

export function getJuzOrder(mode: 'pesantren' | 'mushaf'): number[] {
  return mode === 'mushaf' ? MUSHAF_JUZ_ORDER : PESANTREN_JUZ_ORDER;
}

const juzSegmentCache = new Map<number, JuzSegment[]>();

/** Menghitung pemetaan segmen Surah & rentang ayat di dalam 1 Juz secara akurat */
export function getJuzSegments(juz: number): JuzSegment[] {
  const cached = juzSegmentCache.get(juz);
  if (cached) return cached;

  const start = JUZ_BOUNDARIES.find((b) => b.juz === juz);
  if (!start) return [];
  const next = JUZ_BOUNDARIES.find((b) => b.juz === juz + 1);

  const segments: JuzSegment[] = [];
  let sNo = start.surah;
  let aStart = start.ayat;
  let idx = 1;

  while (sNo <= 114) {
    const meta = SURAH_BY_NO.get(sNo);
    if (!meta) break;

    let aEnd = meta.jumlahAyat;
    let reachedNext = false;

    if (next) {
      if (sNo === next.surah) {
        if (next.ayat === 1) {
          break;
        }
        aEnd = next.ayat - 1;
        reachedNext = true;
      } else if (sNo > next.surah) {
        break;
      }
    }

    if (aStart <= aEnd) {
      segments.push({
        key: `j${juz}-s${sNo}`,
        juz,
        urutanDalamJuz: idx++,
        surahNomor: sNo,
        namaSurah: meta.nama,
        totalAyatSurah: meta.jumlahAyat,
        ayatMulai: aStart,
        ayatSelesai: aEnd,
        jumlahAyatSegmen: aEnd - aStart + 1,
        isPartial: aStart > 1 || aEnd < meta.jumlahAyat,
      });
    }

    if (reachedNext) break;
    sNo += 1;
    aStart = 1;
  }

  juzSegmentCache.set(juz, segments);
  return segments;
}

export function getJuzRangeLabel(juz: number): string {
  const segs = getJuzSegments(juz);
  if (segs.length === 0) return '-';
  const first = segs[0];
  const last = segs[segs.length - 1];
  if (first.surahNomor === last.surahNomor) {
    return `${first.namaSurah} ${first.ayatMulai}–${last.ayatSelesai}`;
  }
  return `${first.namaSurah} – ${last.namaSurah}`;
}

export function parseAyatRange(ayatText: string): { mulai: number; selesai: number } | null {
  const clean = ayatText.replace(/\s+/g, '').replace(/[–—]/g, '-');
  const match = clean.match(/^(\d+)(?:-(\d+))?$/);
  if (!match) return null;
  const a = Number(match[1]);
  const b = match[2] ? Number(match[2]) : a;
  if (!Number.isFinite(a) || !Number.isFinite(b) || a <= 0 || b < a) return null;
  return { mulai: a, selesai: b };
}
