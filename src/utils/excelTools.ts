import * as XLSX from 'xlsx';
import {
  HARI_SEKOLAH,
  HariSekolah,
  ScheduleItem,
  Subject,
  SyllabusItem,
  SyllabusStatus,
  TeachingLog,
  UserAccount,
} from '../types';
import { getTodayIso } from './format';

export function downloadUserTemplateExcel(): void {
  const sampleRows = [
    {
      Nama: 'Budi Santoso',
      Email: 'budi@almizan.sch.id',
      Password: 'Password123!',
      Role: 'guru',
      Jabatan: 'Guru Mapel',
      Telepon: '081234567890',
    },
    {
      Nama: 'Siti Aminah',
      Email: 'siti@almizan.sch.id',
      Password: 'Password123!',
      Role: 'staff',
      Jabatan: 'TU',
      Telepon: '081234567891',
    },
  ];

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(sampleRows);
  ws['!cols'] = [
    { wch: 20 },
    { wch: 25 },
    { wch: 15 },
    { wch: 10 },
    { wch: 20 },
    { wch: 15 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Users');
  XLSX.writeFile(wb, 'template_import_user_almizan.xlsx');
}

export interface ParsedUserRow {
  rowNumber: number;
  nama: string;
  email: string;
  password?: string;
  role: Role;
  jabatan: string;
  telepon: string;
  errors: string[];
  valid: boolean;
}

export async function parseUserExcelFile(file: File): Promise<ParsedUserRow[]> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const rawObjects = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, {
    defval: '',
  });

  return rawObjects.map((raw, idx) => {
    const normalized: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(raw)) {
      normalized[normKey(k)] = v;
    }

    const rowNumber = idx + 2;
    const errors: string[] = [];

    const nama = String(normalized.nama ?? '').trim();
    const email = String(normalized.email ?? '').trim();
    const password = String(normalized.password ?? '').trim();
    const roleRaw = String(normalized.role ?? '').trim().toLowerCase();
    const jabatan = String(normalized.jabatan ?? '').trim();
    const telepon = String(normalized.telepon ?? '').trim();

    if (!nama) errors.push('Nama wajib diisi');
    if (!email || !email.includes('@')) errors.push('Email tidak valid');
    if (!password) errors.push('Password wajib diisi');
    
    const role = (['admin', 'guru', 'staff', 'wali'] as Role[]).includes(roleRaw as Role)
      ? (roleRaw as Role)
      : null;
    if (!role) errors.push('Role harus: admin, guru, staff, atau wali');

    return {
      rowNumber,
      nama,
      email,
      password,
      role: role ?? 'guru',
      jabatan,
      telepon,
      errors,
      valid: errors.length === 0,
    };
  });
}


export interface ParsedScheduleRow {
  rowNumber: number;
  kelas: string;
  hari: HariSekolah | null;
  jamKe: number;
  subjectId: string;
  subjectLabel: string;
  guruId: string;
  guruLabel: string;
  ruang?: string;
  errors: string[];
  valid: boolean;
}

function normKey(v: unknown): string {
  return String(v ?? '')
    .trim()
    .toLowerCase()
    .replace(/[\s\-/.]+/g, '_');
}

function parseHari(raw: unknown): HariSekolah | null {
  const clean = String(raw ?? '').trim().toLowerCase();
  if (!clean) return null;
  if (clean.startsWith('sen')) return 'Senin';
  if (clean.startsWith('sel')) return 'Selasa';
  if (clean.startsWith('rab')) return 'Rabu';
  if (clean.startsWith('kam')) return 'Kamis';
  if (clean.startsWith('jum')) return 'Jumat';
  if (clean.startsWith('sab')) return 'Sabtu';
  return null;
}

export function downloadScheduleTemplateExcel(
  subjects: Subject[],
  teachers: UserAccount[],
): void {
  const sampleRows = [
    {
      Kelas: '7A SMP',
      Hari: 'Senin',
      Jam_Ke: 1,
      Kode_Mapel: subjects[0]?.kode ?? 'MTK',
      Email_Guru: teachers[0]?.email ?? 'guru@almizan.sch.id',
      Ruang: 'R.7A',
    },
    {
      Kelas: '7A SMP',
      Hari: 'Senin',
      Jam_Ke: 2,
      Kode_Mapel: subjects[0]?.kode ?? 'MTK',
      Email_Guru: teachers[0]?.email ?? 'guru@almizan.sch.id',
      Ruang: 'R.7A',
    },
    {
      Kelas: '7A SMP',
      Hari: 'Selasa',
      Jam_Ke: 1,
      Kode_Mapel: subjects[1]?.kode ?? 'BIN',
      Email_Guru: teachers[1]?.email ?? teachers[0]?.email ?? 'dewi.guru@almizan.sch.id',
      Ruang: 'R.7A',
    },
  ];

  const refRows = subjects.map((sb) => {
    const teacher = teachers.find((t) => t.id === sb.guruId);
    return {
      Kode_Mapel: sb.kode,
      Nama_Mapel: sb.nama,
      Guru_Pengampu_Default: teacher?.nama ?? '-',
      Email_Guru: teacher?.email ?? '-',
      Target_JP: sb.targetJpMinggu,
    };
  });

  const wb = XLSX.utils.book_new();
  const wsJadwal = XLSX.utils.json_to_sheet(sampleRows);
  wsJadwal['!cols'] = [
    { wch: 12 },
    { wch: 12 },
    { wch: 10 },
    { wch: 14 },
    { wch: 28 },
    { wch: 12 },
  ];
  XLSX.utils.book_append_sheet(wb, wsJadwal, 'Jadwal');

  const wsRef = XLSX.utils.json_to_sheet(refRows);
  wsRef['!cols'] = [
    { wch: 12 },
    { wch: 26 },
    { wch: 26 },
    { wch: 28 },
    { wch: 12 },
  ];
  XLSX.utils.book_append_sheet(wb, wsRef, 'Referensi_Kode');

  const wsDays = XLSX.utils.aoa_to_sheet([
    ['Hari Valid', 'Jam_Ke Valid'],
    ...HARI_SEKOLAH.map((h, i) => [h, i + 1]),
    ['', 7],
    ['', 8],
  ]);
  XLSX.utils.book_append_sheet(wb, wsDays, 'Panduan_Hari_Jam');

  XLSX.writeFile(wb, 'template_jadwal_pelajaran_almizan.xlsx');
}

export async function parseScheduleExcelFile(
  file: File,
  existingSchedules: ScheduleItem[],
  subjects: Subject[],
  teachers: UserAccount[],
): Promise<ParsedScheduleRow[]> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const sheetName =
    wb.SheetNames.find((n) => n.toLowerCase().includes('jadwal')) ??
    wb.SheetNames[0];
  const ws = wb.Sheets[sheetName];
  const rawObjects = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, {
    defval: '',
  });

  const existingClassSlot = new Set(
    existingSchedules.map((sc) => `${sc.kelas.toLowerCase()}|${sc.hari}|${sc.jamKe}`),
  );
  const existingTeacherSlot = new Set(
    existingSchedules.map((sc) => `${sc.guruId}|${sc.hari}|${sc.jamKe}`),
  );
  const fileClassSlot = new Set<string>();
  const fileTeacherSlot = new Set<string>();

  return rawObjects.map((raw, idx) => {
    const normalized: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(raw)) {
      normalized[normKey(k)] = v;
    }
    const rowNumber = idx + 2;
    const errors: string[] = [];

    const kelas = String(normalized.kelas ?? normalized.rombel ?? '').trim();
    const hari = parseHari(normalized.hari);
    const jamKe = Number(normalized.jam_ke ?? normalized.jam ?? normalized.jp ?? 0);
    const rawMapel = String(
      normalized.kode_mapel ?? normalized.mapel ?? normalized.mata_pelajaran ?? '',
    ).trim();
    const rawGuru = String(
      normalized.email_guru ?? normalized.guru ?? normalized.nama_guru ?? '',
    ).trim();
    const ruang = String(normalized.ruang ?? normalized.ruangan ?? '').trim() || undefined;

    if (!kelas) errors.push('Kelas wajib diisi');
    if (!hari) errors.push('Hari tidak valid (Senin–Sabtu)');
    if (!Number.isInteger(jamKe) || jamKe < 1 || jamKe > 8) {
      errors.push('Jam_Ke harus angka 1–8');
    }

    const subject = subjects.find(
      (sb) =>
        sb.kode.toLowerCase() === rawMapel.toLowerCase() ||
        sb.nama.toLowerCase() === rawMapel.toLowerCase(),
    );
    if (!subject) errors.push(`Mapel "${rawMapel || '-'}" tidak ditemukan`);

    let teacher = teachers.find(
      (t) =>
        t.email.toLowerCase() === rawGuru.toLowerCase() ||
        t.nama.toLowerCase() === rawGuru.toLowerCase(),
    );
    if (!teacher && subject && !rawGuru) {
      teacher = teachers.find((t) => t.id === subject.guruId);
    }
    if (!teacher) errors.push(`Guru "${rawGuru || '-'}" tidak ditemukan`);

    if (kelas && hari && jamKe >= 1 && jamKe <= 8) {
      const ck = `${kelas.toLowerCase()}|${hari}|${jamKe}`;
      if (existingClassSlot.has(ck)) {
        errors.push(`Bentrok: ${kelas} sudah ada jadwal ${hari} Jam ${jamKe}`);
      } else if (fileClassSlot.has(ck)) {
        errors.push(`Duplikat di file: ${kelas} ${hari} Jam ${jamKe}`);
      } else {
        fileClassSlot.add(ck);
      }
    }

    if (teacher && hari && jamKe >= 1 && jamKe <= 8) {
      const tk = `${teacher.id}|${hari}|${jamKe}`;
      if (existingTeacherSlot.has(tk)) {
        errors.push(`Bentrok guru: ${teacher.nama.split(',')[0]} sudah mengajar di ${hari} Jam ${jamKe}`);
      } else if (fileTeacherSlot.has(tk)) {
        errors.push(`Bentrok di file: ${teacher.nama.split(',')[0]} ${hari} Jam ${jamKe}`);
      } else {
        fileTeacherSlot.add(tk);
      }
    }

    return {
      rowNumber,
      kelas,
      hari,
      jamKe,
      subjectId: subject?.id ?? '',
      subjectLabel: subject ? `${subject.nama} (${subject.kode})` : rawMapel || '-',
      guruId: teacher?.id ?? '',
      guruLabel: teacher?.nama ?? (rawGuru || '-'),
      ruang,
      errors,
      valid: errors.length === 0,
    };
  });
}

// ==========================================
// 2. Template & Import Excel Silabus
// ==========================================

export interface ParsedSyllabusRow {
  rowNumber: number;
  subjectId: string;
  subjectLabel: string;
  kelas: string;
  semester: string;
  pertemuanKe: number;
  judulTopik: string;
  indikator: string;
  estimasiJp: number;
  status: SyllabusStatus;
  errors: string[];
  valid: boolean;
}

export function downloadSyllabusTemplateExcel(
  subjects: Subject[],
  semesterDefault: string,
): void {
  const sampleRows = [
    {
      Kode_Mapel: subjects[0]?.kode ?? 'MTK',
      Kelas: '8A SMP',
      Semester: semesterDefault,
      Pertemuan_Ke: 5,
      Judul_Topik: 'Teorema Pythagoras',
      Indikator: 'Menghitung panjang sisi segitiga siku-siku dan penerapannya.',
      Estimasi_JP: 4,
      Status: 'belum',
    },
    {
      Kode_Mapel: subjects[0]?.kode ?? 'MTK',
      Kelas: '8A SMP',
      Semester: semesterDefault,
      Pertemuan_Ke: 6,
      Judul_Topik: 'Lingkaran & Garis Singgung',
      Indikator: 'Menentukan luas juring, panjang busur, dan sudut keliling.',
      Estimasi_JP: 6,
      Status: 'belum',
    },
    {
      Kode_Mapel: subjects[3]?.kode ?? 'IPA',
      Kelas: '8A SMP',
      Semester: semesterDefault,
      Pertemuan_Ke: 3,
      Judul_Topik: 'Tekanan Zat & Penerapannya',
      Indikator: 'Menjelaskan hukum Pascal dan tekanan hidrostatis.',
      Estimasi_JP: 4,
      Status: 'berjalan',
    },
  ];

  const refRows = subjects.map((sb) => ({
    Kode_Mapel: sb.kode,
    Nama_Mapel: sb.nama,
    Kelompok: sb.kelompok,
  }));

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(sampleRows);
  ws['!cols'] = [
    { wch: 12 },
    { wch: 12 },
    { wch: 20 },
    { wch: 14 },
    { wch: 28 },
    { wch: 44 },
    { wch: 12 },
    { wch: 12 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Silabus');

  const wsRef = XLSX.utils.json_to_sheet(refRows);
  wsRef['!cols'] = [{ wch: 12 }, { wch: 28 }, { wch: 20 }];
  XLSX.utils.book_append_sheet(wb, wsRef, 'Referensi_Mapel');

  XLSX.writeFile(wb, 'template_silabus_almizan.xlsx');
}

export async function parseSyllabusExcelFile(
  file: File,
  subjects: Subject[],
  semesterDefault: string,
): Promise<ParsedSyllabusRow[]> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const sheetName =
    wb.SheetNames.find((n) => n.toLowerCase().includes('silabus')) ??
    wb.SheetNames[0];
  const ws = wb.Sheets[sheetName];
  const rawObjects = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, {
    defval: '',
  });

  const parseSylStatus = (v: unknown): SyllabusStatus => {
    const clean = String(v ?? '').trim().toLowerCase();
    if (clean.includes('selesai') || clean === 'done') return 'selesai';
    if (clean.includes('jalan') || clean.includes('proses')) return 'berjalan';
    return 'belum';
  };

  return rawObjects.map((raw, idx) => {
    const normalized: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(raw)) {
      normalized[normKey(k)] = v;
    }
    const rowNumber = idx + 2;
    const errors: string[] = [];

    const rawMapel = String(
      normalized.kode_mapel ?? normalized.mapel ?? normalized.mata_pelajaran ?? '',
    ).trim();
    const subject = subjects.find(
      (sb) =>
        sb.kode.toLowerCase() === rawMapel.toLowerCase() ||
        sb.nama.toLowerCase() === rawMapel.toLowerCase(),
    );
    if (!subject) errors.push(`Mapel "${rawMapel || '-'}" tidak ditemukan`);

    const kelas = String(normalized.kelas ?? normalized.rombel ?? '').trim();
    if (!kelas) errors.push('Kelas wajib diisi');

    const semester = String(normalized.semester ?? '').trim() || semesterDefault;
    const pertemuanKe = Number(
      normalized.pertemuan_ke ?? normalized.bab ?? normalized.urutan ?? idx + 1,
    );
    const judulTopik = String(
      normalized.judul_topik ?? normalized.topik ?? normalized.materi ?? '',
    ).trim();
    if (!judulTopik) errors.push('Judul topik wajib diisi');

    const indikator = String(
      normalized.indikator ?? normalized.capaian ?? normalized.deskripsi ?? '',
    ).trim();
    const estimasiJp = Math.max(
      1,
      Number(normalized.estimasi_jp ?? normalized.jp ?? 2) || 2,
    );
    const status = parseSylStatus(normalized.status);

    return {
      rowNumber,
      subjectId: subject?.id ?? '',
      subjectLabel: subject ? subject.nama : rawMapel || '-',
      kelas,
      semester,
      pertemuanKe: Number.isFinite(pertemuanKe) && pertemuanKe > 0 ? pertemuanKe : idx + 1,
      judulTopik,
      indikator,
      estimasiJp,
      status,
      errors,
      valid: errors.length === 0,
    };
  });
}

export function exportSyllabusExcel(
  items: SyllabusItem[],
  subjects: Subject[],
): void {
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));
  const rows = items.map((sy) => ({
    Kode_Mapel: subjectMap.get(sy.subjectId)?.kode ?? '-',
    Nama_Mapel: subjectMap.get(sy.subjectId)?.nama ?? '-',
    Kelas: sy.kelas,
    Semester: sy.semester,
    Pertemuan_Ke: sy.pertemuanKe,
    Judul_Topik: sy.judulTopik,
    Indikator: sy.indikator,
    Estimasi_JP: sy.estimasiJp,
    Status: sy.status,
    Tanggal_Selesai: sy.tanggalSelesai ?? '',
  }));
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, 'Silabus');
  XLSX.writeFile(wb, `silabus_almizan_${getTodayIso()}.xlsx`);
}

// ==========================================
// 3. Export Laporan Jam Mengajar (Harian/Mingguan/Bulanan)
// ==========================================

export interface TeachingSummaryExportRow {
  namaGuru: string;
  email: string;
  jpHarian: number;
  jpMingguan: number;
  jpBulanan: number;
  jpPenggantiBulanan: number;
  totalMenitBulanan: number;
  totalJamBulanan: string;
}

export function exportTeachingReportExcel(params: {
  summaryRows: TeachingSummaryExportRow[];
  logs: TeachingLog[];
  subjects: Subject[];
  users: UserAccount[];
  tanggalRef: string;
  bulanRef: string;
  durasiJpMenit: number;
}): void {
  const { summaryRows, logs, subjects, users, tanggalRef, bulanRef, durasiJpMenit } = params;
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));
  const userMap = new Map(users.map((u) => [u.id, u]));

  const wsSummary = XLSX.utils.json_to_sheet(
    summaryRows.map((r) => ({
      Nama_Guru: r.namaGuru,
      Email: r.email,
      [`JP_Harian_${tanggalRef}`]: r.jpHarian,
      JP_Mingguan: r.jpMingguan,
      [`JP_Bulanan_${bulanRef}`]: r.jpBulanan,
      JP_Sebagai_Pengganti_Bulanan: r.jpPenggantiBulanan,
      Total_Menit_Bulanan: r.totalMenitBulanan,
      Total_Jam_Bulanan: r.totalJamBulanan,
    })),
  );
  wsSummary['!cols'] = [
    { wch: 26 },
    { wch: 26 },
    { wch: 18 },
    { wch: 14 },
    { wch: 18 },
    { wch: 26 },
    { wch: 18 },
    { wch: 18 },
  ];

  const wsDetail = XLSX.utils.json_to_sheet(
    logs.map((l) => ({
      Tanggal: l.tanggal,
      Guru: userMap.get(l.guruId)?.nama ?? '-',
      Status_Mengajar: l.isPengganti ? 'Guru Pengganti' : 'Guru Tetap',
      Kelas: l.kelas,
      Mata_Pelajaran: subjectMap.get(l.subjectId)?.nama ?? '-',
      Jam_Ke: l.jamKeLabel,
      Jumlah_JP: l.jumlahJp,
      Durasi_Menit: l.jumlahJp * durasiJpMenit,
      Materi_Diajarkan: l.materiDiajarkan,
      Siswa_Hadir: l.jumlahHadir ?? '',
      Tidak_Hadir: l.jumlahTidakHadir ?? '',
      Catatan: l.catatanKelas ?? '',
    })),
  );
  wsDetail['!cols'] = [
    { wch: 12 },
    { wch: 24 },
    { wch: 16 },
    { wch: 10 },
    { wch: 22 },
    { wch: 12 },
    { wch: 10 },
    { wch: 14 },
    { wch: 40 },
    { wch: 12 },
    { wch: 12 },
    { wch: 30 },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Rekap_JP_Guru');
  XLSX.utils.book_append_sheet(wb, wsDetail, 'Detail_Laporan_Harian');
  XLSX.writeFile(wb, `laporan_mengajar_${bulanRef}.xlsx`);
}
