import {
  AppStateData,
  AppsScriptSettings,
  DEFAULT_ROLE_MENUS,
  ReportSettings,
  SubjectTeacher,
} from '../types';

export const DEFAULT_REPORT_SETTINGS: ReportSettings = {
  namaSekolah: 'Yayasan Tarbiyatul Quran Kepanjen',
  tahunAjaran: '2026/2027',
  semesterAktif: 'Ganjil',
  kotaRapor: 'Kepanjen, Malang',
  kepalaSekolah: '',
  nipKepalaSekolah: '',
  durasiJpMenit: 40,
  kkmDefault: 75,
  normalisasiBobotKosong: true,
  gabungNilaiPrOtomatis: true,
  weights: {
    pr: 20,
    ulangan_harian: 25,
    pts: 25,
    pas: 30,
    praktik: 0,
  },
  predicates: [
    { huruf: 'A', minNilai: 90, keterangan: 'Sangat Baik' },
    { huruf: 'B', minNilai: 80, keterangan: 'Baik' },
    { huruf: 'C', minNilai: 70, keterangan: 'Cukup' },
    { huruf: 'D', minNilai: 0, keterangan: 'Perlu Bimbingan' },
  ],
};

export const DEFAULT_APPS_SCRIPT_SETTINGS: AppsScriptSettings = {
  enabled: false,
  webAppUrl: '',
  rootFolderId: '',
  rootFolderName: 'Arsip_AlMizan_EduSuite',
  secretToken: '',
  ppdbFolderPattern: 'tahun_gelombang_pendaftar',
  financeFolderPattern: 'periode_kode_siswa',
  autoArchiveTransferProofs: true,
};

/**
 * State awal aplikasi produksi (TANPA data dummy).
 * Seluruh data diambil secara dinamis dari Supabase PostgreSQL.
 */
export const EMPTY_APP_DATA: AppStateData = {
  users: [],
  students: [],
  invoices: [],
  payments: [],
  paymentChannels: [],
  studentDeposits: {},
  academicProgress: [],
  hafalanProgress: [],
  bacaProgress: [],
  attendance: [],
  tahfidzConfigs: [],
  teachers: [],
  homerooms: [],
  classrooms: [],
  feeItems: [],
  subjects: [],
  subjectTeachers: [],
  schedules: [],
  substitutes: [],
  syllabus: [],
  homeworks: [],
  assessments: [],
  teachingLogs: [],
  reportSettings: DEFAULT_REPORT_SETTINGS,
  roleMenus: {
    admin: [...DEFAULT_ROLE_MENUS.admin],
    operator: [...DEFAULT_ROLE_MENUS.operator],
    keuangan: [...DEFAULT_ROLE_MENUS.keuangan],
    guru: [...DEFAULT_ROLE_MENUS.guru],
    ustadz: [...DEFAULT_ROLE_MENUS.ustadz],
    pelatih: [...DEFAULT_ROLE_MENUS.pelatih],
    wali: [...DEFAULT_ROLE_MENUS.wali],
  },
  appsScriptSettings: DEFAULT_APPS_SCRIPT_SETTINGS,
  ppdbWaves: [],
  ppdbPages: [],
  ppdbApplicants: [],
};
