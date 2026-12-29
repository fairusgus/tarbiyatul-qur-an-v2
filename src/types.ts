export type Role =
  | 'admin'
  | 'operator'
  | 'keuangan'
  | 'guru'
  | 'ustadz'
  | 'pelatih'
  | 'wali';

export function isAdminRole(role?: Role): boolean {
  return role === 'admin' || role === 'operator';
}

export type ProgramId = 'formal' | 'pesantren' | 'tahfidz' | 'sepak_bola';

export type MenuId =
  | 'dashboard'
  | 'santri'
  | 'guru_pegawai'
  | 'kelas'
  | 'akademik_kbm'
  | 'pengaturan_rapor'
  | 'keuangan'
  | 'pengaturan_biaya'
  | 'progres'
  | 'absensi'
  | 'ppdb'
  | 'rbac';

export interface MenuCatalogItem {
  id: MenuId;
  label: string;
  deskripsi: string;
  /** Menu inti yang tidak boleh dimatikan untuk peran tertentu agar tidak terkunci */
  alwaysOn?: boolean;
  adminOnlyRecommended?: boolean;
}

export const MENU_CATALOG: MenuCatalogItem[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    deskripsi: 'Ringkasan utama sesuai peran akun',
    alwaysOn: true,
  },
  {
    id: 'santri',
    label: 'Database Siswa',
    deskripsi: 'Data induk siswa, import CSV & tarif SPP',
    adminOnlyRecommended: true,
  },
  {
    id: 'guru_pegawai',
    label: 'Database Guru',
    deskripsi: 'Profil kepegawaian, jabatan & wali kelas',
    adminOnlyRecommended: true,
  },
  {
    id: 'kelas',
    label: 'Master Kelas',
    deskripsi: 'Rombel paralel (A–J), kapasitas & ruang',
    adminOnlyRecommended: true,
  },
  {
    id: 'akademik_kbm',
    label: 'Akademik & Jadwal',
    deskripsi: 'Jadwal KBM, pengganti, silabus, PR & rapor',
  },
  {
    id: 'pengaturan_rapor',
    label: 'Pengaturan Rapor',
    deskripsi: 'Bobot penilaian, KKM & identitas rapor',
    adminOnlyRecommended: true,
  },
  {
    id: 'keuangan',
    label: 'SPP & Iuran',
    deskripsi: 'Tagihan bulanan, tunggakan & verifikasi bayar',
  },
  {
    id: 'pengaturan_biaya',
    label: 'Pengaturan Biaya',
    deskripsi: 'Pos SPP, makan santri, asrama & tarif per tingkat',
    adminOnlyRecommended: true,
  },
  {
    id: 'progres',
    label: 'Progres & Tahfidz',
    deskripsi: 'Perkembangan akademik, tahfidz 30 juz & baca',
  },
  {
    id: 'absensi',
    label: 'Absensi Kegiatan',
    deskripsi: 'Presensi formal, pesantren, tahfidz & bola',
  },
  {
    id: 'ppdb',
    label: 'PPDB & Website',
    deskripsi: 'Website builder slug PPDB, gelombang otomatis, dokumen & arsip Drive',
    adminOnlyRecommended: true,
  },
  {
    id: 'rbac',
    label: 'Akun & Hak Akses',
    deskripsi: 'Kelola akun login & pengaturan menu peran',
    adminOnlyRecommended: true,
  },
];

export type RoleMenuPermissions = Record<Role, MenuId[]>;

export interface ProgramConfig {
  id: ProgramId;
  nama: string;
  singkat: string;
  tarif: number;
  deskripsi: string;
  jadwal: string;
}

export const PROGRAMS: Record<ProgramId, ProgramConfig> = {
  formal: {
    id: 'formal',
    nama: 'Sekolah Formal',
    singkat: 'Formal',
    tarif: 350000,
    deskripsi: 'Pendidikan kurikulum nasional SMP/SMA terintegrasi.',
    jadwal: 'Senin–Sabtu, 07.15–13.30',
  },
  pesantren: {
    id: 'pesantren',
    nama: 'Pesantren',
    singkat: 'Pesantren',
    tarif: 650000,
    deskripsi: 'Asrama, kajian kitab kuning, makan, dan pembinaan karakter.',
    jadwal: 'Harian / Mukim',
  },
  tahfidz: {
    id: 'tahfidz',
    nama: 'Program Tahfidz',
    singkat: 'Tahfidz',
    tarif: 150000,
    deskripsi: 'Halaqoh ziyadah, murojaah, dan tasmi’ Al-Qur’an bersanad.',
    jadwal: 'Ba’da Subuh & Ashar',
  },
  sepak_bola: {
    id: 'sepak_bola',
    nama: 'Akademi Sepak Bola',
    singkat: 'Sepak Bola',
    tarif: 200000,
    deskripsi: 'Pelatihan teknik dasar, taktik, fisik, dan liga pelajar.',
    jadwal: 'Selasa, Kamis & Sabtu, 15.45–17.30',
  },
};

export const PROGRAM_LIST: ProgramConfig[] = [
  PROGRAMS.formal,
  PROGRAMS.pesantren,
  PROGRAMS.tahfidz,
  PROGRAMS.sepak_bola,
];

export interface RoleMeta {
  id: Role;
  label: string;
  jabatan: string;
  ringkas: string;
  menus: MenuId[];
}

export const ROLE_META: Record<Role, RoleMeta> = {
  admin: {
    id: 'admin',
    label: 'Super Admin',
    jabatan: 'Administrator Utama',
    ringkas: 'Akses penuh seluruh modul & RBAC',
    menus: [
      'dashboard',
      'santri',
      'guru_pegawai',
      'kelas',
      'akademik_kbm',
      'pengaturan_rapor',
      'keuangan',
      'pengaturan_biaya',
      'progres',
      'absensi',
      'ppdb',
      'rbac',
    ],
  },
  operator: {
    id: 'operator',
    label: 'Admin',
    jabatan: 'Admin Operasional / TU',
    ringkas: 'Kelola siswa, guru, kelas, jadwal & absensi',
    menus: [
      'dashboard',
      'santri',
      'guru_pegawai',
      'kelas',
      'akademik_kbm',
      'pengaturan_rapor',
      'pengaturan_biaya',
      'absensi',
      'ppdb',
    ],
  },
  keuangan: {
    id: 'keuangan',
    label: 'Bendahara',
    jabatan: 'Bagian Keuangan',
    ringkas: 'Generate SPP, iuran & verifikasi bayar',
    menus: ['dashboard', 'santri', 'keuangan', 'pengaturan_biaya', 'ppdb'],
  },
  guru: {
    id: 'guru',
    label: 'Guru Formal',
    jabatan: 'Pendidik Sekolah Formal',
    ringkas: 'Jadwal, silabus, PR, ujian & rapor formal',
    menus: [
      'dashboard',
      'akademik_kbm',
      'pengaturan_rapor',
      'progres',
      'absensi',
    ],
  },
  ustadz: {
    id: 'ustadz',
    label: 'Musyrif Tahfidz',
    jabatan: 'Ustadz & Pembina Halaqoh',
    ringkas: 'Hafalan, membaca Qur’an & absensi pesantren',
    menus: ['dashboard', 'progres', 'absensi'],
  },
  pelatih: {
    id: 'pelatih',
    label: 'Pelatih Sepak Bola',
    jabatan: 'Pelatih Akademi',
    ringkas: 'Absensi latihan siswa akademi sepak bola',
    menus: ['dashboard', 'absensi'],
  },
  wali: {
    id: 'wali',
    label: 'Wali Murid',
    jabatan: 'Orang Tua / Wali Santri',
    ringkas: 'Multi-anak, jadwal, PR, rapor & tagihan',
    menus: ['dashboard', 'akademik_kbm', 'keuangan', 'progres', 'absensi'],
  },
};

export const ROLE_ORDER: Role[] = [
  'admin',
  'operator',
  'keuangan',
  'guru',
  'ustadz',
  'pelatih',
  'wali',
];

export const DEFAULT_ROLE_MENUS: RoleMenuPermissions = {
  admin: [...ROLE_META.admin.menus],
  operator: [...ROLE_META.operator.menus],
  keuangan: [...ROLE_META.keuangan.menus],
  guru: [...ROLE_META.guru.menus],
  ustadz: [...ROLE_META.ustadz.menus],
  pelatih: [...ROLE_META.pelatih.menus],
  wali: [...ROLE_META.wali.menus],
};

export interface UserAccount {
  id: string;
  nama: string;
  email: string;
  password?: string;
  role: Role;
  telepon: string;
  /** Nomor Induk Kependudukan (16 digit) — unik & dapat digunakan untuk login Wali Murid */
  nik?: string;
  /** Nomor Kartu Keluarga (16 digit) untuk pencocokan otomatis Wali-Anak */
  nkk?: string;
  aktif: boolean;
  /** Diisi jika role === 'wali' */
  anakIds?: string[];
  keterangan?: string;
  /** True jika password baru saja direset oleh Super Admin dan disarankan diganti user */
  mustChangePassword?: boolean;
  passwordUpdatedAt?: string;
}

export type EmploymentStatus =
  | 'Tetap (GTY)'
  | 'Kontrak'
  | 'Honorer (GTT)'
  | 'Tamu';

export const EMPLOYMENT_STATUS_LIST: EmploymentStatus[] = [
  'Tetap (GTY)',
  'Kontrak',
  'Honorer (GTT)',
  'Tamu',
];

export const DEFAULT_JABATAN_LIST: string[] = [
  'Kepala Sekolah',
  'Waka Kurikulum',
  'Waka Kesiswaan',
  'Wali Kelas',
  'Guru Mapel',
  'Musyrif Tahfidz',
  'Pembina Asrama',
  'Pelatih Ekskul',
  'Bendahara',
];

/** Profil kepegawaian & akademik guru/pegawai (terpisah dari akun login `UserAccount`) */
export interface TeacherProfile {
  id: string;
  /** Relasi opsional ke UserAccount. Kosong jika belum/tidak memiliki akun login. */
  userId?: string;
  /** Nomor Induk Pegawai (opsional, bisa null di database) */
  nip?: string;
  nama: string;
  jenisKelamin: 'L' | 'P';
  telepon: string;
  statusKepegawaian: EmploymentStatus;
  pendidikan?: string;
  tanggalBergabung?: string;
  /** Bisa memegang lebih dari satu jabatan sekaligus */
  jabatan: string[];
  /** Kompetensi mata pelajaran (bisa lebih dari satu mapel) */
  subjectIds: string[];
  aktif: boolean;
  catatan?: string;
}

/** Penugasan Wali Kelas terikat Tahun Ajaran agar arsip rapor lama tidak berubah */
export interface HomeroomAssignment {
  id: string;
  tahunAjaran: string;
  kelas: string;
  teacherId: string;
  catatan?: string;
}

export type EducationLevel = 'SD' | 'MI' | 'SMP' | 'MTs' | 'SMA' | 'MA';

export const EDUCATION_LEVELS: EducationLevel[] = [
  'SD',
  'MI',
  'SMP',
  'MTs',
  'SMA',
  'MA',
];

/** Master Kelas / Rombongan Belajar (Rombel) */
export interface Classroom {
  id: string;
  jenjang: EducationLevel;
  tingkat: number;
  paralel: string;
  /** Format standar, misal: "1A SD", "7A SMP", "10A SMA" */
  nama: string;
  kapasitas: number;
  ruang?: string;
  aktif: boolean;
}

export interface Student {
  id: string;
  nis: string;
  /** NIK siswa (opsional, 16 digit) */
  nik?: string;
  /** Nomor Kartu Keluarga (16 digit) untuk auto-tautkan Wali Murid */
  nkk?: string;
  /** True jika admin menautkan siswa ke wali dengan NKK berbeda (lintas KK) */
  isCrossNkkWali?: boolean;
  nama: string;
  jenisKelamin: 'L' | 'P';
  kelas: string;
  asrama?: string;
  tanggalLahir: string;
  waliId: string;
  programs: ProgramId[];
  diskonSpp: number;
  alasanDiskon?: string;
  status: 'aktif' | 'cuti' | 'lulus' | 'keluar' | 'drop_out';
  // Data diri tambahan
  tempatLahir?: string;
  alamat?: string;
  desa?: string;
  kecamatan?: string;
  kabupaten?: string;
  tahunMasuk?: number;
  // Data ayah
  namaBapak?: string;
  nikBapak?: string;
  pekerjaanAyah?: string;
  penghasilanAyah?: number;
  hpAyah?: string;
  nkkAyah?: string;
  // Data ibu
  namaIbu?: string;
  nikIbu?: string;
  pekerjaanIbu?: string;
  penghasilanIbu?: number;
  hpIbu?: string;
  nkkIbu?: string;
  // Lain-lain
  listrikPerBulan?: number;
}

export type InvoiceType = 'spp' | 'opsional';
export type InvoiceStatus =
  | 'belum_bayar'
  | 'sebagian'
  | 'menunggu_verifikasi'
  | 'lunas'
  | 'ditolak';

export type PaymentMethod = 'transfer' | 'tunai' | 'deposit';
export type PaymentStatus = 'menunggu_verifikasi' | 'disetujui' | 'ditolak';
export type PaymentChannelType = 'bank' | 'ewallet' | 'qris';

/** Kanal resmi penerima pembayaran sekolah (rekening bank, e-wallet, QRIS statis) */
export interface PaymentChannel {
  id: string;
  tipe: PaymentChannelType;
  provider: string;
  /** No. rekening (bank), no. HP/akun (ewallet), atau NMID (qris, opsional) */
  nomor?: string;
  atasNama: string;
  peruntukan?: string;
  instruksi?: string;
  qrisDataUrl?: string;
  qrisFileName?: string;
  isDefault: boolean;
  aktif: boolean;
}

export interface PaymentProofFile {
  id: string;
  nama: string;
  dataUrl: string;
  driveUrl?: string;
  driveFileId?: string;
  driveFolderPath?: string;
  storageMode?: 'apps_script' | 'local';
}

export interface PaymentAllocation {
  invoiceId: string;
  nominal: number;
}

/** Transaksi pembayaran (mendukung cicilan, multi-bukti transfer, bayar gabungan multi-bulan, & deposit) */
export interface PaymentRecord {
  id: string;
  kode: string;
  waliId?: string;
  metode: PaymentMethod;
  /** Snapshot kanal tujuan pembayaran (bank/e-wallet/QRIS) untuk memudahkan cek mutasi Bendahara */
  paymentChannelId?: string;
  paymentChannelLabel?: string;
  tanggalBayar: string;
  totalNominal: number;
  allocations: PaymentAllocation[];
  /** Kelebihan transfer / bayar di muka yang disimpan ke saldo deposit siswa */
  depositAdded: number;
  studentIdForDeposit?: string;
  /** Bisa melampirkan 1 atau lebih foto bukti transfer dalam 1 transaksi */
  proofs: PaymentProofFile[];
  catatan?: string;
  status: PaymentStatus;
  catatanVerifikasi?: string;
  diverifikasiOleh?: string;
  tanggalVerifikasi?: string;
  createdAt: string;
}

export type OptionalTargetMode = 'semua' | 'program' | 'perorangan';

export interface Invoice {
  id: string;
  kode: string;
  studentId: string;
  tipe: InvoiceType;
  judul: string;
  periode: string; // e.g. '2026-12' atau 'Insidental'
  rincian: { label: string; nominal: number }[];
  subtotal: number;
  diskon: number;
  total: number;
  jatuhTempo: string;
  status: InvoiceStatus;
  targetMode?: OptionalTargetMode;
  targetProgram?: ProgramId;
  createdAt: string;
  // Data bukti transfer lama (opsional untuk kompatibilitas migrasi)
  buktiTransferDataUrl?: string;
  buktiTransferNama?: string;
  catatanTransfer?: string;
  tanggalTransfer?: string;
  // Verifikasi keuangan/admin
  catatanVerifikasi?: string;
  diverifikasiOleh?: string;
  tanggalVerifikasi?: string;
}

export interface AcademicProgress {
  id: string;
  studentId: string;
  mapel: string;
  nilai: number;
  semester: string;
  tanggal: string;
  catatan: string;
  dicatatOleh: string;
}

export type HafalanKategori = 'Ziyadah' | 'Murojaah' | 'Tasmi’';
export type HafalanPredikat =
  | 'Mumtaz'
  | 'Jayyid Jiddan'
  | 'Jayyid'
  | 'Perlu Pengulangan';
export type HafalanAccStatus = 'disetujui' | 'perlu_ulang' | 'menunggu';

export interface HafalanProgress {
  id: string;
  studentId: string;
  juz: number;
  surah: string;
  ayat: string;
  kategori: HafalanKategori;
  predikat: HafalanPredikat;
  tanggal: string;
  catatan: string;
  dicatatOleh: string;
  // Integrasi master Al-Qur'an & ACC bertahap Ustadz
  surahNomor?: number;
  ayatMulai?: number;
  ayatSelesai?: number;
  segmentKey?: string;
  accStatus?: HafalanAccStatus;
  accOleh?: string;
  accTanggal?: string;
  /** Penanda ujian Tasmi' 1 Juz penuh sebagai syarat wajib membuka Juz berikutnya */
  isTasmiJuz?: boolean;
}

export interface TahfidzStudentConfig {
  studentId: string;
  urutan: 'pesantren' | 'mushaf';
  /** Juz awal aktif (untuk santri pindahan, juz sebelum ini dianggap sudah lulus/terbuka) */
  juzAwal: number;
  catatan?: string;
}

export type BacaPredikat =
  | 'Sangat Baik'
  | 'Baik'
  | 'Cukup'
  | 'Perlu Bimbingan';

export interface BacaProgress {
  id: string;
  studentId: string;
  level: string; // e.g. 'Iqro 4', 'Tahsin Al-Qur’an'
  halaman: string;
  predikat: BacaPredikat;
  tanggal: string;
  catatan: string;
  dicatatOleh: string;
}

export type AttendanceStatus = 'hadir' | 'izin' | 'sakit' | 'alpa';

export interface AttendanceRecord {
  id: string;
  tanggal: string; // YYYY-MM-DD
  sesi: ProgramId;
  studentId: string;
  status: AttendanceStatus;
  catatan?: string;
  dicatatOleh: string;
}

// ==========================================
// Modul Akademik Sekolah Formal (KBM & Rapor)
// ==========================================

export type HariSekolah =
  | 'Senin'
  | 'Selasa'
  | 'Rabu'
  | 'Kamis'
  | 'Jumat'
  | 'Sabtu';

export const HARI_SEKOLAH: HariSekolah[] = [
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
];

export interface JamSlot {
  id?: string;
  jamKe: number;
  mulai: string;
  selesai: string;
  label: string;
  isBreak?: boolean;
  programId?: string; // 'semua' atau spesifik
}

export const JAM_SLOTS: JamSlot[] = [
  { jamKe: 1, mulai: '07:15', selesai: '07:55', label: 'Jam 1' },
  { jamKe: 2, mulai: '07:55', selesai: '08:35', label: 'Jam 2' },
  { jamKe: 3, mulai: '08:35', selesai: '09:15', label: 'Jam 3' },
  { jamKe: 4, mulai: '09:35', selesai: '10:15', label: 'Jam 4' },
  { jamKe: 5, mulai: '10:15', selesai: '10:55', label: 'Jam 5' },
  { jamKe: 6, mulai: '10:55', selesai: '11:35', label: 'Jam 6' },
  { jamKe: 7, mulai: '12:15', selesai: '12:55', label: 'Jam 7' },
  { jamKe: 8, mulai: '12:55', selesai: '13:35', label: 'Jam 8' },
];

export interface Subject {
  id: string;
  kode: string;
  nama: string;
  targetJpMinggu: number;
  kkm: number;
  kelas: string[];
  program: string[];
}

export interface SubjectTeacher {
  subjectId: string;
  teacherId: string;
}

export interface ScheduleItem {
  id: string;
  kelas: string;
  hari: HariSekolah;
  jamKe: number;
  subjectId: string;
  guruId: string;
  ruang?: string;
}

export type SubstituteReason =
  | 'Sakit'
  | 'Izin'
  | 'Dinas Luar'
  | 'Keperluan Keluarga'
  | 'Lainnya';

export type SubstituteStatus =
  | 'menunggu'
  | 'disetujui'
  | 'ditolak'
  | 'selesai'
  | 'dibatalkan';

export interface SubstituteRecord {
  id: string;
  tanggal: string; // YYYY-MM-DD
  scheduleId: string;
  guruAsliId: string;
  guruPenggantiId: string;
  alasan: SubstituteReason;
  materiTitipan?: string;
  status: SubstituteStatus;
  dibuatOleh: string;
  disetujuiOleh?: string;
  tanggalPersetujuan?: string;
  catatanAdmin?: string;
}

export interface TeachingLog {
  id: string;
  tanggal: string; // YYYY-MM-DD
  scheduleId?: string;
  kelas: string;
  subjectId: string;
  guruId: string;
  isPengganti: boolean;
  substituteId?: string;
  jumlahJp: number;
  jamKeLabel: string;
  materiDiajarkan: string;
  topikSilabusId?: string;
  tandaiSilabusSelesai?: boolean;
  jumlahHadir?: number;
  jumlahTidakHadir?: number;
  catatanKelas?: string;
  createdAt: string;
}

export type SyllabusStatus = 'belum' | 'berjalan' | 'selesai';

export interface SyllabusItem {
  id: string;
  subjectId: string;
  kelas: string;
  semester: string;
  pertemuanKe: number;
  judulTopik: string;
  indikator: string;
  estimasiJp: number;
  status: SyllabusStatus;
  tanggalSelesai?: string;
}

export type HomeworkSubStatus = 'belum' | 'terkumpul' | 'terlambat' | 'dinilai';

export interface HomeworkSubmission {
  studentId: string;
  status: HomeworkSubStatus;
  nilai?: number;
  catatan?: string;
  tanggalKumpul?: string;
}

export interface Homework {
  id: string;
  subjectId: string;
  kelas: string;
  judul: string;
  instruksi: string;
  tanggalDiberikan: string;
  tenggat: string;
  dibuatOleh: string;
  published: boolean;
  submissions: HomeworkSubmission[];
}

export type AssessmentType =
  | 'pr'
  | 'ulangan_harian'
  | 'pts'
  | 'pas'
  | 'praktik';

export const ASSESSMENT_TYPE_LABEL: Record<AssessmentType, string> = {
  pr: 'PR / Tugas',
  ulangan_harian: 'Ulangan Harian',
  pts: 'PTS (Tengah Semester)',
  pas: 'PAS (Akhir Semester)',
  praktik: 'Praktik',
};

export interface Assessment {
  id: string;
  subjectId: string;
  kelas: string;
  semester: string;
  tipe: AssessmentType;
  judul: string;
  tanggal: string;
  published: boolean;
  dibuatOleh: string;
  /** Peta studentId -> nilai 0..100 */
  scores: Record<string, number>;
}

export interface ReportWeights {
  pr: number;
  ulangan_harian: number;
  pts: number;
  pas: number;
  praktik: number;
}

export interface ReportPredicateRule {
  huruf: 'A' | 'B' | 'C' | 'D';
  minNilai: number;
  keterangan: string;
}

export interface ReportSettings {
  namaSekolah: string;
  tahunAjaran: string;
  semesterAktif: string;
  kotaRapor: string;
  kepalaSekolah: string;
  nipKepalaSekolah: string;
  durasiJpMenit: number;
  kkmDefault: number;
  /** Jika true, komponen yang belum ada nilainya dinormalisasi otomatis agar bobot total tetap 100%. */
  normalisasiBobotKosong: boolean;
  /** Jika true, nilai PR yang sudah dinilai otomatis ikut dihitung pada komponen PR / Tugas. */
  gabungNilaiPrOtomatis: boolean;
  weights: ReportWeights;
  predicates: ReportPredicateRule[];
}

export type FeeCategory = 'bulanan' | 'sekali_bayar';

export interface FeeTierOverride {
  jenjang: EducationLevel;
  tingkat: number;
  nominal: number;
}

/** Komponen master biaya sekolah/pesantren (SPP, Uang Makan, Asrama, Laundry, dll.) */
export interface FeeItem {
  id: string;
  nama: string;
  kategori: FeeCategory;
  nominalDefault: number;
  targetMode: 'semua' | 'program';
  targetProgram?: ProgramId;
  /** Tarif khusus saat naik kelas (mis. Kelas 7 vs 8 vs 9 SMP vs 10 SMA) */
  tierOverrides: FeeTierOverride[];
  /** Tahun ajaran berlaku (mis. "2026/2027"). Kosong = berlaku terus. */
  tahunAjaran?: string;
  aktif: boolean;
  deskripsi?: string;
}

// ==========================================
// Pengaturan Global Google Apps Script Storage
// ==========================================

export type AppsScriptPpdbFolderPattern =
  | 'tahun_gelombang_pendaftar'
  | 'slug_pendaftar'
  | 'pendaftar_saja';

export type AppsScriptFinanceFolderPattern =
  | 'periode_kode_siswa'
  | 'tahun_bulan'
  | 'siswa_periode';

export interface AppsScriptSettings {
  enabled: boolean;
  webAppUrl: string;
  rootFolderId: string;
  rootFolderName: string;
  secretToken?: string;
  ppdbFolderPattern: AppsScriptPpdbFolderPattern;
  financeFolderPattern: AppsScriptFinanceFolderPattern;
  autoArchiveTransferProofs: boolean;
  lastTestedAt?: string;
  lastTestOk?: boolean;
  lastTestMessage?: string;
}

// ==========================================
// Modul PPDB Berbasis Slug & Website Builder
// ==========================================

export type PpdbWaveComputedStatus = 'upcoming' | 'open' | 'closed';
export type PpdbWaveManualOverride = 'auto' | 'force_open' | 'force_closed';

export interface PpdbWave {
  id: string;
  nama: string;
  kode: string;
  tahunAjaran: string;
  tanggalMulai: string;
  tanggalSelesai: string;
  kuota: number;
  biayaPendaftaran: number;
  potonganEarlyBird: number;
  deskripsi?: string;
  manualOverride: PpdbWaveManualOverride;
}

export interface PpdbDocumentRequirement {
  id: string;
  kode: string;
  nama: string;
  wajib: boolean;
  format: string;
  keterangan?: string;
}

export interface PpdbDocumentFile {
  requirementId: string;
  kode: string;
  namaDokumen: string;
  fileName: string;
  mimeType: string;
  dataUrl: string;
  driveUrl?: string;
  driveFileId?: string;
  driveFolderPath?: string;
  storageMode: 'apps_script' | 'local';
  uploadedAt: string;
  verifikasiStatus: 'menunggu' | 'valid' | 'perlu_revisi';
  catatanVerifikasi?: string;
}

export type PpdbBlockType =
  | 'hero'
  | 'photo_slider'
  | 'wave_schedule'
  | 'programs'
  | 'fees'
  | 'requirements'
  | 'faq'
  | 'registration_form'
  | 'contact';

export interface PpdbSlidePhoto {
  id: string;
  url: string;
  judul: string;
  keterangan?: string;
}

export interface PpdbBuilderBlock {
  id: string;
  type: PpdbBlockType;
  title: string;
  subtitle?: string;
  enabled: boolean;
}

export interface PpdbFaqItem {
  id: string;
  pertanyaan: string;
  jawaban: string;
}

export type PpdbThemeColor = 'emerald' | 'slate' | 'amber' | 'sky';

export interface PpdbPageConfig {
  id: string;
  slug: string;
  judul: string;
  subjudul: string;
  badgeTeks: string;
  aktif: boolean;
  themeColor: PpdbThemeColor;
  heroImageUrl?: string;
  slidePhotos?: PpdbSlidePhoto[];
  autoWaveByDateNow: boolean;
  pinnedWaveId?: string;
  targetJenjangList: EducationLevel[];
  allowedPrograms: ProgramId[];
  contactWhatsapp: string;
  contactEmail: string;
  alamatKampus: string;
  jamOperasional?: string;
  mapsUrl?: string;
  footerCatatan?: string;
  documentRequirements: PpdbDocumentRequirement[];
  faqItems: PpdbFaqItem[];
  blocks: PpdbBuilderBlock[];
  updatedAt: string;
}

export type PpdbApplicantStatus =
  | 'baru'
  | 'verifikasi_berkas'
  | 'jadwal_tes'
  | 'diterima'
  | 'cadangan'
  | 'ditolak';

export interface PpdbApplicant {
  id: string;
  kodeRegistrasi: string;
  pageId: string;
  pageSlug: string;
  waveId: string;
  waveNama: string;
  // Data lengkap calon siswa
  namaLengkap: string;
  /** Nomor Kartu Keluarga (16 digit) untuk sinkronisasi otomatis ke akun Wali */
  nkk?: string;
  nik: string;
  nisn?: string;
  jenisKelamin: 'L' | 'P';
  tempatLahir: string;
  tanggalLahir: string;
  anakKe?: number;
  jumlahSaudara?: number;
  alamatLengkap: string;
  kota: string;
  asalSekolah: string;
  jenjangTujuan: EducationLevel;
  tingkatTujuan: number;
  programs: ProgramId[];
  ukuranSeragam?: 'S' | 'M' | 'L' | 'XL' | 'XXL';
  catatanKesehatan?: string;
  // Data lengkap orang tua / wali
  namaAyah: string;
  pekerjaanAyah?: string;
  namaIbu: string;
  pekerjaanIbu?: string;
  namaWali: string;
  hubunganWali: string;
  nikWali?: string;
  penghasilanWali?: string;
  noWhatsapp: string;
  emailWali?: string;
  // Dokumen pendukung & biaya pendaftaran
  documents: PpdbDocumentFile[];
  biayaPendaftaran: number;
  paymentChannelId?: string;
  paymentChannelLabel?: string;
  paymentProof?: PaymentProofFile;
  paymentVerified: boolean;
  // Status seleksi & konversi siswa aktif
  status: PpdbApplicantStatus;
  jadwalTes?: string;
  nilaiSeleksi?: string;
  catatanPanitia?: string;
  catatanPendaftar?: string;
  convertedStudentId?: string;
  convertedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AppStateData {
  users: UserAccount[];
  students: Student[];
  invoices: Invoice[];
  payments: PaymentRecord[];
  /** Kanal resmi penerima pembayaran (bank, e-wallet, QRIS) */
  paymentChannels: PaymentChannel[];
  /** Peta studentId -> saldo deposit/titipan bayar di muka (Rp) */
  studentDeposits: Record<string, number>;
  academicProgress: AcademicProgress[];
  hafalanProgress: HafalanProgress[];
  bacaProgress: BacaProgress[];
  attendance: AttendanceRecord[];
  tahfidzConfigs: TahfidzStudentConfig[];
  teachers: TeacherProfile[];
  homerooms: HomeroomAssignment[];
  classrooms: Classroom[];
  feeItems: FeeItem[];
  // Akademik Sekolah Formal
  subjects: Subject[];
  subjectTeachers: SubjectTeacher[];
  schedules: ScheduleItem[];
  substitutes: SubstituteRecord[];
  syllabus: SyllabusItem[];
  homeworks: Homework[];
  assessments: Assessment[];
  teachingLogs: TeachingLog[];
  reportSettings: ReportSettings;
  jamSlots: JamSlot[];
  roleMenus: RoleMenuPermissions;
  // Global Apps Script Storage & PPDB
  appsScriptSettings: AppsScriptSettings;
  ppdbWaves: PpdbWave[];
  ppdbPages: PpdbPageConfig[];
  ppdbApplicants: PpdbApplicant[];
}
