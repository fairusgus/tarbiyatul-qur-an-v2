import * as XLSX from 'xlsx';
import { Classroom, FeeItem, ProgramId, Student, UserAccount } from '../types';
import { calculateStudentMonthlyFees } from './fees';
import { calculateSpp } from './format';

export const STUDENT_CSV_HEADERS = [
  'NIS',
  'Nama_Lengkap',
  'Jenis_Kelamin',
  'Kelas',
  'Asrama',
  'Tanggal_Lahir',
  'Tempat_Lahir',
  'Nama_Wali',
  'Email_Wali',
  'Telepon_Wali',
  'NKK',
  'NIK_Siswa',
  'Alamat',
  'Desa',
  'Kecamatan',
  'Kabupaten',
  'Tahun_Masuk',
  'Nama_Ayah',
  'NIK_Ayah',
  'Pekerjaan_Ayah',
  'Penghasilan_Ayah',
  'HP_Ayah',
  'NKK_Ayah',
  'Nama_Ibu',
  'NIK_Ibu',
  'Pekerjaan_Ibu',
  'Penghasilan_Ibu',
  'HP_Ibu',
  'NKK_Ibu',
  'Listrik_Per_Bulan',
  'Program',
  'Diskon_SPP',
  'Alasan_Diskon',
  'Status',
] as const;

export interface ImportStudentInput {
  nis: string;
  nkk?: string;
  nik?: string;
  nama: string;
  jenisKelamin: 'L' | 'P';
  kelas: string;
  asrama?: string;
  tanggalLahir: string;
  waliNama?: string;
  waliEmail?: string;
  waliTelepon?: string;
  programs: ProgramId[];
  diskonSpp: number;
  alasanDiskon?: string;
  status: 'aktif' | 'cuti' | 'lulus' | 'keluar' | 'drop_out';
  tempatLahir?: string;
  alamat?: string;
  desa?: string;
  kecamatan?: string;
  kabupaten?: string;
  tahunMasuk?: number;
  namaBapak?: string;
  nikBapak?: string;
  pekerjaanAyah?: string;
  penghasilanAyah?: number;
  hpAyah?: string;
  nkkAyah?: string;
  namaIbu?: string;
  nikIbu?: string;
  pekerjaanIbu?: string;
  penghasilanIbu?: number;
  hpIbu?: string;
  nkkIbu?: string;
  listrikPerBulan?: number;
  waliNik?: string; // NIK utama wali (NIK_Ibu atau NIK_Ayah) untuk login
}

export interface ParsedStudentRow {
  rowNumber: number;
  data: ImportStudentInput;
  errors: string[];
  isDuplicateNis: boolean;
  isNewWali: boolean;
  estimasiSpp: number;
  waliNik: string; // Tambahkan
  valid: boolean;
}

function rowsToObjects(rows: (string | number)[][]): Record<string, string | number>[] {
  return rows.map((row) => {
    const obj: Record<string, string | number> = {};
    STUDENT_CSV_HEADERS.forEach((h, i) => {
      obj[h] = row[i] ?? '';
    });
    return obj;
  });
}

export function downloadStudentTemplate(): void {
  const examples: (string | number)[][] = [
    [
      '20260201',
      'Ahmad Fauzi Ramadhan',
      'L',
      '7A SMP',
      'Kamar Umar 04',
      '2013-05-12',
      'Malang',
      'Bpk. Rahmat Hidayat',
      'rahmat.hidayat@wali.id',
      '0812-5544-3322',
      '3273051001120001',
      '3273051205130001',
      'Jl. Mawar No. 12',
      'Sukodono',
      'Lowokwaru',
      'Malang',
      2024,
      'Bpk. Rahmat Hidayat',
      '3273051001120001',
      'Petani',
      3000000,
      '0812-5544-3322',
      '3273051001120001',
      'Ibu Siti Aminah',
      '3273052004110010',
      'Ibu Rumah Tangga',
      0,
      '0813-1122-3344',
      '3273051001120001',
      200000,
      'formal;pesantren;tahfidz',
      100000,
      'Beasiswa Prestasi Tahfidz',
      'aktif',
    ],
    [
      '20260202',
      'Dafa Alif Ramadhan',
      'L',
      '8B SMP',
      '',
      '2012-03-08',
      'Malang',
      'Bpk. Rahmat Hidayat',
      'rahmat.hidayat@wali.id',
      '0812-5544-3322',
      '3273051001120001',
      '3273050803120002',
      'Jl. Mawar No. 12',
      'Sukodono',
      'Lowokwaru',
      'Malang',
      2024,
      'Bpk. Rahmat Hidayat',
      '3273051001120001',
      'Petani',
      3000000,
      '0812-5544-3322',
      '3273051001120001',
      'Ibu Siti Aminah',
      '3273052004110010',
      'Ibu Rumah Tangga',
      0,
      '0813-1122-3344',
      '3273051001120001',
      200000,
      'formal;sepak_bola',
      50000,
      'Potongan Saudara Kandung',
      'aktif',
    ],
  ];

  const ws = XLSX.utils.json_to_sheet(rowsToObjects(examples), {
    header: [...STUDENT_CSV_HEADERS],
  });
  ws['!cols'] = STUDENT_CSV_HEADERS.map((h) => ({
    wch: h.length > 16 ? 22 : 16,
  }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Siswa');
  XLSX.writeFile(wb, 'template_import_siswa.xlsx');
}

export function exportStudentsCsv(students: Student[], users: UserAccount[]): void {
  const userMap = new Map(users.map((u) => [u.id, u]));
  const rows = students.map((st) => {
    const wali = userMap.get(st.waliId);
    return {
      NIS: st.nis,
      Nama_Lengkap: st.nama,
      Jenis_Kelamin: st.jenisKelamin,
      Kelas: st.kelas,
      Asrama: st.asrama ?? '',
      Tanggal_Lahir: st.tanggalLahir,
      Tempat_Lahir: st.tempatLahir ?? '',
      Nama_Wali: wali?.nama ?? '',
      Email_Wali: wali?.email ?? '',
      Telepon_Wali: wali?.telepon ?? '',
      NKK: st.nkk ?? '',
      NIK_Siswa: st.nik ?? '',
      Alamat: st.alamat ?? '',
      Desa: st.desa ?? '',
      Kecamatan: st.kecamatan ?? '',
      Kabupaten: st.kabupaten ?? '',
      Tahun_Masuk: st.tahunMasuk ?? '',
      Nama_Ayah: st.namaBapak ?? '',
      NIK_Ayah: st.nikBapak ?? '',
      Pekerjaan_Ayah: st.pekerjaanAyah ?? '',
      Penghasilan_Ayah: st.penghasilanAyah ?? '',
      HP_Ayah: st.hpAyah ?? '',
      NKK_Ayah: st.nkkAyah ?? '',
      Nama_Ibu: st.namaIbu ?? '',
      NIK_Ibu: st.nikIbu ?? '',
      Pekerjaan_Ibu: st.pekerjaanIbu ?? '',
      Penghasilan_Ibu: st.penghasilanIbu ?? '',
      HP_Ibu: st.hpIbu ?? '',
      NKK_Ibu: st.nkkIbu ?? '',
      Listrik_Per_Bulan: st.listrikPerBulan ?? '',
      Program: st.programs.join(';'),
      Diskon_SPP: st.diskonSpp,
      Alasan_Diskon: st.alasanDiskon ?? '',
      Status: st.status,
    };
  });

  const ws = XLSX.utils.json_to_sheet(rows, { header: [...STUDENT_CSV_HEADERS] });
  ws['!cols'] = STUDENT_CSV_HEADERS.map((h) => ({ wch: h.length > 16 ? 22 : 16 }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Siswa');
  XLSX.writeFile(wb, `database_siswa_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

function detectDelimiter(headerLine: string): ',' | ';' | '\t' {
  const tabs = (headerLine.match(/\t/g) ?? []).length;
  const semis = (headerLine.match(/;/g) ?? []).length;
  const commas = (headerLine.match(/,/g) ?? []).length;
  if (tabs >= semis && tabs >= commas && tabs > 0) return '\t';
  if (semis > commas) return ';';
  return ',';
}

function parseDelimitedLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function normalizeHeader(raw: string): string {
  return raw
    .replace(/^\uFEFF/, '')
    .trim()
    .toLowerCase()
    .replace(/[\s\-/.]+/g, '_');
}

function parsePrograms(raw: string): ProgramId[] {
  if (!raw.trim()) return [];
  const tokens = raw
    .toLowerCase()
    .split(/[;|,+]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  const found = new Set<ProgramId>();
  for (const token of tokens) {
    if (token.includes('formal') || token.includes('sekolah') || token.includes('smp') || token.includes('sma')) {
      found.add('formal');
    } else if (token.includes('pesantren') || token.includes('pondok') || token.includes('asrama') || token.includes('mukim')) {
      found.add('pesantren');
    } else if (token.includes('tahfidz') || token.includes('tahfiz') || token.includes('quran') || token.includes('qur')) {
      found.add('tahfidz');
    } else if (token.includes('bola') || token.includes('football') || token.includes('soccer') || token.includes('akademi')) {
      found.add('sepak_bola');
    }
  }
  return Array.from(found);
}

function parseGender(raw: string): 'L' | 'P' | null {
  const clean = raw.trim().toLowerCase();
  if (!clean) return 'L';
  if (clean === 'l' || clean.startsWith('laki') || clean === 'putra' || clean === 'm') {
    return 'L';
  }
  if (clean === 'p' || clean.startsWith('perempuan') || clean === 'putri' || clean === 'f') {
    return 'P';
  }
  return null;
}

function parseStatus(raw: string): 'aktif' | 'cuti' | 'lulus' {
  const clean = raw.trim().toLowerCase();
  if (clean === 'cuti') return 'cuti';
  if (clean === 'lulus' || clean === 'alumni') return 'lulus';
  return 'aktif';
}

function parseRupiahNumber(raw: string): number {
  if (!raw.trim()) return 0;
  // Hilangkan "Rp", spasi, pemisah ribuan titik/koma yang umum di Indonesia
  const digitsOnly = raw.replace(/[^\d]/g, '');
  const n = Number(digitsOnly);
  return Number.isFinite(n) ? n : 0;
}

function normalizeDate(raw: string): string {
  const clean = raw.trim();
  if (!clean) return '2013-01-01';
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) return clean;
  // Format DD/MM/YYYY atau DD-MM-YYYY
  const dmy = clean.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    const [, d, m, y] = dmy;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }
  return '2013-01-01';
}

export async function parseStudentExcelFile(
  file: File,
  existingStudents: Student[],
  existingUsers: UserAccount[],
  feeItems?: FeeItem[],
  classrooms?: Classroom[],
): Promise<{ rows: ParsedStudentRow[]; delimiterLabel: string }> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const sheetName =
    wb.SheetNames.find((n) => n.toLowerCase().includes('siswa')) ?? wb.SheetNames[0];
  const ws = wb.Sheets[sheetName];
  const csv = XLSX.utils.sheet_to_csv(ws, { FS: ',', blankrows: false });
  const result = parseStudentImportText(csv, existingStudents, existingUsers, feeItems, classrooms);
  return { ...result, delimiterLabel: 'Excel (.xlsx)' };
}

export function parseStudentImportText(
  text: string,
  existingStudents: Student[],
  existingUsers: UserAccount[],
  feeItems?: FeeItem[],
  classrooms?: Classroom[],
): { rows: ParsedStudentRow[]; delimiterLabel: string } {
  const cleanText = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = cleanText.split('\n').filter((l) => l.trim().length > 0);
  if (lines.length === 0) {
    return { rows: [], delimiterLabel: 'koma' };
  }

  const delimiter = detectDelimiter(lines[0]);
  const delimiterLabel =
    delimiter === '\t' ? 'Tab (Excel/Sheets)' : delimiter === ';' ? 'Titik koma (;)' : 'Koma (,)';

  const firstCells = parseDelimitedLine(lines[0], delimiter).map(normalizeHeader);
  const looksLikeHeader = firstCells.some((h) =>
    ['nis', 'nama', 'nama_lengkap', 'nama_siswa', 'nama_santri', 'kelas'].includes(h),
  );

  // Petakan indeks kolom fleksibel
  const colIndex = (aliases: string[], fallbackIdx: number): number => {
    if (!looksLikeHeader) return fallbackIdx;
    for (const a of aliases) {
      const idx = firstCells.indexOf(a);
      if (idx !== -1) return idx;
    }
    return -1;
  };

  const idxMap = {
    nis: colIndex(['nis', 'no_induk', 'nomor_induk'], 0),
    nama: colIndex(['nama_lengkap', 'nama', 'nama_siswa', 'nama_santri'], 1),
    jk: colIndex(['jenis_kelamin', 'jk', 'gender', 'kelamin'], 2),
    kelas: colIndex(['kelas', 'rombel', 'tingkat'], 3),
    asrama: colIndex(['asrama', 'kamar', 'kamar_asrama'], 4),
    tglLahir: colIndex(['tanggal_lahir', 'tgl_lahir', 'lahir'], 5),
    tempatLahir: colIndex(['tempat_lahir'], 6),
    waliNama: colIndex(['nama_wali', 'wali', 'wali_murid', 'orang_tua'], 7),
    waliEmail: colIndex(['email_wali', 'email_orang_tua', 'email'], 8),
    waliTelp: colIndex(['telepon_wali', 'telp_wali', 'hp_wali', 'no_hp', 'telepon'], 9),
    nkk: colIndex(['nkk', 'no_kk', 'nomor_kk', 'kartu_keluarga'], 10),
    nik: colIndex(['nik_siswa', 'nik', 'no_nik'], 11),
    alamat: colIndex(['alamat'], 12),
    desa: colIndex(['desa', 'kelurahan'], 13),
    kecamatan: colIndex(['kecamatan'], 14),
    kabupaten: colIndex(['kabupaten'], 15),
    tahunMasuk: colIndex(['tahun_masuk'], 16),
    namaAyah: colIndex(['nama_ayah', 'nama_bapak'], 17),
    nikAyah: colIndex(['nik_ayah', 'nik_bapak'], 18),
    pekerjaanAyah: colIndex(['pekerjaan_ayah'], 19),
    penghasilanAyah: colIndex(['penghasilan_ayah'], 20),
    hpAyah: colIndex(['hp_ayah', 'telepon_ayah'], 21),
    nkkAyah: colIndex(['nkk_ayah'], 22),
    namaIbu: colIndex(['nama_ibu'], 23),
    nikIbu: colIndex(['nik_ibu'], 24),
    pekerjaanIbu: colIndex(['pekerjaan_ibu'], 25),
    penghasilanIbu: colIndex(['penghasilan_ibu'], 26),
    hpIbu: colIndex(['hp_ibu', 'telepon_ibu'], 27),
    nkkIbu: colIndex(['nkk_ibu'], 28),
    listrik: colIndex(['listrik_per_bulan', 'listrik'], 29),
    program: colIndex(['program', 'program_diikuti', 'paket'], 30),
    diskon: colIndex(['diskon_spp', 'diskon', 'potongan', 'beasiswa'], 31),
    alasanDiskon: colIndex(['alasan_diskon', 'keterangan_diskon', 'ket_diskon'], 32),
    status: colIndex(['status', 'status_siswa'], 33),
  };

  const getCell = (cells: string[], idx: number): string =>
    idx >= 0 && idx < cells.length ? cells[idx] : '';

  const existingNisSet = new Set(existingStudents.map((s) => s.nis.trim().toLowerCase()));
  const existingWaliEmails = new Set(
    existingUsers
      .filter((u) => u.role === 'wali')
      .map((u) => u.email.trim().toLowerCase()),
  );
  const existingWaliNames = new Set(
    existingUsers
      .filter((u) => u.role === 'wali')
      .map((u) => u.nama.trim().toLowerCase()),
  );
  const existingWaliNkks = new Set(
    existingUsers
      .filter((u) => u.role === 'wali' && u.nkk)
      .map((u) => u.nkk!.replace(/[\s.-]/g, '').trim()),
  );

  const seenNisInFile = new Set<string>();
  const dataLines = looksLikeHeader ? lines.slice(1) : lines;

  const rows: ParsedStudentRow[] = dataLines.map((line, i) => {
    const cells = parseDelimitedLine(line, delimiter);
    const rowNumber = looksLikeHeader ? i + 2 : i + 1;
    const errors: string[] = [];

    const nis = getCell(cells, idxMap.nis).trim();
    const nama = getCell(cells, idxMap.nama).trim();
    const jkParsed = parseGender(getCell(cells, idxMap.jk));
    const kelas = getCell(cells, idxMap.kelas).trim();
    const asrama = getCell(cells, idxMap.asrama).trim() || undefined;
    const tanggalLahir = normalizeDate(getCell(cells, idxMap.tglLahir));
    const waliNama = getCell(cells, idxMap.waliNama).trim() || undefined;
    const waliEmail = getCell(cells, idxMap.waliEmail).trim() || undefined;
    const waliTelepon = getCell(cells, idxMap.waliTelp).trim() || undefined;
    const programs = parsePrograms(getCell(cells, idxMap.program));
    const diskonSpp = parseRupiahNumber(getCell(cells, idxMap.diskon));
    const alasanDiskon = getCell(cells, idxMap.alasanDiskon).trim() || undefined;
    const status = parseStatus(getCell(cells, idxMap.status));
    const nkk = getCell(cells, idxMap.nkk).trim() || undefined;
    const nik = getCell(cells, idxMap.nik).trim() || undefined;
    const tempatLahir = getCell(cells, idxMap.tempatLahir).trim() || undefined;
    const alamat = getCell(cells, idxMap.alamat).trim() || undefined;
    const desa = getCell(cells, idxMap.desa).trim() || undefined;
    const kecamatan = getCell(cells, idxMap.kecamatan).trim() || undefined;
    const kabupaten = getCell(cells, idxMap.kabupaten).trim() || undefined;
    const tahunMasukRaw = getCell(cells, idxMap.tahunMasuk).trim();
    const tahunMasuk = tahunMasukRaw ? Number(tahunMasukRaw.replace(/[^\d]/g, '')) || undefined : undefined;
    const namaBapak = getCell(cells, idxMap.namaAyah).trim() || undefined;
    const nikBapak = getCell(cells, idxMap.nikAyah).trim() || undefined;
    const pekerjaanAyah = getCell(cells, idxMap.pekerjaanAyah).trim() || undefined;
    const penghasilanAyah = parseRupiahNumber(getCell(cells, idxMap.penghasilanAyah)) || undefined;
    const hpAyah = getCell(cells, idxMap.hpAyah).trim() || undefined;
    const nkkAyah = getCell(cells, idxMap.nkkAyah).trim() || undefined;
    const namaIbu = getCell(cells, idxMap.namaIbu).trim() || undefined;
    const nikIbu = getCell(cells, idxMap.nikIbu).trim() || undefined;
    const pekerjaanIbu = getCell(cells, idxMap.pekerjaanIbu).trim() || undefined;
    const penghasilanIbu = parseRupiahNumber(getCell(cells, idxMap.penghasilanIbu)) || undefined;
    const hpIbu = getCell(cells, idxMap.hpIbu).trim() || undefined;
    const nkkIbu = getCell(cells, idxMap.nkkIbu).trim() || undefined;
    const listrikPerBulan = parseRupiahNumber(getCell(cells, idxMap.listrik)) || undefined;

    if (!nis) errors.push('NIS wajib diisi');
    if (!nama) errors.push('Nama lengkap wajib diisi');
    if (!jkParsed) errors.push('Jenis kelamin harus L atau P');
    if (!kelas) errors.push('Kelas wajib diisi');
    if (programs.length === 0) {
      errors.push('Program tidak dikenali (formal/pesantren/tahfidz/sepak_bola)');
    }

    const nisKey = nis.toLowerCase();
    if (nis && seenNisInFile.has(nisKey)) {
      errors.push('NIS duplikat di dalam file ini');
    } else if (nis) {
      seenNisInFile.add(nisKey);
    }

    const isDuplicateNis = Boolean(nis && existingNisSet.has(nisKey));
    const cleanNkk = nkk?.replace(/[\s.-]/g, '').trim();
    const matchedWali =
      (cleanNkk && existingWaliNkks.has(cleanNkk)) ||
      (waliEmail && existingWaliEmails.has(waliEmail.toLowerCase())) ||
      (waliNama && existingWaliNames.has(waliNama.toLowerCase()));
    const isNewWali = Boolean((cleanNkk || waliEmail || waliNama) && !matchedWali);

    // Estimasi SPP: pakai master fee_items bila tersedia; fallback ke tarif program statis
    const calc =
      feeItems && classrooms
        ? calculateStudentMonthlyFees(
            { kelas, programs, diskonSpp },
            feeItems,
            classrooms,
          )
        : calculateSpp(programs, diskonSpp);

    // Logika prioritas NIK Wali: Ibu > Ayah > Siswa
    const waliNik = nikIbu?.trim() || nikBapak?.trim() || nik?.trim();

    return {
      rowNumber,
      data: {
        nis,
        nkk,
        nik,
        nama,
        jenisKelamin: jkParsed ?? 'L',
        kelas,
        asrama,
        tanggalLahir,
        waliNama,
        waliEmail,
        waliTelepon,
        programs,
        diskonSpp,
        alasanDiskon,
        status,
        tempatLahir,
        alamat,
        desa,
        kecamatan,
        kabupaten,
        tahunMasuk,
        namaBapak,
        nikBapak,
        pekerjaanAyah,
        penghasilanAyah,
        hpAyah,
        nkkAyah,
        namaIbu,
        nikIbu,
        pekerjaanIbu,
        penghasilanIbu,
        hpIbu,
        nkkIbu,
        listrikPerBulan,
        waliNik, // Tambahkan field ini ke ParsedStudentRow
      },
      errors,
      isDuplicateNis,
      isNewWali,
      estimasiSpp: calc.total,
      valid: errors.length === 0,
    };
  });

  return { rows, delimiterLabel };
}
