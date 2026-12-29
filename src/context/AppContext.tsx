import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  AcademicProgress,
  AppStateData,
  AppsScriptSettings,
  Assessment,
  AttendanceRecord,
  AttendanceStatus,
  BacaProgress,
  Classroom,
  DEFAULT_ROLE_MENUS,
  EducationLevel,
  FeeItem,
  HafalanAccStatus,
  HafalanProgress,
  HomeroomAssignment,
  Homework,
  HomeworkSubmission,
  Invoice,
  MENU_CATALOG,
  MenuId,
  OptionalTargetMode,
  PaymentAllocation,
  PaymentChannel,
  PaymentMethod,
  PaymentProofFile,
  PaymentRecord,
  PpdbApplicant,
  PpdbPageConfig,
  PpdbWave,
  ProgramId,
  ROLE_META,
  ROLE_ORDER,
  ReportSettings,
  Role,
  RoleMenuPermissions,
  ScheduleItem,
  Student,
  Subject,
  SubjectTeacher,
  SubstituteRecord,
  SyllabusItem,
  TahfidzStudentConfig,
  TeacherProfile,
  TeachingLog,
  UserAccount,
  isAdminRole,
} from '../types';
import { EMPTY_APP_DATA } from '../data/seed';
import { createEphemeralSupabaseClient, isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  checkHasAnyUsers,
  dbDeleteById,
  dbInsertPaymentRecord,
  dbInsertPpdbApplicant,
  dbInsertTeachingLog,
  dbSaveAppsScriptSettings,
  dbSaveAssessmentScores,
  dbSaveAttendanceBatch,
  dbSaveHomeworkSubmissions,
  dbSaveReportSettings,
  dbSaveRoleMenu,
  dbSyncGuardianLinks,
  dbUpdatePpdbApplicant,
  dbUpdateStudentDeposit,
  dbUpsertAcademicProgress,
  dbUpsertAssessment,
  dbUpsertBacaProgress,
  dbUpsertClassroom,
  dbUpsertFeeItem,
  dbUpsertHafalanProgress,
  dbUpsertHomeroom,
  dbUpsertHomework,
  dbUpsertInvoices,
  dbUpsertPaymentChannel,
  dbUpsertPpdbPage,
  dbUpsertPpdbWave,
  dbUpsertSchedules,
  dbUpsertStudent,
  dbUpsertSubject,
  dbSyncSubjectTeachers,
  dbUpsertSubstitute,
  dbUpsertSyllabusItems,
  dbUpsertTahfidzConfig,
  dbUpsertTeacher,
  dbUpsertUserProfile,
  fetchAuthenticatedAppData,
  fetchPublicPpdbData,
} from '../services/supabaseSync';
import { formatPeriode, generateId, getTodayIso } from '../utils/format';
import {
  calculateStudentMonthlyFees,
  getInvoicePaymentSummary,
} from '../utils/fees';
import { ImportStudentInput } from '../utils/studentCsv';
import { formatClassroomName, getParalelRange } from '../utils/classrooms';
import { slugifyPpdb } from '../utils/ppdb';
import {
  findWaliByNkk,
  getWaliLinkedChildren,
  isCrossNkkLink,
  normalizeIdentityNumber,
} from '../utils/family';

export interface ToastItem {
  id: string;
  pesan: string;
  tipe: 'sukses' | 'info' | 'error';
}

interface AppContextValue {
  data: AppStateData;
  currentUser: UserAccount | null;
  authLoading: boolean;
  supabaseReady: boolean;
  hasExistingUsers: boolean | null;
  activeMenu: MenuId;
  setActiveMenu: (menu: MenuId) => void;
  selectedChildId: string;
  setSelectedChildId: (id: string) => void;
  waliChildren: Student[];
  toasts: ToastItem[];
  showToast: (pesan: string, tipe?: ToastItem['tipe']) => void;
  dismissToast: (id: string) => void;
  refreshData: () => Promise<void>;

  // Auth Supabase (Tanpa Auto-Login / Switch Peran)
  loginWithEmail: (
    identifier: string,
    password: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  registerFirstAdmin: (payload: {
    nama: string;
    email: string;
    password: string;
    telepon: string;
    nik?: string;
  }) => Promise<{ ok: boolean; error?: string; needsEmailVerification?: boolean }>;
  logout: () => Promise<void>;
  changeOwnPassword: (
    currentPassword: string,
    newPassword: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  adminResetUserPassword: (
    targetUserId: string,
    newPassword: string,
    requireChangeOnLogin?: boolean,
  ) => Promise<{ ok: boolean; error?: string }>;

  // Database Siswa & Program
  addStudent: (payload: Omit<Student, 'id'>) => void;
  updateStudent: (id: string, payload: Partial<Omit<Student, 'id'>>) => void;
  deleteStudent: (id: string) => void;
  importStudents: (
    rows: ImportStudentInput[],
    duplicateMode: 'skip' | 'update',
  ) => Promise<{ added: number; updated: number; skipped: number; createdWali: number }>;

  // Keuangan: SPP & Iuran Opsional
  generateMonthlySpp: (periode: string, jatuhTempo: string) => number;
  createOptionalFee: (payload: {
    judul: string;
    nominal: number;
    jatuhTempo: string;
    keterangan: string;
    targetMode: OptionalTargetMode;
    targetProgram?: ProgramId;
    targetStudentIds?: string[];
  }) => number;
  issueOneTimeFee: (feeId: string, jatuhTempo: string) => number;
  uploadPaymentProof: (
    invoiceId: string,
    payload: {
      dataUrl: string;
      fileName: string;
      catatanTransfer: string;
      tanggalTransfer: string;
    },
  ) => void;
  verifyPayment: (
    invoiceId: string,
    keputusan: 'lunas' | 'ditolak',
    catatanVerifikasi: string,
  ) => void;
  submitPayment: (payload: {
    metode: PaymentMethod;
    paymentChannelId?: string;
    paymentChannelLabel?: string;
    tanggalBayar: string;
    totalNominal: number;
    allocations: PaymentAllocation[];
    depositAdded?: number;
    studentIdForDeposit?: string;
    proofs: PaymentProofFile[];
    catatan?: string;
    autoApprove?: boolean;
  }) => void;
  verifyPaymentRecord: (
    paymentId: string,
    keputusan: 'disetujui' | 'ditolak',
    catatanVerifikasi: string,
  ) => void;
  applyDepositToInvoice: (invoiceId: string, nominal?: number) => void;
  deleteInvoice: (invoiceId: string) => void;

  // Pengaturan Komponen Biaya & Tarif Per Tingkat
  addFeeItem: (payload: Omit<FeeItem, 'id'>) => void;
  updateFeeItem: (id: string, payload: Partial<Omit<FeeItem, 'id'>>) => void;
  deleteFeeItem: (id: string) => void;

  // Master Rekening Bank, E-Wallet & QRIS
  addPaymentChannel: (payload: Omit<PaymentChannel, 'id'>) => void;
  updatePaymentChannel: (id: string, payload: Partial<Omit<PaymentChannel, 'id'>>) => void;
  deletePaymentChannel: (id: string) => void;
  setDefaultPaymentChannel: (id: string) => void;

  // Progres Perkembangan
  addAcademic: (payload: Omit<AcademicProgress, 'id' | 'dicatatOleh'>) => void;
  updateAcademic: (id: string, payload: Partial<Omit<AcademicProgress, 'id'>>) => void;
  deleteAcademic: (id: string) => void;

  addHafalan: (payload: Omit<HafalanProgress, 'id' | 'dicatatOleh'>) => void;
  updateHafalan: (id: string, payload: Partial<Omit<HafalanProgress, 'id'>>) => void;
  accHafalan: (id: string, keputusan: HafalanAccStatus, catatan?: string) => void;
  deleteHafalan: (id: string) => void;
  updateTahfidzConfig: (config: TahfidzStudentConfig) => void;

  addBaca: (payload: Omit<BacaProgress, 'id' | 'dicatatOleh'>) => void;
  updateBaca: (id: string, payload: Partial<Omit<BacaProgress, 'id'>>) => void;
  deleteBaca: (id: string) => void;

  // Absensi
  saveAttendanceBatch: (
    tanggal: string,
    sesi: ProgramId,
    entries: { studentId: string; status: AttendanceStatus; catatan?: string }[],
  ) => void;

  // RBAC & Users
  addUser: (
    payload: Omit<UserAccount, 'id'>,
  ) => Promise<{ ok: boolean; error?: string; user?: UserAccount }>;
  updateUser: (id: string, payload: Partial<Omit<UserAccount, 'id'>>) => void;
  deleteUser: (id: string) => void;
  getAllowedMenus: (role: Role) => MenuId[];
  toggleRoleMenu: (role: Role, menuId: MenuId) => void;
  resetRoleMenus: (role?: Role) => void;

  // Database Guru/Pegawai & Wali Kelas
  addTeacher: (
    payload: Omit<TeacherProfile, 'id'>,
    createLogin?: { email: string; password: string; role: Role },
  ) => Promise<void>;
  updateTeacher: (
    id: string,
    payload: Partial<Omit<TeacherProfile, 'id'>>,
    createLogin?: { email: string; password: string; role: Role },
  ) => Promise<void>;
  deleteTeacher: (id: string) => void;

  addHomeroom: (payload: Omit<HomeroomAssignment, 'id'>) => void;
  updateHomeroom: (id: string, payload: Partial<Omit<HomeroomAssignment, 'id'>>) => void;
  deleteHomeroom: (id: string) => void;

  // Master Kelas & Rombel (A–J)
  addClassroom: (payload: Omit<Classroom, 'id'>) => void;
  generateClassrooms: (payload: {
    jenjang: EducationLevel;
    tingkat: number;
    paralelAwal: string;
    paralelAkhir: string;
    kapasitas: number;
    ruangPrefix?: string;
  }) => { created: number; skipped: number };
  updateClassroom: (id: string, payload: Partial<Omit<Classroom, 'id'>>) => void;
  deleteClassroom: (id: string) => void;

  // Akademik Sekolah Formal (KBM & Rapor)
  addSubject: (payload: Omit<Subject, 'id'>) => void;
  updateSubject: (id: string, payload: Partial<Omit<Subject, 'id'>>) => void;
  deleteSubject: (id: string) => void;

  addSchedule: (payload: Omit<ScheduleItem, 'id'>) => void;
  updateSchedule: (id: string, payload: Partial<Omit<ScheduleItem, 'id'>>) => void;
  deleteSchedule: (id: string) => void;
  importSchedules: (rows: Omit<ScheduleItem, 'id'>[]) => number;

  addSubstitute: (payload: Omit<SubstituteRecord, 'id' | 'dibuatOleh'>) => void;
  updateSubstitute: (id: string, payload: Partial<Omit<SubstituteRecord, 'id'>>) => void;
  reviewSubstitute: (
    id: string,
    keputusan: 'disetujui' | 'ditolak',
    opts?: { guruPenggantiId?: string; catatanAdmin?: string },
  ) => void;
  deleteSubstitute: (id: string) => void;

  addSyllabus: (payload: Omit<SyllabusItem, 'id'>) => void;
  updateSyllabus: (id: string, payload: Partial<Omit<SyllabusItem, 'id'>>) => void;
  deleteSyllabus: (id: string) => void;
  importSyllabus: (rows: Omit<SyllabusItem, 'id'>[]) => number;

  addTeachingLog: (payload: Omit<TeachingLog, 'id' | 'createdAt'>) => void;
  deleteTeachingLog: (id: string) => void;

  addHomework: (payload: Omit<Homework, 'id' | 'dibuatOleh' | 'submissions'>) => void;
  updateHomework: (id: string, payload: Partial<Omit<Homework, 'id'>>) => void;
  deleteHomework: (id: string) => void;
  saveHomeworkSubmissions: (homeworkId: string, submissions: HomeworkSubmission[]) => void;

  addAssessment: (payload: Omit<Assessment, 'id' | 'dibuatOleh' | 'scores'>) => void;
  updateAssessment: (id: string, payload: Partial<Omit<Assessment, 'id'>>) => void;
  deleteAssessment: (id: string) => void;
  saveAssessmentScores: (assessmentId: string, scores: Record<string, number>) => void;

  updateReportSettings: (settings: ReportSettings) => void;

  // Subject-Teacher junction for multi-guru assignment
  syncSubjectTeachers: (subjectId: string, teacherIds: string[]) => Promise<void>;

  // Global Apps Script Storage & PPDB
  updateAppsScriptSettings: (payload: Partial<AppsScriptSettings>) => void;
  addPpdbWave: (payload: Omit<PpdbWave, 'id'>) => void;
  updatePpdbWave: (id: string, payload: Partial<Omit<PpdbWave, 'id'>>) => void;
  deletePpdbWave: (id: string) => void;
  addPpdbPage: (payload: Omit<PpdbPageConfig, 'id' | 'updatedAt'>) => PpdbPageConfig;
  updatePpdbPage: (id: string, payload: Partial<Omit<PpdbPageConfig, 'id'>>) => void;
  deletePpdbPage: (id: string) => void;
  submitPpdbApplicant: (
    payload: Omit<
      PpdbApplicant,
      'id' | 'kodeRegistrasi' | 'createdAt' | 'updatedAt' | 'status' | 'paymentVerified'
    >,
  ) => Promise<PpdbApplicant | null>;
  updatePpdbApplicant: (id: string, payload: Partial<Omit<PpdbApplicant, 'id'>>) => void;
  deletePpdbApplicant: (id: string) => void;
  convertPpdbApplicantToStudent: (
    applicantId: string,
    kelasOverride?: string,
  ) => Promise<Student | null>;
}

const AppContext = createContext<AppContextValue | null>(null);

function generateRandomTempPassword(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#';
  const arr = new Uint32Array(12);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < arr.length; i += 1) {
      arr[i] = Math.floor(Math.random() * chars.length);
    }
  }
  return Array.from(arr, (n) => chars[n % chars.length]).join('');
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [data, setData] = useState<AppStateData>(EMPTY_APP_DATA);
  const [sessionUserId, setSessionUserId] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(isSupabaseConfigured);
  const [hasExistingUsers, setHasExistingUsers] = useState<boolean | null>(null);
  const [activeMenu, setActiveMenuState] = useState<MenuId>('dashboard');
  const [selectedChildId, setSelectedChildId] = useState<string>('all');
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dataRef = useRef<AppStateData>(data);
  dataRef.current = data;

  const showToast = useCallback(
    (pesan: string, tipe: ToastItem['tipe'] = 'sukses') => {
      const id = generateId('toast');
      setToasts((prev) => [...prev, { id, pesan, tipe }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3800);
    },
    [],
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const handleSyncError = useCallback(
    (label: string, message: string) => {
      showToast(`Sinkronisasi Supabase (${label}) gagal: ${message}`, 'error');
    },
    [showToast],
  );

  const loadUnauthenticatedData = useCallback(async () => {
    const [publicData, anyUsers] = await Promise.all([
      fetchPublicPpdbData().catch(() => ({})),
      checkHasAnyUsers().catch(() => null),
    ]);
    setHasExistingUsers(anyUsers);
    setSessionUserId(null);
    setData({
      ...EMPTY_APP_DATA,
      ...publicData,
    });
  }, []);

  const loadAuthenticatedSession = useCallback(
    async (userId: string) => {
      if (!supabase) return false;
      try {
        const { data: profileRow, error: profileErr } = await supabase
          .from('profiles')
          .select('id, aktif')
          .eq('id', userId)
          .maybeSingle();

        if (profileErr || !profileRow) {
          await supabase.auth.signOut();
          await loadUnauthenticatedData();
          return false;
        }
        if (!profileRow.aktif) {
          await supabase.auth.signOut();
          await loadUnauthenticatedData();
          showToast('Akun Anda sedang dinonaktifkan oleh Super Admin.', 'error');
          return false;
        }

        const appData = await fetchAuthenticatedAppData();
        setData(appData);
        setSessionUserId(userId);
        setHasExistingUsers(true);
        return true;
      } catch (err) {
        console.error('[Supabase:loadSession]', err);
        return false;
      }
    },
    [loadUnauthenticatedData, showToast],
  );

  const refreshData = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) return;
    if (sessionUserId) {
      await loadAuthenticatedSession(sessionUserId);
    } else {
      await loadUnauthenticatedData();
    }
  }, [sessionUserId, loadAuthenticatedSession, loadUnauthenticatedData]);

  // Inisialisasi sesi Supabase & sinkronisasi perubahan auth
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setAuthLoading(false);
      return;
    }

    const sb = supabase;
    let mounted = true;

    const bootstrap = async () => {
      setAuthLoading(true);
      try {
        const {
          data: { session },
        } = await sb.auth.getSession();
        if (!mounted) return;
        if (session?.user?.id) {
          await loadAuthenticatedSession(session.user.id);
        } else {
          await loadUnauthenticatedData();
        }
      } finally {
        if (mounted) setAuthLoading(false);
      }
    };

    bootstrap();

    const {
      data: { subscription },
    } = sb.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      if (event === 'SIGNED_OUT' || !session?.user?.id) {
        void loadUnauthenticatedData();
      } else if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
        void loadAuthenticatedSession(session.user.id);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [loadAuthenticatedSession, loadUnauthenticatedData]);

  const currentUser = useMemo(() => {
    if (!sessionUserId) return null;
    return data.users.find((u) => u.id === sessionUserId) ?? null;
  }, [data.users, sessionUserId]);

  const getAllowedMenus = useCallback(
    (role: Role): MenuId[] => {
      const configured = data.roleMenus?.[role] ?? DEFAULT_ROLE_MENUS[role];
      const set = new Set<MenuId>(configured);
      set.add('dashboard');
      if (role === 'admin') set.add('rbac');
      return Array.from(set);
    },
    [data.roleMenus],
  );

  // Sinkronkan menu aktif jika user berubah & tidak punya akses
  useEffect(() => {
    if (!currentUser) return;
    const allowed = getAllowedMenus(currentUser.role);
    if (!allowed.includes(activeMenu)) {
      setActiveMenuState('dashboard');
    }
  }, [currentUser, activeMenu, getAllowedMenus]);

  // Anak-anak milik Wali Murid yang sedang login
  const waliChildren = useMemo(() => {
    if (!currentUser || currentUser.role !== 'wali') return [];
    return getWaliLinkedChildren(currentUser, data.students);
  }, [currentUser, data.students]);

  useEffect(() => {
    if (!currentUser || currentUser.role !== 'wali') {
      setSelectedChildId('all');
      return;
    }
    if (
      selectedChildId !== 'all' &&
      !waliChildren.some((c) => c.id === selectedChildId)
    ) {
      setSelectedChildId('all');
    }
  }, [currentUser, waliChildren, selectedChildId]);

  const setActiveMenu = useCallback(
    (menu: MenuId) => {
      if (!currentUser) return;
      const allowed = getAllowedMenus(currentUser.role);
      if (allowed.includes(menu)) {
        setActiveMenuState(menu);
      }
    },
    [currentUser, getAllowedMenus],
  );

  // Domain internal untuk akun wali tanpa email (NIK@...)
  const WALI_EMAIL_DOMAIN = '@tarbiyatul-quran.wali';

  // ==========================================
  // Auth Supabase (Login, Bootstrap Admin, Logout, Password)
  // ==========================================

  const loginWithEmail = useCallback(
    async (identifier: string, password: string) => {
      if (!isSupabaseConfigured || !supabase) {
        return {
          ok: false,
          error: 'Koneksi Supabase belum dikonfigurasi pada environment (.env).',
        };
      }
      const trimmedId = identifier.trim();
      if (!trimmedId || !password) {
        return { ok: false, error: 'Email/NIK dan kata sandi wajib diisi.' };
      }

      // Konversi NIK 16 digit menjadi email fiktif
      let resolvedEmail = trimmedId;
      if (/^\d{16}$/.test(trimmedId)) {
        resolvedEmail = `${trimmedId}${WALI_EMAIL_DOMAIN}`;
      }

      // Resolve melalui RPC hanya bila bukan NIK atau bila diperlukan
      const { data: rpcEmail, error: rpcErr } = await supabase.rpc(
        'resolve_email_for_login',
        { p_identifier: trimmedId },
      );

      if (!rpcErr && typeof rpcEmail === 'string' && rpcEmail.trim()) {
        resolvedEmail = rpcEmail.trim();
      }

      const { data: authRes, error: signInErr } =
        await supabase.auth.signInWithPassword({
          email: resolvedEmail,
          password,
        });

      if (signInErr || !authRes.user) {
        const rawMsg = signInErr?.message?.toLowerCase() ?? '';
        if (rawMsg.includes('email not confirmed')) {
          return {
            ok: false,
            error:
              'Email akun belum dikonfirmasi. Cek kotak masuk email atau nonaktifkan Confirm Email di Supabase Auth.',
          };
        }
        return {
          ok: false,
          error:
            'Email/NIK atau kata sandi tidak sesuai. Hubungi Super Admin jika Anda lupa kata sandi.',
        };
      }

      setSessionUserId(authRes.user.id);
      const ok = await loadAuthenticatedSession(authRes.user.id);
      if (!ok) {
        return {
          ok: false,
          error: 'Profil pengguna tidak ditemukan atau akun tidak aktif.',
        };
      }

      // Force redirect ke dashboard sebagai fallback
      if (typeof window !== 'undefined') {
        window.location.assign('/');
      }
      setActiveMenuState('dashboard');
      setSelectedChildId('all');
      showToast('Berhasil masuk ke ruang kerja.');
      return { ok: true };
    },
    [loadAuthenticatedSession, showToast],
  );

  const registerFirstAdmin = useCallback(
    async (payload: {
      nama: string;
      email: string;
      password: string;
      telepon: string;
      nik?: string;
    }) => {
      if (!isSupabaseConfigured || !supabase) {
        return {
          ok: false,
          error: 'Koneksi Supabase belum dikonfigurasi pada environment (.env).',
        };
      }
      const alreadyHas = await checkHasAnyUsers();
      if (alreadyHas) {
        setHasExistingUsers(true);
        return {
          ok: false,
          error: 'Sistem sudah memiliki akun terdaftar. Silakan masuk menggunakan form login.',
        };
      }
      if (payload.password.trim().length < 6) {
        return { ok: false, error: 'Kata sandi minimal 6 karakter.' };
      }

      const { data: signUpData, error } = await supabase.auth.signUp({
        email: payload.email.trim(),
        password: payload.password.trim(),
        options: {
          data: {
            nama: payload.nama.trim(),
            telepon: payload.telepon.trim(),
            nik: normalizeIdentityNumber(payload.nik) || null,
            role: 'admin',
            keterangan: 'Super Admin Pertama',
          },
        },
      });

      if (error) {
        return { ok: false, error: error.message };
      }

      setHasExistingUsers(true);
      if (signUpData.session && signUpData.user) {
        await loadAuthenticatedSession(signUpData.user.id);
        setActiveMenuState('dashboard');
        showToast(`Akun Super Admin ${payload.nama.trim()} berhasil dibuat.`);
        return { ok: true };
      }

      return {
        ok: true,
        needsEmailVerification: true,
      };
    },
    [loadAuthenticatedSession, showToast],
  );

  const logout = useCallback(async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    await loadUnauthenticatedData();
    setActiveMenuState('dashboard');
    setSelectedChildId('all');
    showToast('Anda telah keluar dari sesi.', 'info');
  }, [loadUnauthenticatedData, showToast]);

  const changeOwnPassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      if (!currentUser || !supabase) {
        return { ok: false, error: 'Sesi login tidak ditemukan.' };
      }
      const trimmedNew = newPassword.trim();
      if (trimmedNew.length < 6) {
        return { ok: false, error: 'Kata sandi baru minimal terdiri dari 6 karakter.' };
      }
      if (currentPassword === trimmedNew) {
        return {
          ok: false,
          error: 'Kata sandi baru harus berbeda dari kata sandi saat ini.',
        };
      }

      // Verifikasi kata sandi lama melalui Supabase Auth
      const { error: verifyErr } = await supabase.auth.signInWithPassword({
        email: currentUser.email,
        password: currentPassword,
      });
      if (verifyErr) {
        return { ok: false, error: 'Kata sandi saat ini tidak sesuai.' };
      }

      const { error: updateErr } = await supabase.auth.updateUser({
        password: trimmedNew,
      });
      if (updateErr) {
        return { ok: false, error: updateErr.message };
      }

      const nowIso = new Date().toISOString();
      await supabase
        .from('profiles')
        .update({
          must_change_password: false,
          password_updated_at: nowIso,
        })
        .eq('id', currentUser.id);

      setData((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === currentUser.id
            ? {
                ...u,
                mustChangePassword: false,
                passwordUpdatedAt: nowIso,
              }
            : u,
        ),
      }));
      showToast('Kata sandi akun Anda berhasil diperbarui.');
      return { ok: true };
    },
    [currentUser, showToast],
  );

  const adminResetUserPassword = useCallback(
    async (targetUserId: string, newPassword: string, requireChangeOnLogin = true) => {
      if (currentUser?.role !== 'admin') {
        const msg =
          'Hanya Super Admin yang berhak mereset kata sandi akun pengguna atau wali murid.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }
      if (!supabase) {
        return { ok: false, error: 'Koneksi Supabase belum aktif.' };
      }
      const targetUser = dataRef.current.users.find((u) => u.id === targetUserId);
      if (!targetUser) {
        return { ok: false, error: 'Akun target tidak ditemukan.' };
      }
      const trimmedNew = newPassword.trim();
      if (trimmedNew.length < 6) {
        return { ok: false, error: 'Kata sandi baru minimal terdiri dari 6 karakter.' };
      }

      const shouldRequire =
        targetUserId === currentUser.id ? false : Boolean(requireChangeOnLogin);

      const { error } = await supabase.rpc('admin_reset_user_password', {
        p_target_user_id: targetUserId,
        p_new_password: trimmedNew,
        p_require_change: shouldRequire,
      });

      if (error) {
        return { ok: false, error: error.message };
      }

      const nowIso = new Date().toISOString();
      setData((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === targetUserId
            ? {
                ...u,
                mustChangePassword: shouldRequire,
                passwordUpdatedAt: nowIso,
              }
            : u,
        ),
      }));
      showToast(
        `Kata sandi untuk ${targetUser.nama} (${ROLE_META[targetUser.role].label}) berhasil direset.`,
      );
      return { ok: true };
    },
    [currentUser, showToast],
  );

  // Helper internal pembuatan user baru lewat Supabase Client (menggunakan service role via RPC atau direct DB access)
  // Catatan: Pendekatan ini memakai supabase client yang sudah ter-authenticated sebagai admin
  const createAuthUserAccount = useCallback(
    async (payload: {
      nama: string;
      email: string;
      password: string;
      role: Role;
      telepon: string;
      nik?: string;
      nkk?: string;
      aktif: boolean;
      keterangan?: string;
      mustChangePassword?: boolean;
    }): Promise<{ ok: boolean; id?: string; error?: string }> => {
      if (!supabase) {
        return { ok: false, error: 'Supabase belum dikonfigurasi.' };
      }

      const cleanNik = normalizeIdentityNumber(payload.nik) || undefined;
      const cleanNkk = normalizeIdentityNumber(payload.nkk) || undefined;

      // 1. Buat akun di auth.users pakai signUp dengan options.data
      //    options.data akan otomatis dipakai oleh trigger `auth.users` -> `profiles`
      const { data: signUpData, error: signUpError } =
        await supabase.auth.signUp({
          email: payload.email.trim(),
          password: payload.password.trim(),
          options: {
            data: {
              nama: payload.nama.trim(),
              role: payload.role,
              telepon: payload.telepon.trim() || '',
              nik: cleanNik ?? null,
              nkk: cleanNkk ?? null,
              keterangan: payload.keterangan?.trim() || null,
              must_change_password: Boolean(payload.mustChangePassword),
              aktif: payload.aktif,
            },
          },
        });

      if (signUpError) {
        return { ok: false, error: signUpError.message };
      }
      if (!signUpData.user) {
        // Email sudah ada atau error lain
        return {
          ok: false,
          error: `Gagal membuat akun untuk ${payload.email.trim()}.`,
        };
      }

      // 2. Jika trigger/profiles otomatis gagal (unexpected_failure), lakukan manual upsert ke profiles
      const { error: profileUpsertError } = await supabase.from('profiles').upsert({
        id: signUpData.user.id,
        nama: payload.nama.trim(),
        email: payload.email.trim(),
        role: payload.role,
        telepon: payload.telepon.trim() || '',
        nik: cleanNik ?? null,
        nkk: cleanNkk ?? null,
        aktif: payload.aktif,
        keterangan: payload.keterangan?.trim() || null,
        must_change_password: Boolean(payload.mustChangePassword),
      });

      if (profileUpsertError) {
        return { ok: false, error: profileUpsertError.message };
      }

      return { ok: true, id: signUpData.user.id };
    },
    [supabase],
  );

  // ==========================================
  // CRUD Santri (Auto-tautkan Wali via NKK + Lintas NKK)
  // ==========================================

  const addStudent = useCallback(
    (payload: Omit<Student, 'id'>) => {
      const prev = dataRef.current;
      const cleanNkk = normalizeIdentityNumber(payload.nkk) || undefined;
      const cleanNik = normalizeIdentityNumber(payload.nik) || undefined;
      const newId = generateId('st');
      const matchedWali = cleanNkk ? findWaliByNkk(prev.users, cleanNkk) : undefined;
      const resolvedWaliId =
        !payload.isCrossNkkWali && matchedWali ? matchedWali.id : payload.waliId;
      const resolvedWali = prev.users.find((u) => u.id === resolvedWaliId);
      const crossNkk = isCrossNkkLink(
        { nkk: cleanNkk, isCrossNkkWali: payload.isCrossNkkWali },
        resolvedWali,
      );

      const newStudent: Student = {
        ...payload,
        id: newId,
        nkk: cleanNkk,
        nik: cleanNik,
        waliId: resolvedWaliId,
        isCrossNkkWali: crossNkk,
      };

      setData((curr) => ({
        ...curr,
        students: [newStudent, ...curr.students],
        users: curr.users.map((u) =>
          u.id === resolvedWaliId
            ? { ...u, anakIds: Array.from(new Set([...(u.anakIds ?? []), newId])) }
            : u,
        ),
      }));

      void dbUpsertStudent(newStudent, prev.studentDeposits[newId] ?? 0, handleSyncError);

      showToast(
        !payload.isCrossNkkWali && matchedWali
          ? `Santri ${payload.nama} ditambahkan & otomatis terhubung ke ${matchedWali.nama} (sesuai NKK).`
          : `Data santri ${payload.nama} berhasil ditambahkan.`,
      );
    },
    [handleSyncError, showToast],
  );

  const updateStudent = useCallback(
    (id: string, payload: Partial<Omit<Student, 'id'>>) => {
      const prev = dataRef.current;
      const existing = prev.students.find((s) => s.id === id);
      if (!existing) return;

      const nextNkk =
        payload.nkk !== undefined
          ? normalizeIdentityNumber(payload.nkk) || undefined
          : existing.nkk;
      const nextNik =
        payload.nik !== undefined
          ? normalizeIdentityNumber(payload.nik) || undefined
          : existing.nik;

      const matchedWali = nextNkk ? findWaliByNkk(prev.users, nextNkk) : undefined;
      let resolvedWaliId = payload.waliId ?? existing.waliId;
      if (payload.isCrossNkkWali === false && matchedWali) {
        resolvedWaliId = matchedWali.id;
      } else if (
        payload.waliId === undefined &&
        payload.nkk !== undefined &&
        matchedWali &&
        !payload.isCrossNkkWali
      ) {
        resolvedWaliId = matchedWali.id;
      }

      const resolvedWali = prev.users.find((u) => u.id === resolvedWaliId);
      const crossNkk = isCrossNkkLink(
        {
          nkk: nextNkk,
          isCrossNkkWali: payload.isCrossNkkWali ?? existing.isCrossNkkWali,
        },
        resolvedWali,
      );

      const updatedStudent: Student = {
        ...existing,
        ...payload,
        nkk: nextNkk,
        nik: nextNik,
        waliId: resolvedWaliId,
        isCrossNkkWali: crossNkk,
      };

      setData((curr) => ({
        ...curr,
        students: curr.students.map((s) => (s.id === id ? updatedStudent : s)),
        users: curr.users.map((u) => {
          const filtered = (u.anakIds ?? []).filter((cid) => cid !== id);
          if (u.id === resolvedWaliId) {
            return { ...u, anakIds: Array.from(new Set([...filtered, id])) };
          }
          return { ...u, anakIds: filtered };
        }),
      }));

      void dbUpsertStudent(
        updatedStudent,
        prev.studentDeposits[id] ?? 0,
        handleSyncError,
      );
      showToast('Data santri dan program berhasil diperbarui.');
    },
    [handleSyncError, showToast],
  );

  const deleteStudent = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        students: prev.students.filter((s) => s.id !== id),
        invoices: prev.invoices.filter((inv) => inv.studentId !== id),
        academicProgress: prev.academicProgress.filter((a) => a.studentId !== id),
        hafalanProgress: prev.hafalanProgress.filter((h) => h.studentId !== id),
        bacaProgress: prev.bacaProgress.filter((b) => b.studentId !== id),
        attendance: prev.attendance.filter((at) => at.studentId !== id),
        users: prev.users.map((u) => ({
          ...u,
          anakIds: u.anakIds ? u.anakIds.filter((cid) => cid !== id) : undefined,
        })),
      }));
      void dbDeleteById('students', id, handleSyncError);
      showToast('Data santri telah dihapus.', 'info');
    },
    [handleSyncError, showToast],
  );

  const importStudents = useCallback(
    async (rows: ImportStudentInput[], duplicateMode: 'skip' | 'update') => {
      let added = 0;
      let updated = 0;
      let skipped = 0;
      let createdWali = 0;

      const prev = dataRef.current;
      const nextUsers = [...prev.users];
      const nextStudents = [...prev.students];
      const studentsToSync: Student[] = [];

      /**
       * Buat email auto pakai NIK wali jika tidak ada email valid
       * Contoh: nikIbu@tarbiyatul-quran.wali atau nikBapak@tarbiyatul-quran.wali
       */
      const waliNik = row?.waliNik || row.nikIbu?.trim() || row.nikBapak?.trim();
      const autoWaliEmail = waliNik ? `${waliNik}@tarbiyatul-quran.wali` : undefined;

      const findOrCreateWali = async (row: ImportStudentInput): Promise<string> => {
        const cleanNkk = normalizeIdentityNumber(row.nkk);
        if (cleanNkk) {
          const existingByNkk = findWaliByNkk(nextUsers, cleanNkk);
          if (existingByNkk) return existingByNkk.id;
        }

        // Pakai email wali asli / auto generated dari NIK
        const emailKey = row.waliEmail?.trim().toLowerCase();
        const primaryWaliEmail = (emailKey && emailKey.includes('@'))
          ? emailKey
          : (autoWaliEmail || '');
        const nameKey = row.waliNama?.trim().toLowerCase();

        const existingByEmail = primaryWaliEmail
          ? nextUsers.find(
              (u) =>
                u.role === 'wali' &&
                u.email.trim().toLowerCase() === primaryWaliEmail.toLowerCase(),
            )
          : undefined;
        if (existingByEmail) {
          if (cleanNkk && !existingByEmail.nkk) {
            existingByEmail.nkk = cleanNkk;
            void dbUpsertUserProfile(existingByEmail, handleSyncError);
          }
          return existingByEmail.id;
        }

        const existingByName = nameKey
          ? nextUsers.find(
              (u) => u.role === 'wali' && u.nama.trim().toLowerCase() === nameKey,
            )
          : undefined;
        if (existingByName) {
          if (cleanNkk && !existingByName.nkk) {
            existingByName.nkk = cleanNkk;
            void dbUpsertUserProfile(existingByName, handleSyncError);
          }
          return existingByName.id;
        }

        // Buat akun wali pakai email auto dari NIK (bisa login pakai NIK sebagai username di auth)
        if (primaryWaliEmail) {
          const tempPass = waliNik || generateRandomTempPassword();
          const res = await createAuthUserAccount({
            nama: row.waliNama || `Wali ${row.nama}`,
            email: primaryWaliEmail,
            password: tempPass,
            role: 'wali',
            telepon: row.waliTelepon || '-',
            nkk: cleanNkk || undefined,
            aktif: true,
            keterangan: 'Dibuat otomatis dari import database siswa',
            mustChangePassword: false,
            nik: waliNik,
          });
          if (res.ok && res.id) {
            const newWali: UserAccount = {
              id: res.id,
              nama: row.waliNama || `Wali ${row.nama}`,
              email: primaryWaliEmail,
              role: 'wali',
              telepon: row.waliTelepon || '-',
              nkk: cleanNkk || undefined,
              aktif: true,
              anakIds: [],
              keterangan: 'Dibuat otomatis dari import database siswa',
              mustChangePassword: false,
              nik: waliNik,
            };
            nextUsers.push(newWali);
            createdWali += 1;
            return newWali.id;
          }
        }

        return '';
      };

      for (const row of rows) {
        const nisKey = row.nis.trim().toLowerCase();
        const cleanNkk = normalizeIdentityNumber(row.nkk) || undefined;
        const cleanNik = normalizeIdentityNumber(row.nik) || undefined;
        const existingIdx = nextStudents.findIndex(
          (s) => s.nis.trim().toLowerCase() === nisKey,
        );
        const waliId = await findOrCreateWali(row);
        const waliObj = waliId ? nextUsers.find((u) => u.id === waliId) : undefined;
        const crossNkk = isCrossNkkLink({ nkk: cleanNkk }, waliObj);

        if (existingIdx >= 0) {
          if (duplicateMode === 'skip') {
            skipped += 1;
            continue;
          }
          const existing = nextStudents[existingIdx];
          const updatedStudent: Student = {
            ...existing,
            nkk: cleanNkk ?? existing.nkk,
            nik: cleanNik ?? existing.nik,
            nama: row.nama,
            jenisKelamin: row.jenisKelamin,
            kelas: row.kelas,
            asrama: row.asrama,
            tanggalLahir: row.tanggalLahir,
            waliId,
            isCrossNkkWali: crossNkk,
            programs: row.programs,
            diskonSpp: row.diskonSpp,
            alasanDiskon: row.alasanDiskon,
            status: row.status,
            tempatLahir: row.tempatLahir,
            alamat: row.alamat,
            desa: row.desa,
            kecamatan: row.kecamatan,
            kabupaten: row.kabupaten,
            tahunMasuk: row.tahunMasuk,
            namaBapak: row.namaBapak,
            nikBapak: row.nikBapak,
            pekerjaanAyah: row.pekerjaanAyah,
            penghasilanAyah: row.penghasilanAyah,
            hpAyah: row.hpAyah,
            nkkAyah: row.nkkAyah,
            namaIbu: row.namaIbu,
            nikIbu: row.nikIbu,
            pekerjaanIbu: row.pekerjaanIbu,
            penghasilanIbu: row.penghasilanIbu,
            hpIbu: row.hpIbu,
            nkkIbu: row.nkkIbu,
            listrikPerBulan: row.listrikPerBulan,
          };
          nextStudents[existingIdx] = updatedStudent;
          studentsToSync.push(updatedStudent);
          if (waliObj) {
            waliObj.anakIds = Array.from(
              new Set([...(waliObj.anakIds ?? []), existing.id]),
            );
          }
          updated += 1;
        } else {
          const newStudent: Student = {
            id: generateId('st'),
            nis: row.nis.trim(),
            nkk: cleanNkk,
            nik: cleanNik,
            nama: row.nama.trim(),
            jenisKelamin: row.jenisKelamin,
            kelas: row.kelas.trim(),
            asrama: row.asrama,
            tanggalLahir: row.tanggalLahir,
            waliId,
            isCrossNkkWali: crossNkk,
            programs: row.programs,
            diskonSpp: row.diskonSpp,
            alasanDiskon: row.alasanDiskon,
            status: row.status,
            tempatLahir: row.tempatLahir,
            alamat: row.alamat,
            desa: row.desa,
            kecamatan: row.kecamatan,
            kabupaten: row.kabupaten,
            tahunMasuk: row.tahunMasuk,
            namaBapak: row.namaBapak,
            nikBapak: row.nikBapak,
            pekerjaanAyah: row.pekerjaanAyah,
            penghasilanAyah: row.penghasilanAyah,
            hpAyah: row.hpAyah,
            nkkAyah: row.nkkAyah,
            namaIbu: row.namaIbu,
            nikIbu: row.nikIbu,
            pekerjaanIbu: row.pekerjaanIbu,
            penghasilanIbu: row.penghasilanIbu,
            hpIbu: row.hpIbu,
            nkkIbu: row.nkkIbu,
            listrikPerBulan: row.listrikPerBulan,
          };
          nextStudents.unshift(newStudent);
          studentsToSync.push(newStudent);
          if (waliObj) {
            waliObj.anakIds = Array.from(
              new Set([...(waliObj.anakIds ?? []), newStudent.id]),
            );
          }
          added += 1;
        }
      }

      setData((curr) => ({
        ...curr,
        users: nextUsers,
        students: nextStudents,
      }));

      for (const st of studentsToSync) {
        await dbUpsertStudent(st, prev.studentDeposits[st.id] ?? 0, handleSyncError);
      }

      const parts: string[] = [];
      if (added > 0) parts.push(`${added} siswa ditambahkan`);
      if (updated > 0) parts.push(`${updated} diperbarui`);
      if (skipped > 0) parts.push(`${skipped} duplikat dilewati`);
      if (createdWali > 0) parts.push(`${createdWali} akun wali dibuat otomatis`);
      showToast(
        parts.length > 0
          ? `Import selesai: ${parts.join(', ')}.`
          : 'Tidak ada data baru yang diimport.',
        added > 0 || updated > 0 ? 'sukses' : 'info',
      );
      return { added, updated, skipped, createdWali };
    },
    [createAuthUserAccount, handleSyncError, showToast],
  );

  // ==========================================
  // Keuangan (SPP, Iuran Opsional, Pembayaran, Deposit)
  // ==========================================

  const generateMonthlySpp = useCallback(
    (periode: string, jatuhTempo: string) => {
      const prev = dataRef.current;
      const activeStudents = prev.students.filter((s) => s.status === 'aktif');
      const newInvoices: Invoice[] = [];
      const newPayments: PaymentRecord[] = [];
      const nextDeposits: Record<string, number> = { ...(prev.studentDeposits ?? {}) };
      const existingKeys = new Set(
        prev.invoices.filter((i) => i.tipe === 'spp').map((i) => `${i.studentId}|${i.periode}`),
      );
      const ymCode = periode.replace('-', '').slice(2);
      let seq = prev.invoices.length + 1;
      let paySeq = prev.payments.length + 1;
      const today = getTodayIso();
      let autoDepositUsed = 0;
      const changedDepositStudentIds: string[] = [];

      for (const student of activeStudents) {
        if (existingKeys.has(`${student.id}|${periode}`)) continue;
        const calc = calculateStudentMonthlyFees(student, prev.feeItems, prev.classrooms);
        if (calc.rincian.length === 0) continue;

        const invId = generateId('inv');
        const availableDeposit = Math.max(0, nextDeposits[student.id] ?? 0);
        const appliedDeposit = Math.min(availableDeposit, calc.total);

        let status: Invoice['status'] = 'belum_bayar';
        if (appliedDeposit > 0) {
          nextDeposits[student.id] = availableDeposit - appliedDeposit;
          changedDepositStudentIds.push(student.id);
          autoDepositUsed += 1;
          status = appliedDeposit >= calc.total ? 'lunas' : 'sebagian';
          newPayments.push({
            id: generateId('pay'),
            kode: `DEP/${ymCode}/${String(paySeq++).padStart(3, '0')}`,
            waliId: student.waliId || undefined,
            metode: 'deposit',
            tanggalBayar: today,
            totalNominal: appliedDeposit,
            allocations: [{ invoiceId: invId, nominal: appliedDeposit }],
            depositAdded: 0,
            proofs: [],
            catatan: `Pemotongan otomatis dari Saldo Deposit untuk ${formatPeriode(periode)}.`,
            status: 'disetujui',
            diverifikasiOleh: currentUser?.nama ?? 'Sistem Otomatis',
            tanggalVerifikasi: today,
            createdAt: new Date().toISOString(),
          });
        }

        newInvoices.push({
          id: invId,
          kode: `SPP/${ymCode}/${String(seq++).padStart(3, '0')}`,
          studentId: student.id,
          tipe: 'spp',
          judul: `SPP Bulanan ${formatPeriode(periode)}`,
          periode,
          rincian: calc.rincian.map((r) => ({ label: r.label, nominal: r.nominal })),
          subtotal: calc.subtotal,
          diskon: calc.diskon,
          total: calc.total,
          jatuhTempo,
          status,
          createdAt: new Date().toISOString(),
        });
      }

      if (newInvoices.length > 0) {
        setData((curr) => ({
          ...curr,
          invoices: [...newInvoices, ...curr.invoices],
          payments: [...newPayments, ...curr.payments],
          studentDeposits: nextDeposits,
        }));

        void (async () => {
          await dbUpsertInvoices(newInvoices, prev.users, handleSyncError);
          for (const p of newPayments) {
            await dbInsertPaymentRecord(p, prev.users, handleSyncError);
          }
          for (const sid of changedDepositStudentIds) {
            await dbUpdateStudentDeposit(sid, nextDeposits[sid] ?? 0, handleSyncError);
          }
        })();

        const depNote =
          autoDepositUsed > 0
            ? ` (${autoDepositUsed} otomatis terpotong Saldo Deposit)`
            : '';
        showToast(
          `${newInvoices.length} tagihan SPP ${formatPeriode(periode)} berhasil dibuat${depNote}.`,
        );
      } else {
        showToast(
          `Semua santri aktif sudah memiliki tagihan SPP ${formatPeriode(periode)}.`,
          'info',
        );
      }
      return newInvoices.length;
    },
    [currentUser, handleSyncError, showToast],
  );

  const createOptionalFee = useCallback(
    (payload: {
      judul: string;
      nominal: number;
      jatuhTempo: string;
      keterangan: string;
      targetMode: OptionalTargetMode;
      targetProgram?: ProgramId;
      targetStudentIds?: string[];
    }) => {
      const prev = dataRef.current;
      const activeStudents = prev.students.filter((s) => s.status === 'aktif');
      let targets: Student[] = [];
      if (payload.targetMode === 'semua') {
        targets = activeStudents;
      } else if (payload.targetMode === 'program' && payload.targetProgram) {
        targets = activeStudents.filter((s) => s.programs.includes(payload.targetProgram!));
      } else if (payload.targetMode === 'perorangan' && payload.targetStudentIds) {
        const idSet = new Set(payload.targetStudentIds);
        targets = prev.students.filter((s) => idSet.has(s.id));
      }

      const today = getTodayIso();
      const ymCode = today.replace(/-/g, '').slice(2, 6);
      let seq = prev.invoices.length + 1;
      const newInvoices: Invoice[] = targets.map((student) => ({
        id: generateId('inv'),
        kode: `IUR/${ymCode}/${String(seq++).padStart(3, '0')}`,
        studentId: student.id,
        tipe: 'opsional',
        judul: payload.judul,
        periode: today.slice(0, 7),
        rincian: [
          {
            label: payload.keterangan.trim() || payload.judul,
            nominal: payload.nominal,
          },
        ],
        subtotal: payload.nominal,
        diskon: 0,
        total: payload.nominal,
        jatuhTempo: payload.jatuhTempo,
        status: 'belum_bayar',
        targetMode: payload.targetMode,
        targetProgram: payload.targetProgram,
        createdAt: new Date().toISOString(),
      }));

      if (newInvoices.length > 0) {
        setData((curr) => ({
          ...curr,
          invoices: [...newInvoices, ...curr.invoices],
        }));
        void dbUpsertInvoices(newInvoices, prev.users, handleSyncError);
        showToast(`Iuran "${payload.judul}" diterbitkan untuk ${newInvoices.length} santri.`);
      } else {
        showToast('Tidak ada santri yang sesuai dengan target iuran.', 'error');
      }
      return newInvoices.length;
    },
    [handleSyncError, showToast],
  );

  /** Terbitkan tagihan sekali bayar dari master `fee_items` (kategori sekali_bayar, aktif). */
  const issueOneTimeFee = useCallback(
    (feeId: string, jatuhTempo: string) => {
      const prev = dataRef.current;
      const fee = prev.feeItems.find((f) => f.id === feeId);
      if (!fee) return 0;
      if (fee.kategori !== 'sekali_bayar') return 0;
      if (!fee.aktif) {
        showToast(`Komponen "${fee.nama}" nonaktif. Aktifkan dulu untuk menerbitkan tagihan.`, 'error');
        return 0;
      }
      const activeStudents = prev.students.filter((s) => s.status === 'aktif');
      const targets =
        fee.targetMode === 'semua'
          ? activeStudents
          : activeStudents.filter(
              (s) => fee.targetProgram && s.programs.includes(fee.targetProgram),
            );
      if (targets.length === 0) {
        showToast('Tidak ada santri aktif yang cocok dengan target komponen biaya.', 'error');
        return 0;
      }
      const today = getTodayIso();
      const ymCode = today.replace(/-/g, '').slice(2, 6);
      let seq = prev.invoices.length + 1;
      const newInvoices: Invoice[] = targets.map((student) => {
        const nominal = Math.max(0, Number(fee.nominalDefault) || 0);
        return {
          id: generateId('inv'),
          kode: `IUR/${ymCode}/${String(seq++).padStart(3, '0')}`,
          studentId: student.id,
          tipe: 'opsional',
          judul: fee.nama,
          periode: today.slice(0, 7),
          rincian: [{ label: fee.deskripsi?.trim() || fee.nama, nominal }],
          subtotal: nominal,
          diskon: 0,
          total: nominal,
          jatuhTempo,
          status: 'belum_bayar',
          targetMode: fee.targetMode,
          targetProgram: fee.targetProgram,
          createdAt: new Date().toISOString(),
        };
      });
      setData((curr) => ({
        ...curr,
        invoices: [...newInvoices, ...curr.invoices],
      }));
      void dbUpsertInvoices(newInvoices, prev.users, handleSyncError);
      showToast(`Tagihan sekali bayar "${fee.nama}" diterbitkan untuk ${newInvoices.length} santri.`);
      return newInvoices.length;
    },
    [handleSyncError, showToast],
  );

  const submitPayment = useCallback(
    (payload: {
      metode: PaymentMethod;
      paymentChannelId?: string;
      paymentChannelLabel?: string;
      tanggalBayar: string;
      totalNominal: number;
      allocations: PaymentAllocation[];
      depositAdded?: number;
      studentIdForDeposit?: string;
      proofs: PaymentProofFile[];
      catatan?: string;
      autoApprove?: boolean;
    }) => {
      const prev = dataRef.current;
      const today = getTodayIso();
      const verifier = currentUser?.nama ?? 'Bendahara';
      const approved = Boolean(payload.autoApprove);
      const depositAdded = Math.max(0, Math.round(payload.depositAdded ?? 0));
      const ymCode = payload.tanggalBayar.replace(/-/g, '').slice(2, 6);

      const newPayment: PaymentRecord = {
        id: generateId('pay'),
        kode: `${payload.metode === 'tunai' ? 'TUN' : 'BYR'}/${ymCode}/${String(
          prev.payments.length + 1,
        ).padStart(3, '0')}`,
        waliId: currentUser?.role === 'wali' ? currentUser.id : undefined,
        metode: payload.metode,
        paymentChannelId: payload.paymentChannelId,
        paymentChannelLabel: payload.paymentChannelLabel,
        tanggalBayar: payload.tanggalBayar,
        totalNominal: Math.max(0, Math.round(payload.totalNominal)),
        allocations: payload.allocations.filter((a) => a.nominal > 0),
        depositAdded,
        studentIdForDeposit: depositAdded > 0 ? payload.studentIdForDeposit : undefined,
        proofs: payload.proofs,
        catatan: payload.catatan?.trim() || undefined,
        status: approved ? 'disetujui' : 'menunggu_verifikasi',
        diverifikasiOleh: approved ? verifier : undefined,
        tanggalVerifikasi: approved ? today : undefined,
        catatanVerifikasi: approved
          ? payload.metode === 'tunai'
            ? 'Pembayaran tunai diterima & dicatat langsung.'
            : 'Pembayaran dikonfirmasi langsung oleh pengelola.'
          : undefined,
        createdAt: new Date().toISOString(),
      };

      const nextPayments = [newPayment, ...prev.payments];
      const affectedIds = new Set(newPayment.allocations.map((a) => a.invoiceId));
      const changedInvoices: Invoice[] = [];
      const nextInvoices = prev.invoices.map((inv) => {
        if (!affectedIds.has(inv.id)) return inv;
        const updated = {
          ...inv,
          status: getInvoicePaymentSummary(inv, nextPayments).derivedStatus,
        };
        changedInvoices.push(updated);
        return updated;
      });

      const nextDeposits = { ...(prev.studentDeposits ?? {}) };
      const depositChanged = approved && depositAdded > 0 && payload.studentIdForDeposit;
      if (depositChanged && payload.studentIdForDeposit) {
        nextDeposits[payload.studentIdForDeposit] =
          (nextDeposits[payload.studentIdForDeposit] ?? 0) + depositAdded;
      }

      setData((curr) => ({
        ...curr,
        payments: [newPayment, ...curr.payments],
        invoices: nextInvoices,
        studentDeposits: nextDeposits,
      }));

      void (async () => {
        await dbInsertPaymentRecord(newPayment, prev.users, handleSyncError);
        if (changedInvoices.length > 0) {
          await dbUpsertInvoices(changedInvoices, prev.users, handleSyncError);
        }
        if (depositChanged && payload.studentIdForDeposit) {
          await dbUpdateStudentDeposit(
            payload.studentIdForDeposit,
            nextDeposits[payload.studentIdForDeposit],
            handleSyncError,
          );
        }
      })();

      if (approved) {
        showToast(
          depositAdded > 0
            ? 'Pembayaran dicatat lunas & kelebihan dana masuk Saldo Deposit.'
            : 'Pembayaran berhasil dicatat dan langsung terverifikasi.',
        );
      } else {
        showToast(
          `${
            payload.proofs.length > 1
              ? `${payload.proofs.length} bukti transfer`
              : 'Bukti pembayaran'
          } terkirim. Menunggu verifikasi Bendahara.`,
        );
      }
    },
    [currentUser, handleSyncError, showToast],
  );

  const verifyPaymentRecord = useCallback(
    (paymentId: string, keputusan: 'disetujui' | 'ditolak', catatanVerifikasi: string) => {
      const prev = dataRef.current;
      const target = prev.payments.find((p) => p.id === paymentId);
      if (!target) return;

      const verifier = currentUser?.nama ?? 'Bendahara';
      const today = getTodayIso();
      const wasApproved = target.status === 'disetujui';

      const updatedPayment: PaymentRecord = {
        ...target,
        status: keputusan,
        catatanVerifikasi:
          catatanVerifikasi.trim() ||
          (keputusan === 'disetujui'
            ? 'Pembayaran terverifikasi sesuai mutasi.'
            : 'Bukti transfer perlu diperbaiki / diunggah ulang.'),
        diverifikasiOleh: verifier,
        tanggalVerifikasi: today,
      };

      const nextPayments = prev.payments.map((p) =>
        p.id === paymentId ? updatedPayment : p,
      );
      const affectedIds = new Set(target.allocations.map((a) => a.invoiceId));
      const changedInvoices: Invoice[] = [];
      const nextInvoices = prev.invoices.map((inv) => {
        if (!affectedIds.has(inv.id)) return inv;
        const updated = {
          ...inv,
          status: getInvoicePaymentSummary(inv, nextPayments).derivedStatus,
        };
        changedInvoices.push(updated);
        return updated;
      });

      const nextDeposits = { ...(prev.studentDeposits ?? {}) };
      let depositUpdated = false;
      if (target.depositAdded > 0 && target.studentIdForDeposit) {
        if (!wasApproved && keputusan === 'disetujui') {
          nextDeposits[target.studentIdForDeposit] =
            (nextDeposits[target.studentIdForDeposit] ?? 0) + target.depositAdded;
          depositUpdated = true;
        } else if (wasApproved && keputusan === 'ditolak') {
          nextDeposits[target.studentIdForDeposit] = Math.max(
            0,
            (nextDeposits[target.studentIdForDeposit] ?? 0) - target.depositAdded,
          );
          depositUpdated = true;
        }
      }

      setData((curr) => ({
        ...curr,
        payments: nextPayments,
        invoices: nextInvoices,
        studentDeposits: nextDeposits,
      }));

      void (async () => {
        await dbInsertPaymentRecord(updatedPayment, prev.users, handleSyncError);
        if (changedInvoices.length > 0) {
          await dbUpsertInvoices(changedInvoices, prev.users, handleSyncError);
        }
        if (depositUpdated && target.studentIdForDeposit) {
          await dbUpdateStudentDeposit(
            target.studentIdForDeposit,
            nextDeposits[target.studentIdForDeposit],
            handleSyncError,
          );
        }
      })();

      showToast(
        keputusan === 'disetujui'
          ? 'Transaksi pembayaran disetujui & saldo tagihan diperbarui.'
          : 'Transaksi ditolak (cicilan lain yang sudah sah tetap aman).',
        keputusan === 'disetujui' ? 'sukses' : 'info',
      );
    },
    [currentUser, handleSyncError, showToast],
  );

  const applyDepositToInvoice = useCallback(
    (invoiceId: string, nominal?: number) => {
      const prev = dataRef.current;
      const inv = prev.invoices.find((i) => i.id === invoiceId);
      if (!inv) return;

      const available = Math.max(0, prev.studentDeposits?.[inv.studentId] ?? 0);
      const sum = getInvoicePaymentSummary(inv, prev.payments);
      const needed = sum.remainingAfterPending;
      const toUse = Math.min(
        available,
        needed,
        nominal !== undefined ? Math.max(0, nominal) : needed,
      );
      if (toUse <= 0) {
        showToast('Saldo Deposit tidak mencukupi atau tagihan sudah lunas/antre.', 'info');
        return;
      }

      const today = getTodayIso();
      const verifier = currentUser?.nama ?? 'Sistem Deposit';
      const ymCode = today.replace(/-/g, '').slice(2, 6);
      const newPayment: PaymentRecord = {
        id: generateId('pay'),
        kode: `DEP/${ymCode}/${String(prev.payments.length + 1).padStart(3, '0')}`,
        waliId: currentUser?.role === 'wali' ? currentUser.id : undefined,
        metode: 'deposit',
        tanggalBayar: today,
        totalNominal: toUse,
        allocations: [{ invoiceId: inv.id, nominal: toUse }],
        depositAdded: 0,
        proofs: [],
        catatan: `Pemakaian Saldo Deposit untuk ${inv.judul}.`,
        status: 'disetujui',
        diverifikasiOleh: verifier,
        tanggalVerifikasi: today,
        createdAt: new Date().toISOString(),
      };

      const nextPayments = [newPayment, ...prev.payments];
      const updatedInv: Invoice = {
        ...inv,
        status: getInvoicePaymentSummary(inv, nextPayments).derivedStatus,
      };
      const newBalance = available - toUse;

      setData((curr) => ({
        ...curr,
        payments: [newPayment, ...curr.payments],
        invoices: curr.invoices.map((item) => (item.id === invoiceId ? updatedInv : item)),
        studentDeposits: {
          ...(curr.studentDeposits ?? {}),
          [inv.studentId]: newBalance,
        },
      }));

      void (async () => {
        await dbInsertPaymentRecord(newPayment, prev.users, handleSyncError);
        await dbUpsertInvoices([updatedInv], prev.users, handleSyncError);
        await dbUpdateStudentDeposit(inv.studentId, newBalance, handleSyncError);
      })();

      showToast('Saldo Deposit berhasil digunakan untuk memotong tagihan.');
    },
    [currentUser, handleSyncError, showToast],
  );

  const uploadPaymentProof = useCallback(
    (
      invoiceId: string,
      payload: {
        dataUrl: string;
        fileName: string;
        catatanTransfer: string;
        tanggalTransfer: string;
      },
    ) => {
      const targetInv = dataRef.current.invoices.find((i) => i.id === invoiceId);
      const sum = targetInv
        ? getInvoicePaymentSummary(targetInv, dataRef.current.payments)
        : undefined;
      const amount = sum ? Math.max(0, sum.remainingAfterPending || sum.remaining) : 0;
      submitPayment({
        metode: 'transfer',
        tanggalBayar: payload.tanggalTransfer,
        totalNominal: amount,
        allocations: amount > 0 ? [{ invoiceId, nominal: amount }] : [],
        proofs: [
          {
            id: generateId('prf'),
            nama: payload.fileName,
            dataUrl: payload.dataUrl,
          },
        ],
        catatan: payload.catatanTransfer,
      });
    },
    [submitPayment],
  );

  const verifyPayment = useCallback(
    (invoiceId: string, keputusan: 'lunas' | 'ditolak', catatanVerifikasi: string) => {
      const pending = dataRef.current.payments.find(
        (p) =>
          p.status === 'menunggu_verifikasi' &&
          p.allocations.some((a) => a.invoiceId === invoiceId),
      );
      if (pending) {
        verifyPaymentRecord(
          pending.id,
          keputusan === 'lunas' ? 'disetujui' : 'ditolak',
          catatanVerifikasi,
        );
      }
    },
    [verifyPaymentRecord],
  );

  const deleteInvoice = useCallback(
    (invoiceId: string) => {
      const prev = dataRef.current;
      const emptyPaymentIds = prev.payments
        .map((p) => ({
          ...p,
          allocations: p.allocations.filter((a) => a.invoiceId !== invoiceId),
        }))
        .filter((p) => p.allocations.length === 0 && p.depositAdded === 0)
        .map((p) => p.id);

      setData((curr) => ({
        ...curr,
        invoices: curr.invoices.filter((i) => i.id !== invoiceId),
        payments: curr.payments
          .map((p) => ({
            ...p,
            allocations: p.allocations.filter((a) => a.invoiceId !== invoiceId),
          }))
          .filter((p) => p.allocations.length > 0 || p.depositAdded > 0),
      }));

      void (async () => {
        await dbDeleteById('invoices', invoiceId, handleSyncError);
        for (const pid of emptyPaymentIds) {
          await dbDeleteById('payments', pid, handleSyncError);
        }
      })();
      showToast('Tagihan telah dihapus.', 'info');
    },
    [handleSyncError, showToast],
  );

  // ==========================================
  // Komponen Biaya & Kanal Pembayaran
  // ==========================================

  const addFeeItem = useCallback(
    (payload: Omit<FeeItem, 'id'>) => {
      const item: FeeItem = { ...payload, id: generateId('fee') };
      setData((prev) => ({ ...prev, feeItems: [...prev.feeItems, item] }));
      void dbUpsertFeeItem(item, handleSyncError);
      showToast(`Komponen biaya "${payload.nama}" berhasil ditambahkan.`);
    },
    [handleSyncError, showToast],
  );

  const updateFeeItem = useCallback(
    (id: string, payload: Partial<Omit<FeeItem, 'id'>>) => {
      const existing = dataRef.current.feeItems.find((f) => f.id === id);
      if (!existing) return;
      const updated: FeeItem = { ...existing, ...payload };
      setData((prev) => ({
        ...prev,
        feeItems: prev.feeItems.map((f) => (f.id === id ? updated : f)),
      }));
      void dbUpsertFeeItem(updated, handleSyncError);
      showToast('Komponen biaya berhasil diperbarui.');
    },
    [handleSyncError, showToast],
  );

  const deleteFeeItem = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        feeItems: prev.feeItems.filter((f) => f.id !== id),
      }));
      void dbDeleteById('fee_items', id, handleSyncError);
      showToast('Komponen biaya dihapus (tagihan lama tetap utuh).', 'info');
    },
    [handleSyncError, showToast],
  );

  const addPaymentChannel = useCallback(
    (payload: Omit<PaymentChannel, 'id'>) => {
      const prev = dataRef.current;
      const shouldBeDefault = payload.isDefault || prev.paymentChannels.length === 0;
      const newItem: PaymentChannel = {
        ...payload,
        id: generateId('ch'),
        isDefault: shouldBeDefault,
      };
      const base = shouldBeDefault
        ? prev.paymentChannels.map((c) => ({ ...c, isDefault: false }))
        : prev.paymentChannels;
      const nextChannels = [...base, newItem];

      setData((curr) => ({ ...curr, paymentChannels: nextChannels }));
      void (async () => {
        for (const c of nextChannels) {
          await dbUpsertPaymentChannel(c, handleSyncError);
        }
      })();
      showToast(`Kanal pembayaran "${payload.provider}" berhasil ditambahkan.`);
    },
    [handleSyncError, showToast],
  );

  const updatePaymentChannel = useCallback(
    (id: string, payload: Partial<Omit<PaymentChannel, 'id'>>) => {
      const prev = dataRef.current;
      const nextChannels = prev.paymentChannels.map((c) => {
        if (c.id === id) return { ...c, ...payload };
        if (payload.isDefault) return { ...c, isDefault: false };
        return c;
      });
      setData((curr) => ({ ...curr, paymentChannels: nextChannels }));
      void (async () => {
        for (const c of nextChannels) {
          if (c.id === id || payload.isDefault) {
            await dbUpsertPaymentChannel(c, handleSyncError);
          }
        }
      })();
      showToast('Pengaturan kanal pembayaran diperbarui.');
    },
    [handleSyncError, showToast],
  );

  const deletePaymentChannel = useCallback(
    (id: string) => {
      const prev = dataRef.current;
      const remaining = prev.paymentChannels.filter((c) => c.id !== id);
      let promoted: PaymentChannel | undefined;
      if (remaining.length > 0 && !remaining.some((c) => c.isDefault)) {
        promoted = { ...remaining[0], isDefault: true };
        remaining[0] = promoted;
      }
      setData((curr) => ({ ...curr, paymentChannels: remaining }));
      void (async () => {
        await dbDeleteById('payment_channels', id, handleSyncError);
        if (promoted) await dbUpsertPaymentChannel(promoted, handleSyncError);
      })();
      showToast('Kanal pembayaran dihapus (riwayat transaksi lama tetap utuh).', 'info');
    },
    [handleSyncError, showToast],
  );

  const setDefaultPaymentChannel = useCallback(
    (id: string) => {
      const nextChannels = dataRef.current.paymentChannels.map((c) => ({
        ...c,
        isDefault: c.id === id,
        aktif: c.id === id ? true : c.aktif,
      }));
      setData((curr) => ({ ...curr, paymentChannels: nextChannels }));
      void (async () => {
        for (const c of nextChannels) {
          await dbUpsertPaymentChannel(c, handleSyncError);
        }
      })();
      showToast('Kanal pembayaran utama berhasil diubah.');
    },
    [handleSyncError, showToast],
  );

  // ==========================================
  // Progres Perkembangan & Absensi
  // ==========================================

  const addAcademic = useCallback(
    (payload: Omit<AcademicProgress, 'id' | 'dicatatOleh'>) => {
      const item: AcademicProgress = {
        ...payload,
        id: generateId('ak'),
        dicatatOleh: currentUser?.nama ?? 'Guru Formal',
      };
      setData((prev) => ({
        ...prev,
        academicProgress: [item, ...prev.academicProgress],
      }));
      void dbUpsertAcademicProgress(item, handleSyncError);
      showToast('Nilai akademik berhasil disimpan.');
    },
    [currentUser, handleSyncError, showToast],
  );

  const updateAcademic = useCallback(
    (id: string, payload: Partial<Omit<AcademicProgress, 'id'>>) => {
      const existing = dataRef.current.academicProgress.find((a) => a.id === id);
      if (!existing) return;
      const updated = { ...existing, ...payload };
      setData((prev) => ({
        ...prev,
        academicProgress: prev.academicProgress.map((a) => (a.id === id ? updated : a)),
      }));
      void dbUpsertAcademicProgress(updated, handleSyncError);
      showToast('Nilai akademik diperbarui.');
    },
    [handleSyncError, showToast],
  );

  const deleteAcademic = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        academicProgress: prev.academicProgress.filter((a) => a.id !== id),
      }));
      void dbDeleteById('academic_progress', id, handleSyncError);
      showToast('Catatan akademik dihapus.', 'info');
    },
    [handleSyncError, showToast],
  );

  const addHafalan = useCallback(
    (payload: Omit<HafalanProgress, 'id' | 'dicatatOleh'>) => {
      const reviewer = currentUser?.nama ?? 'Musyrif Tahfidz';
      const item: HafalanProgress = {
        ...payload,
        id: generateId('hf'),
        dicatatOleh: reviewer,
        accOleh:
          payload.accStatus === 'disetujui'
            ? (payload.accOleh ?? reviewer)
            : payload.accOleh,
        accTanggal:
          payload.accStatus === 'disetujui'
            ? (payload.accTanggal ?? payload.tanggal)
            : payload.accTanggal,
      };
      setData((prev) => ({
        ...prev,
        hafalanProgress: [item, ...prev.hafalanProgress],
      }));
      void dbUpsertHafalanProgress(item, handleSyncError);
      if (item.isTasmiJuz && item.accStatus === 'disetujui') {
        showToast(`Tasmi’ Juz ${item.juz} di-ACC! Juz berikutnya resmi terbuka.`);
      } else if (item.accStatus === 'disetujui') {
        showToast('Setoran hafalan dicatat dan langsung di-ACC.');
      } else if (item.accStatus === 'perlu_ulang') {
        showToast('Setoran dicatat sebagai Perlu Ulang (tahap tetap terkunci).', 'info');
      } else {
        showToast('Setoran hafalan dicatat (menunggu ACC Ustadz).', 'info');
      }
    },
    [currentUser, handleSyncError, showToast],
  );

  const updateHafalan = useCallback(
    (id: string, payload: Partial<Omit<HafalanProgress, 'id'>>) => {
      const existing = dataRef.current.hafalanProgress.find((h) => h.id === id);
      if (!existing) return;
      const updated = { ...existing, ...payload };
      setData((prev) => ({
        ...prev,
        hafalanProgress: prev.hafalanProgress.map((h) => (h.id === id ? updated : h)),
      }));
      void dbUpsertHafalanProgress(updated, handleSyncError);
      showToast('Catatan hafalan diperbarui.');
    },
    [handleSyncError, showToast],
  );

  const accHafalan = useCallback(
    (id: string, keputusan: HafalanAccStatus, catatan?: string) => {
      const existing = dataRef.current.hafalanProgress.find((h) => h.id === id);
      if (!existing) return;
      const reviewer = currentUser?.nama ?? 'Musyrif Tahfidz';
      const updated: HafalanProgress = {
        ...existing,
        accStatus: keputusan,
        accOleh: keputusan === 'disetujui' ? reviewer : existing.accOleh,
        accTanggal: keputusan === 'disetujui' ? getTodayIso() : existing.accTanggal,
        predikat:
          keputusan === 'perlu_ulang'
            ? 'Perlu Pengulangan'
            : existing.predikat === 'Perlu Pengulangan'
              ? 'Jayyid'
              : existing.predikat,
        catatan:
          catatan !== undefined && catatan.trim() !== '' ? catatan.trim() : existing.catatan,
      };
      setData((prev) => ({
        ...prev,
        hafalanProgress: prev.hafalanProgress.map((h) => (h.id === id ? updated : h)),
      }));
      void dbUpsertHafalanProgress(updated, handleSyncError);
      showToast(
        keputusan === 'disetujui'
          ? 'Setoran di-ACC. Progres terbuka ke tahap berikutnya jika tuntas.'
          : keputusan === 'perlu_ulang'
            ? 'Setoran ditandai Perlu Ulang.'
            : 'Status setoran diubah ke Menunggu ACC.',
        keputusan === 'disetujui' ? 'sukses' : 'info',
      );
    },
    [currentUser, handleSyncError, showToast],
  );

  const deleteHafalan = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        hafalanProgress: prev.hafalanProgress.filter((h) => h.id !== id),
      }));
      void dbDeleteById('hafalan_progress', id, handleSyncError);
      showToast('Catatan hafalan dihapus.', 'info');
    },
    [handleSyncError, showToast],
  );

  const updateTahfidzConfig = useCallback(
    (config: TahfidzStudentConfig) => {
      setData((prev) => {
        const exists = prev.tahfidzConfigs.some((c) => c.studentId === config.studentId);
        return {
          ...prev,
          tahfidzConfigs: exists
            ? prev.tahfidzConfigs.map((c) => (c.studentId === config.studentId ? config : c))
            : [...prev.tahfidzConfigs, config],
        };
      });
      void dbUpsertTahfidzConfig(config, handleSyncError);
      showToast('Posisi awal & urutan hafalan santri disimpan.');
    },
    [handleSyncError, showToast],
  );

  const addBaca = useCallback(
    (payload: Omit<BacaProgress, 'id' | 'dicatatOleh'>) => {
      const item: BacaProgress = {
        ...payload,
        id: generateId('bc'),
        dicatatOleh: currentUser?.nama ?? 'Musyrif Tahfidz',
      };
      setData((prev) => ({
        ...prev,
        bacaProgress: [item, ...prev.bacaProgress],
      }));
      void dbUpsertBacaProgress(item, handleSyncError);
      showToast('Progres membaca Qur’an berhasil disimpan.');
    },
    [currentUser, handleSyncError, showToast],
  );

  const updateBaca = useCallback(
    (id: string, payload: Partial<Omit<BacaProgress, 'id'>>) => {
      const existing = dataRef.current.bacaProgress.find((b) => b.id === id);
      if (!existing) return;
      const updated = { ...existing, ...payload };
      setData((prev) => ({
        ...prev,
        bacaProgress: prev.bacaProgress.map((b) => (b.id === id ? updated : b)),
      }));
      void dbUpsertBacaProgress(updated, handleSyncError);
      showToast('Catatan membaca Qur’an diperbarui.');
    },
    [handleSyncError, showToast],
  );

  const deleteBaca = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        bacaProgress: prev.bacaProgress.filter((b) => b.id !== id),
      }));
      void dbDeleteById('baca_progress', id, handleSyncError);
      showToast('Catatan membaca Qur’an dihapus.', 'info');
    },
    [handleSyncError, showToast],
  );

  const saveAttendanceBatch = useCallback(
    (
      tanggal: string,
      sesi: ProgramId,
      entries: { studentId: string; status: AttendanceStatus; catatan?: string }[],
    ) => {
      const recorder = currentUser?.nama ?? 'Petugas';
      const created: AttendanceRecord[] = entries.map((e) => ({
        id: generateId('at'),
        tanggal,
        sesi,
        studentId: e.studentId,
        status: e.status,
        catatan: e.catatan?.trim() || undefined,
        dicatatOleh: recorder,
      }));
      setData((prev) => ({
        ...prev,
        attendance: [
          ...created,
          ...prev.attendance.filter((rec) => !(rec.tanggal === tanggal && rec.sesi === sesi)),
        ],
      }));
      void dbSaveAttendanceBatch(tanggal, sesi, created, handleSyncError);
      showToast(`Absensi tanggal ${tanggal} berhasil disimpan.`);
    },
    [currentUser, handleSyncError, showToast],
  );

  // ==========================================
  // RBAC & Akun Pengguna
  // ==========================================

  const addUser = useCallback(
    async (
      payload: Omit<UserAccount, 'id'>,
    ): Promise<{ ok: boolean; error?: string; user?: UserAccount }> => {
      const initialPassword = payload.password?.trim() ?? '';
      if (initialPassword.length < 6) {
        const msg = 'Kata sandi awal minimal 6 karakter.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }

      const cleanNik = normalizeIdentityNumber(payload.nik) || undefined;
      const cleanNkk = normalizeIdentityNumber(payload.nkk) || undefined;

      const authRes = await createAuthUserAccount({
        nama: payload.nama,
        email: payload.email,
        password: initialPassword,
        role: payload.role,
        telepon: payload.telepon,
        nik: cleanNik,
        nkk: cleanNkk,
        aktif: payload.aktif,
        keterangan: payload.keterangan,
        mustChangePassword: payload.mustChangePassword,
      });

      if (!authRes.ok || !authRes.id) {
        const msg = authRes.error ?? 'Gagal membuat akun di Supabase Auth.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }

      const newId = authRes.id;
      const prev = dataRef.current;
      const sameNkkStudentIds =
        payload.role === 'wali' && cleanNkk
          ? prev.students
              .filter(
                (s) =>
                  normalizeIdentityNumber(s.nkk) === cleanNkk && !s.isCrossNkkWali,
              )
              .map((s) => s.id)
          : [];
      const combinedAnakIds =
        payload.role === 'wali'
          ? Array.from(new Set([...(payload.anakIds ?? []), ...sameNkkStudentIds]))
          : undefined;
      const combinedSet = new Set(combinedAnakIds ?? []);

      const user: UserAccount = {
        id: newId,
        nama: payload.nama.trim(),
        email: payload.email.trim(),
        role: payload.role,
        telepon: payload.telepon.trim(),
        nik: cleanNik,
        nkk: cleanNkk,
        aktif: payload.aktif,
        anakIds: combinedAnakIds,
        keterangan: payload.keterangan?.trim() || undefined,
      };

      const changedStudents: Student[] = [];
      const nextStudents =
        user.role === 'wali' && combinedSet.size > 0
          ? prev.students.map((s) => {
              if (!combinedSet.has(s.id)) return s;
              const updated: Student = {
                ...s,
                waliId: user.id,
                isCrossNkkWali: isCrossNkkLink(s, user),
              };
              changedStudents.push(updated);
              return updated;
            })
          : prev.students;

      setData((curr) => ({
        ...curr,
        users: [...curr.users, user],
        students: nextStudents,
      }));

      // Buat profile di database setelah user dibuat di Auth
      await dbUpsertUserProfile(
        {
          id: user.id,
          nama: user.nama,
          role: user.role,
          email: user.email,
          telepon: user.telepon,
          nik: user.nik,
          nkk: user.nkk,
          aktif: user.aktif,
          keterangan: user.keterangan,
        },
        handleSyncError,
      );

      if (user.role === 'wali' && combinedAnakIds) {
        await dbSyncGuardianLinks(
          user.id,
          combinedAnakIds,
          nextStudents,
          user.nkk,
          handleSyncError,
        );
        for (const st of changedStudents) {
          await dbUpsertStudent(st, prev.studentDeposits[st.id] ?? 0, handleSyncError);
        }
      }

      showToast(
        sameNkkStudentIds.length > 0
          ? `Akun ${user.nama} dibuat & otomatis menautkan ${sameNkkStudentIds.length} anak sesuai NKK.`
          : `Akun ${user.nama} berhasil ditambahkan.`,
      );
      return { ok: true, user };
    },
    [createAuthUserAccount, handleSyncError, showToast],
  );

  const updateUser = useCallback(
    (id: string, payload: Partial<Omit<UserAccount, 'id'>>) => {
      const prev = dataRef.current;
      const currentTarget = prev.users.find((u) => u.id === id);
      if (!currentTarget) return;

      const nextNik =
        payload.nik !== undefined
          ? normalizeIdentityNumber(payload.nik) || undefined
          : currentTarget.nik;
      const nextNkk =
        payload.nkk !== undefined
          ? normalizeIdentityNumber(payload.nkk) || undefined
          : currentTarget.nkk;
      const nextRole = payload.role ?? currentTarget.role;

      const sameNkkStudentIds =
        nextRole === 'wali' && nextNkk
          ? prev.students
              .filter(
                (s) =>
                  normalizeIdentityNumber(s.nkk) === nextNkk && !s.isCrossNkkWali,
              )
              .map((s) => s.id)
          : [];

      const baseAnakIds =
        payload.anakIds !== undefined ? payload.anakIds : currentTarget.anakIds ?? [];
      const finalAnakIds =
        nextRole === 'wali'
          ? Array.from(new Set([...baseAnakIds, ...sameNkkStudentIds]))
          : undefined;
      const idSet = new Set(finalAnakIds ?? []);

      const updatedUser: UserAccount = {
        ...currentTarget,
        ...payload,
        nik: nextNik,
        nkk: nextNkk,
        anakIds: finalAnakIds,
      };

      const nextUsers = prev.users.map((u) => (u.id === id ? updatedUser : u));
      const changedStudents: Student[] = [];
      let nextStudents = prev.students;
      if (nextRole === 'wali') {
        nextStudents = prev.students.map((s) => {
          if (idSet.has(s.id)) {
            const updated: Student = {
              ...s,
              waliId: id,
              isCrossNkkWali: isCrossNkkLink(s, updatedUser),
            };
            changedStudents.push(updated);
            return updated;
          }
          if (payload.anakIds !== undefined && s.waliId === id) {
            const fallbackNkkWali = findWaliByNkk(
              nextUsers.filter((u) => u.id !== id),
              s.nkk,
            );
            const updated: Student = {
              ...s,
              waliId: fallbackNkkWali?.id ?? '',
              isCrossNkkWali: false,
            };
            changedStudents.push(updated);
            return updated;
          }
          return s;
        });
      }

      setData((curr) => ({
        ...curr,
        users: nextUsers,
        students: nextStudents,
      }));

      void (async () => {
        await dbUpsertUserProfile(updatedUser, handleSyncError);
        if (nextRole === 'wali' && finalAnakIds) {
          await dbSyncGuardianLinks(
            id,
            finalAnakIds,
            nextStudents,
            updatedUser.nkk,
            handleSyncError,
          );
          for (const st of changedStudents) {
            await dbUpsertStudent(st, prev.studentDeposits[st.id] ?? 0, handleSyncError);
          }
        }
      })();
      showToast('Perubahan akun & hak akses tersimpan.');
    },
    [handleSyncError, showToast],
  );

  const deleteUser = useCallback(
    (id: string) => {
      if (currentUser?.id === id) {
        showToast('Tidak dapat menghapus akun yang sedang aktif digunakan.', 'error');
        return;
      }
      setData((prev) => ({
        ...prev,
        users: prev.users.filter((u) => u.id !== id),
        teachers: prev.teachers.map((t) =>
          t.userId === id ? { ...t, userId: undefined } : t,
        ),
      }));
      void dbDeleteById('profiles', id, handleSyncError);
      showToast('Akun pengguna telah dihapus.', 'info');
    },
    [currentUser, handleSyncError, showToast],
  );

  // ==========================================
  // Database Guru & Wali Kelas
  // ==========================================

  const addTeacher = useCallback(
    async (
      payload: Omit<TeacherProfile, 'id'>,
      createLogin?: { email: string; password: string; role: Role },
    ) => {
      let createdAccountId: string | undefined = payload.userId;
      let newUser: UserAccount | undefined;

      if (createLogin && createLogin.email.trim()) {
        if (!createLogin.password || createLogin.password.trim().length < 6) {
          showToast('Kata sandi akun guru minimal 6 karakter.', 'error');
          return;
        }
        const authRes = await createAuthUserAccount({
          nama: payload.nama,
          email: createLogin.email.trim(),
          password: createLogin.password.trim(),
          role: createLogin.role,
          telepon: payload.telepon,
          aktif: payload.aktif,
          keterangan: payload.jabatan.join(' · ') || 'Staf Pengajar',
        });
        if (!authRes.ok || !authRes.id) {
          showToast(
            authRes.error ?? 'Gagal membuat akun login guru di Supabase.',
            'error',
          );
          return;
        }
        createdAccountId = authRes.id;
        newUser = {
          id: authRes.id,
          nama: payload.nama,
          email: createLogin.email.trim(),
          role: createLogin.role,
          telepon: payload.telepon,
          aktif: payload.aktif,
          keterangan: payload.jabatan.join(' · ') || 'Staf Pengajar',
        };
      }

      const newTeacher: TeacherProfile = {
        ...payload,
        id: generateId('tch'),
        userId: createdAccountId || undefined,
      };
      setData((prev) => ({
        ...prev,
        users: newUser ? [...prev.users, newUser] : prev.users,
        teachers: [newTeacher, ...prev.teachers],
      }));
      await dbUpsertTeacher(newTeacher, handleSyncError);
      showToast(
        newUser
          ? `Guru ${payload.nama} ditambahkan & akun login dibuat.`
          : `Data guru ${payload.nama} berhasil ditambahkan.`,
      );
    },
    [createAuthUserAccount, handleSyncError, showToast],
  );

  const updateTeacher = useCallback(
    async (
      id: string,
      payload: Partial<Omit<TeacherProfile, 'id'>>,
      createLogin?: { email: string; password: string; role: Role },
    ) => {
      const prev = dataRef.current;
      const existing = prev.teachers.find((t) => t.id === id);
      if (!existing) return;

      let newUser: UserAccount | undefined;
      let nextUserId = payload.userId !== undefined ? payload.userId : existing.userId;

      if (createLogin && createLogin.email.trim()) {
        if (!createLogin.password || createLogin.password.trim().length < 6) {
          showToast('Kata sandi akun guru minimal 6 karakter.', 'error');
          return;
        }
        const authRes = await createAuthUserAccount({
          nama: payload.nama ?? existing.nama,
          email: createLogin.email.trim(),
          password: createLogin.password.trim(),
          role: createLogin.role,
          telepon: payload.telepon ?? existing.telepon,
          aktif: payload.aktif ?? existing.aktif,
          keterangan:
            (payload.jabatan ?? existing.jabatan).join(' · ') || 'Staf Pengajar',
        });
        if (!authRes.ok || !authRes.id) {
          showToast(
            authRes.error ?? 'Gagal membuat akun login guru di Supabase.',
            'error',
          );
          return;
        }
        nextUserId = authRes.id;
        newUser = {
          id: authRes.id,
          nama: payload.nama ?? existing.nama,
          email: createLogin.email.trim(),
          role: createLogin.role,
          telepon: payload.telepon ?? existing.telepon,
          aktif: payload.aktif ?? existing.aktif,
          keterangan:
            (payload.jabatan ?? existing.jabatan).join(' · ') || 'Staf Pengajar',
        };
      }

      const updatedTeacher: TeacherProfile = {
        ...existing,
        ...payload,
        userId: nextUserId || undefined,
      };

      setData((curr) => ({
        ...curr,
        users: newUser ? [...curr.users, newUser] : curr.users,
        teachers: curr.teachers.map((t) => (t.id === id ? updatedTeacher : t)),
      }));
      await dbUpsertTeacher(updatedTeacher, handleSyncError);
      showToast('Profil guru & pegawai berhasil diperbarui.');
    },
    [createAuthUserAccount, handleSyncError, showToast],
  );

  const deleteTeacher = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        teachers: prev.teachers.filter((t) => t.id !== id),
        homerooms: prev.homerooms.filter((h) => h.teacherId !== id),
      }));
      void dbDeleteById('teachers', id, handleSyncError);
      showToast('Data guru dihapus (akun login & riwayat nilai tetap aman).', 'info');
    },
    [handleSyncError, showToast],
  );

  const addHomeroom = useCallback(
    (payload: Omit<HomeroomAssignment, 'id'>) => {
      const item: HomeroomAssignment = { ...payload, id: generateId('hr') };
      setData((prev) => ({
        ...prev,
        homerooms: [item, ...prev.homerooms],
      }));
      void dbUpsertHomeroom(item, handleSyncError);
      showToast(`Wali kelas ${payload.kelas} (${payload.tahunAjaran}) ditetapkan.`);
    },
    [handleSyncError, showToast],
  );

  const updateHomeroom = useCallback(
    (id: string, payload: Partial<Omit<HomeroomAssignment, 'id'>>) => {
      const existing = dataRef.current.homerooms.find((h) => h.id === id);
      if (!existing) return;
      const updated = { ...existing, ...payload };
      setData((prev) => ({
        ...prev,
        homerooms: prev.homerooms.map((h) => (h.id === id ? updated : h)),
      }));
      void dbUpsertHomeroom(updated, handleSyncError);
      showToast('Penugasan wali kelas diperbarui.');
    },
    [handleSyncError, showToast],
  );

  const deleteHomeroom = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        homerooms: prev.homerooms.filter((h) => h.id !== id),
      }));
      void dbDeleteById('homeroom_assignments', id, handleSyncError);
      showToast('Penugasan wali kelas dihapus.', 'info');
    },
    [handleSyncError, showToast],
  );

  // ==========================================
  // Master Kelas & Rombel
  // ==========================================

  const addClassroom = useCallback(
    (payload: Omit<Classroom, 'id'>) => {
      const paralel = payload.paralel.trim().toUpperCase();
      const nama =
        payload.nama.trim() ||
        formatClassroomName(payload.tingkat, paralel, payload.jenjang);
      const item: Classroom = {
        ...payload,
        paralel,
        nama,
        ruang: payload.ruang?.trim() || undefined,
        id: generateId('cls'),
      };
      setData((prev) => ({
        ...prev,
        classrooms: [...prev.classrooms, item],
      }));
      void dbUpsertClassroom(item, handleSyncError);
      showToast(`Kelas ${item.nama} berhasil ditambahkan.`);
    },
    [handleSyncError, showToast],
  );

  const generateClassrooms = useCallback(
    (payload: {
      jenjang: EducationLevel;
      tingkat: number;
      paralelAwal: string;
      paralelAkhir: string;
      kapasitas: number;
      ruangPrefix?: string;
    }) => {
      const letters = getParalelRange(payload.paralelAwal, payload.paralelAkhir);
      if (letters.length === 0) {
        showToast('Rentang paralel tidak valid.', 'error');
        return { created: 0, skipped: 0 };
      }

      const existingKeys = new Set(
        dataRef.current.classrooms.map((c) => c.nama.trim().toLowerCase()),
      );
      const createdItems: Classroom[] = [];
      let skipped = 0;
      const prefix = payload.ruangPrefix?.trim();

      for (const letter of letters) {
        const nama = formatClassroomName(payload.tingkat, letter, payload.jenjang);
        const key = nama.toLowerCase();
        if (existingKeys.has(key)) {
          skipped += 1;
          continue;
        }
        existingKeys.add(key);
        createdItems.push({
          id: generateId('cls'),
          jenjang: payload.jenjang,
          tingkat: payload.tingkat,
          paralel: letter,
          nama,
          kapasitas: Math.max(1, Number(payload.kapasitas) || 30),
          ruang: prefix
            ? `${prefix}${payload.tingkat}${letter}`
            : `R.${payload.tingkat}${letter}`,
          aktif: true,
        });
      }

      if (createdItems.length > 0) {
        setData((prev) => ({
          ...prev,
          classrooms: [...prev.classrooms, ...createdItems],
        }));
        void (async () => {
          for (const cls of createdItems) {
            await dbUpsertClassroom(cls, handleSyncError);
          }
        })();
      }

      if (createdItems.length > 0 && skipped > 0) {
        showToast(
          `${createdItems.length} rombel baru dibuat (${skipped} duplikat dilewati).`,
        );
      } else if (createdItems.length > 0) {
        showToast(
          `${createdItems.length} rombel ${payload.tingkat}${letters[0]}–${payload.tingkat}${
            letters[letters.length - 1]
          } ${payload.jenjang} berhasil dibuat.`,
        );
      } else {
        showToast('Semua rombel pada rentang tersebut sudah ada.', 'info');
      }

      return { created: createdItems.length, skipped };
    },
    [handleSyncError, showToast],
  );

  const updateClassroom = useCallback(
    (id: string, payload: Partial<Omit<Classroom, 'id'>>) => {
      const prev = dataRef.current;
      const prevItem = prev.classrooms.find((c) => c.id === id);
      if (!prevItem) return;
      const nextNama = payload.nama?.trim() || prevItem.nama;
      const oldNama = prevItem.nama;
      const renamed = nextNama !== oldNama;

      const updatedClassroom: Classroom = {
        ...prevItem,
        ...payload,
        paralel: payload.paralel ? payload.paralel.trim().toUpperCase() : prevItem.paralel,
        nama: nextNama,
        ruang:
          payload.ruang !== undefined
            ? payload.ruang.trim() || undefined
            : prevItem.ruang,
      };

      setData((curr) => ({
        ...curr,
        classrooms: curr.classrooms.map((c) => (c.id === id ? updatedClassroom : c)),
        students: renamed
          ? curr.students.map((s) => (s.kelas === oldNama ? { ...s, kelas: nextNama } : s))
          : curr.students,
        homerooms: renamed
          ? curr.homerooms.map((h) => (h.kelas === oldNama ? { ...h, kelas: nextNama } : h))
          : curr.homerooms,
        schedules: renamed
          ? curr.schedules.map((sc) =>
              sc.kelas === oldNama ? { ...sc, kelas: nextNama } : sc,
            )
          : curr.schedules,
        syllabus: renamed
          ? curr.syllabus.map((sy) =>
              sy.kelas === oldNama ? { ...sy, kelas: nextNama } : sy,
            )
          : curr.syllabus,
        homeworks: renamed
          ? curr.homeworks.map((hw) =>
              hw.kelas === oldNama ? { ...hw, kelas: nextNama } : hw,
            )
          : curr.homeworks,
        assessments: renamed
          ? curr.assessments.map((a) =>
              a.kelas === oldNama ? { ...a, kelas: nextNama } : a,
            )
          : curr.assessments,
        teachingLogs: renamed
          ? curr.teachingLogs.map((l) =>
              l.kelas === oldNama ? { ...l, kelas: nextNama } : l,
            )
          : curr.teachingLogs,
      }));
      void dbUpsertClassroom(updatedClassroom, handleSyncError);
      showToast('Data kelas & rombel berhasil diperbarui.');
    },
    [handleSyncError, showToast],
  );

  const deleteClassroom = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        classrooms: prev.classrooms.filter((c) => c.id !== id),
      }));
      void dbDeleteById('classrooms', id, handleSyncError);
      showToast(
        'Data kelas dihapus dari master (data siswa & jadwal tetap aman).',
        'info',
      );
    },
    [handleSyncError, showToast],
  );

  // ==========================================
  // Akademik Sekolah Formal (KBM & Rapor)
  // ==========================================

  const addSubject = useCallback(
    (payload: Omit<Subject, 'id'>) => {
      const item: Subject = { ...payload, id: generateId('sb') };
      setData((prev) => ({ ...prev, subjects: [...prev.subjects, item] }));
      void dbUpsertSubject(item, handleSyncError);
      showToast(`Mata pelajaran ${payload.nama} ditambahkan.`);
    },
    [handleSyncError, showToast],
  );

  const updateSubject = useCallback(
    (id: string, payload: Partial<Omit<Subject, 'id'>>) => {
      const existing = dataRef.current.subjects.find((s) => s.id === id);
      if (!existing) return;
      const updated = { ...existing, ...payload };
      setData((prev) => ({
        ...prev,
        subjects: prev.subjects.map((s) => (s.id === id ? updated : s)),
      }));
      void dbUpsertSubject(updated, handleSyncError);
      showToast('Data mata pelajaran diperbarui.');
    },
    [handleSyncError, showToast],
  );

  const deleteSubject = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        subjects: prev.subjects.filter((s) => s.id !== id),
        schedules: prev.schedules.filter((sc) => sc.subjectId !== id),
        syllabus: prev.syllabus.filter((sy) => sy.subjectId !== id),
        homeworks: prev.homeworks.filter((hw) => hw.subjectId !== id),
        assessments: prev.assessments.filter((as) => as.subjectId !== id),
      }));
      void dbDeleteById('subjects', id, handleSyncError);
      showToast('Mata pelajaran telah dihapus.', 'info');
    },
    [handleSyncError, showToast],
  );

  const syncSubjectTeachers = useCallback(
    async (subjectId: string, teacherIds: string[]) => {
      setData((prev) => {
        const currentST = Array.isArray(prev?.subjectTeachers) ? prev.subjectTeachers : [];
        return {
          ...prev,
          subjectTeachers: [
            ...currentST.filter(st => st.subjectId !== subjectId),
            ...teacherIds.map(id => ({ subjectId, teacherId: id }))
          ]
        };
      });
      try {
        await dbSyncSubjectTeachers(subjectId, teacherIds, handleSyncError);
        showToast('Guru berhasil ditugaskan.', 'success');
      } catch (e) {
        console.error('syncSubjectTeachers error:', e);
        showToast('Gagal menyimpan guru. Coba lagi.', 'error');
      }
    },
    [handleSyncError, showToast],
  );

  const addSchedule = useCallback(
    (payload: Omit<ScheduleItem, 'id'>) => {
      const item: ScheduleItem = { ...payload, id: generateId('sc') };
      setData((prev) => ({ ...prev, schedules: [...prev.schedules, item] }));
      void dbUpsertSchedules([item], handleSyncError);
      showToast(`Jadwal ${payload.hari} Jam ke-${payload.jamKe} (${payload.kelas}) disimpan.`);
    },
    [handleSyncError, showToast],
  );

  const updateSchedule = useCallback(
    (id: string, payload: Partial<Omit<ScheduleItem, 'id'>>) => {
      const existing = dataRef.current.schedules.find((s) => s.id === id);
      if (!existing) return;
      const updated = { ...existing, ...payload };
      setData((prev) => ({
        ...prev,
        schedules: prev.schedules.map((sc) => (sc.id === id ? updated : sc)),
      }));
      void dbUpsertSchedules([updated], handleSyncError);
      showToast('Jadwal pelajaran diperbarui.');
    },
    [handleSyncError, showToast],
  );

  const deleteSchedule = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        schedules: prev.schedules.filter((sc) => sc.id !== id),
        substitutes: prev.substitutes.filter((sb) => sb.scheduleId !== id),
      }));
      void dbDeleteById('schedules', id, handleSyncError);
      showToast('Slot jadwal dihapus.', 'info');
    },
    [handleSyncError, showToast],
  );

  const importSchedules = useCallback(
    (rows: Omit<ScheduleItem, 'id'>[]) => {
      if (rows.length === 0) return 0;
      const created: ScheduleItem[] = rows.map((r) => ({ ...r, id: generateId('sc') }));
      setData((prev) => ({ ...prev, schedules: [...prev.schedules, ...created] }));
      void dbUpsertSchedules(created, handleSyncError);
      showToast(`${created.length} slot jadwal berhasil diimport dari Excel.`);
      return created.length;
    },
    [handleSyncError, showToast],
  );

  const addSubstitute = useCallback(
    (payload: Omit<SubstituteRecord, 'id' | 'dibuatOleh'>) => {
      const isAdmin = isAdminRole(currentUser?.role);
      const item: SubstituteRecord = {
        ...payload,
        id: generateId('sub'),
        dibuatOleh: currentUser?.nama ?? 'Admin',
        disetujuiOleh: isAdmin && payload.status === 'disetujui' ? currentUser?.nama : undefined,
        tanggalPersetujuan:
          isAdmin && payload.status === 'disetujui' ? getTodayIso() : undefined,
      };
      setData((prev) => ({ ...prev, substitutes: [item, ...prev.substitutes] }));
      void dbUpsertSubstitute(item, dataRef.current.users, handleSyncError);
      showToast(
        item.status === 'menunggu'
          ? 'Pengajuan guru pengganti dikirim. Menunggu persetujuan Admin.'
          : 'Penugasan guru pengganti disetujui dan tercatat.',
      );
    },
    [currentUser, handleSyncError, showToast],
  );

  const updateSubstitute = useCallback(
    (id: string, payload: Partial<Omit<SubstituteRecord, 'id'>>) => {
      const prev = dataRef.current;
      const existing = prev.substitutes.find((s) => s.id === id);
      if (!existing) return;
      const updated = { ...existing, ...payload };
      setData((curr) => ({
        ...curr,
        substitutes: curr.substitutes.map((sb) => (sb.id === id ? updated : sb)),
      }));
      void dbUpsertSubstitute(updated, prev.users, handleSyncError);
      showToast('Data guru pengganti diperbarui.');
    },
    [handleSyncError, showToast],
  );

  const reviewSubstitute = useCallback(
    (
      id: string,
      keputusan: 'disetujui' | 'ditolak',
      opts?: { guruPenggantiId?: string; catatanAdmin?: string },
    ) => {
      const prev = dataRef.current;
      const existing = prev.substitutes.find((s) => s.id === id);
      if (!existing) return;
      const approver = currentUser?.nama ?? 'Super Admin';
      const updated: SubstituteRecord = {
        ...existing,
        status: keputusan,
        guruPenggantiId: opts?.guruPenggantiId || existing.guruPenggantiId,
        catatanAdmin: opts?.catatanAdmin?.trim() || undefined,
        disetujuiOleh: approver,
        tanggalPersetujuan: getTodayIso(),
      };
      setData((curr) => ({
        ...curr,
        substitutes: curr.substitutes.map((sb) => (sb.id === id ? updated : sb)),
      }));
      void dbUpsertSubstitute(updated, prev.users, handleSyncError);
      showToast(
        keputusan === 'disetujui'
          ? 'Pengajuan guru pengganti disetujui.'
          : 'Pengajuan guru pengganti ditolak.',
        keputusan === 'disetujui' ? 'sukses' : 'info',
      );
    },
    [currentUser, handleSyncError, showToast],
  );

  const deleteSubstitute = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        substitutes: prev.substitutes.filter((sb) => sb.id !== id),
      }));
      void dbDeleteById('substitutes', id, handleSyncError);
      showToast('Catatan guru pengganti dihapus.', 'info');
    },
    [handleSyncError, showToast],
  );

  const addSyllabus = useCallback(
    (payload: Omit<SyllabusItem, 'id'>) => {
      const item: SyllabusItem = { ...payload, id: generateId('syl') };
      setData((prev) => ({ ...prev, syllabus: [...prev.syllabus, item] }));
      void dbUpsertSyllabusItems([item], handleSyncError);
      showToast('Topik silabus berhasil ditambahkan.');
    },
    [handleSyncError, showToast],
  );

  const updateSyllabus = useCallback(
    (id: string, payload: Partial<Omit<SyllabusItem, 'id'>>) => {
      const existing = dataRef.current.syllabus.find((s) => s.id === id);
      if (!existing) return;
      const updated = { ...existing, ...payload };
      setData((prev) => ({
        ...prev,
        syllabus: prev.syllabus.map((sy) => (sy.id === id ? updated : sy)),
      }));
      void dbUpsertSyllabusItems([updated], handleSyncError);
      showToast('Progres silabus diperbarui.');
    },
    [handleSyncError, showToast],
  );

  const deleteSyllabus = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        syllabus: prev.syllabus.filter((sy) => sy.id !== id),
      }));
      void dbDeleteById('syllabus_items', id, handleSyncError);
      showToast('Topik silabus dihapus.', 'info');
    },
    [handleSyncError, showToast],
  );

  const importSyllabus = useCallback(
    (rows: Omit<SyllabusItem, 'id'>[]) => {
      if (rows.length === 0) return 0;
      const created: SyllabusItem[] = rows.map((r) => ({ ...r, id: generateId('syl') }));
      setData((prev) => ({ ...prev, syllabus: [...prev.syllabus, ...created] }));
      void dbUpsertSyllabusItems(created, handleSyncError);
      showToast(`${created.length} topik silabus berhasil diimport dari Excel.`);
      return created.length;
    },
    [handleSyncError, showToast],
  );

  const addTeachingLog = useCallback(
    (payload: Omit<TeachingLog, 'id' | 'createdAt'>) => {
      const prev = dataRef.current;
      const log: TeachingLog = {
        ...payload,
        id: generateId('tl'),
        createdAt: new Date().toISOString(),
      };

      let updatedSyllabus: SyllabusItem | undefined;
      const nextSyllabus = prev.syllabus.map((sy) => {
        if (payload.topikSilabusId && sy.id === payload.topikSilabusId) {
          if (payload.tandaiSilabusSelesai) {
            updatedSyllabus = { ...sy, status: 'selesai', tanggalSelesai: payload.tanggal };
            return updatedSyllabus;
          }
          if (sy.status === 'belum') {
            updatedSyllabus = { ...sy, status: 'berjalan' };
            return updatedSyllabus;
          }
        }
        return sy;
      });

      let updatedSub: SubstituteRecord | undefined;
      const nextSubs = prev.substitutes.map((sb) => {
        if (
          payload.isPengganti &&
          payload.substituteId &&
          sb.id === payload.substituteId &&
          sb.status === 'disetujui'
        ) {
          updatedSub = { ...sb, status: 'selesai' };
          return updatedSub;
        }
        return sb;
      });

      setData((curr) => ({
        ...curr,
        teachingLogs: [log, ...curr.teachingLogs],
        syllabus: nextSyllabus,
        substitutes: nextSubs,
      }));

      void (async () => {
        await dbInsertTeachingLog(log, handleSyncError);
        if (updatedSyllabus) {
          await dbUpsertSyllabusItems([updatedSyllabus], handleSyncError);
        }
        if (updatedSub) {
          await dbUpsertSubstitute(updatedSub, prev.users, handleSyncError);
        }
      })();

      showToast(
        `Laporan mengajar (${payload.jumlahJp} JP) tersimpan${
          payload.topikSilabusId && payload.tandaiSilabusSelesai
            ? ' & topik silabus ditandai Selesai'
            : ''
        }.`,
      );
    },
    [handleSyncError, showToast],
  );

  const deleteTeachingLog = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        teachingLogs: prev.teachingLogs.filter((l) => l.id !== id),
      }));
      void dbDeleteById('teaching_logs', id, handleSyncError);
      showToast('Laporan mengajar harian dihapus.', 'info');
    },
    [handleSyncError, showToast],
  );

  const addHomework = useCallback(
    (payload: Omit<Homework, 'id' | 'dibuatOleh' | 'submissions'>) => {
      const item: Homework = {
        ...payload,
        id: generateId('hw'),
        dibuatOleh: currentUser?.nama ?? 'Guru Formal',
        submissions: [],
      };
      setData((prev) => ({ ...prev, homeworks: [item, ...prev.homeworks] }));
      void dbUpsertHomework(item, dataRef.current.users, handleSyncError);
      showToast(`Pekerjaan rumah "${payload.judul}" diterbitkan.`);
    },
    [currentUser, handleSyncError, showToast],
  );

  const updateHomework = useCallback(
    (id: string, payload: Partial<Omit<Homework, 'id'>>) => {
      const prev = dataRef.current;
      const existing = prev.homeworks.find((h) => h.id === id);
      if (!existing) return;
      const updated = { ...existing, ...payload };
      setData((curr) => ({
        ...curr,
        homeworks: curr.homeworks.map((hw) => (hw.id === id ? updated : hw)),
      }));
      void dbUpsertHomework(updated, prev.users, handleSyncError);
      showToast('Data PR diperbarui.');
    },
    [handleSyncError, showToast],
  );

  const deleteHomework = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        homeworks: prev.homeworks.filter((hw) => hw.id !== id),
      }));
      void dbDeleteById('homeworks', id, handleSyncError);
      showToast('Pekerjaan rumah dihapus.', 'info');
    },
    [handleSyncError, showToast],
  );

  const saveHomeworkSubmissions = useCallback(
    (homeworkId: string, submissions: HomeworkSubmission[]) => {
      setData((prev) => ({
        ...prev,
        homeworks: prev.homeworks.map((hw) =>
          hw.id === homeworkId ? { ...hw, submissions } : hw,
        ),
      }));
      void dbSaveHomeworkSubmissions(homeworkId, submissions, handleSyncError);
      showToast('Status & nilai pengumpulan PR disimpan.');
    },
    [handleSyncError, showToast],
  );

  const addAssessment = useCallback(
    (payload: Omit<Assessment, 'id' | 'dibuatOleh' | 'scores'>) => {
      const item: Assessment = {
        ...payload,
        id: generateId('as'),
        dibuatOleh: currentUser?.nama ?? 'Guru Formal',
        scores: {},
      };
      setData((prev) => ({ ...prev, assessments: [item, ...prev.assessments] }));
      void dbUpsertAssessment(item, dataRef.current.users, handleSyncError);
      showToast(`Penilaian "${payload.judul}" berhasil dibuat.`);
    },
    [currentUser, handleSyncError, showToast],
  );

  const updateAssessment = useCallback(
    (id: string, payload: Partial<Omit<Assessment, 'id'>>) => {
      const prev = dataRef.current;
      const existing = prev.assessments.find((a) => a.id === id);
      if (!existing) return;
      const updated = { ...existing, ...payload };
      setData((curr) => ({
        ...curr,
        assessments: curr.assessments.map((a) => (a.id === id ? updated : a)),
      }));
      void dbUpsertAssessment(updated, prev.users, handleSyncError);
      showToast('Data ulangan/ujian diperbarui.');
    },
    [handleSyncError, showToast],
  );

  const deleteAssessment = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        assessments: prev.assessments.filter((a) => a.id !== id),
      }));
      void dbDeleteById('assessments', id, handleSyncError);
      showToast('Penilaian dihapus.', 'info');
    },
    [handleSyncError, showToast],
  );

  const saveAssessmentScores = useCallback(
    (assessmentId: string, scores: Record<string, number>) => {
      setData((prev) => ({
        ...prev,
        assessments: prev.assessments.map((a) =>
          a.id === assessmentId ? { ...a, scores } : a,
        ),
      }));
      void dbSaveAssessmentScores(assessmentId, scores, handleSyncError);
      showToast('Nilai ulangan/ujian tersimpan dan rapor otomatis diperbarui.');
    },
    [handleSyncError, showToast],
  );

  const updateReportSettings = useCallback(
    (settings: ReportSettings) => {
      setData((prev) => ({ ...prev, reportSettings: settings }));
      void dbSaveReportSettings(settings, handleSyncError);
      showToast('Pengaturan bobot & format rapor berhasil disimpan.');
    },
    [handleSyncError, showToast],
  );

  // ==========================================
  // Pengaturan Global Google Apps Script & PPDB
  // ==========================================

  const updateAppsScriptSettings = useCallback(
    (payload: Partial<AppsScriptSettings>) => {
      const nextSettings: AppsScriptSettings = {
        ...dataRef.current.appsScriptSettings,
        ...payload,
      };
      setData((prev) => ({
        ...prev,
        appsScriptSettings: nextSettings,
      }));
      void dbSaveAppsScriptSettings(nextSettings, handleSyncError);
      if (payload.lastTestedAt === undefined) {
        showToast('Pengaturan penyimpanan global Google Apps Script disimpan.');
      }
    },
    [handleSyncError, showToast],
  );

  const addPpdbWave = useCallback(
    (payload: Omit<PpdbWave, 'id'>) => {
      const wave: PpdbWave = {
        ...payload,
        id: generateId('wave'),
      };
      setData((prev) => ({ ...prev, ppdbWaves: [...prev.ppdbWaves, wave] }));
      void dbUpsertPpdbWave(wave, handleSyncError);
      showToast(`Gelombang "${payload.nama}" berhasil ditambahkan.`);
    },
    [handleSyncError, showToast],
  );

  const updatePpdbWave = useCallback(
    (id: string, payload: Partial<Omit<PpdbWave, 'id'>>) => {
      const existing = dataRef.current.ppdbWaves.find((w) => w.id === id);
      if (!existing) return;
      const updated = { ...existing, ...payload };
      setData((prev) => ({
        ...prev,
        ppdbWaves: prev.ppdbWaves.map((w) => (w.id === id ? updated : w)),
      }));
      void dbUpsertPpdbWave(updated, handleSyncError);
      showToast('Jadwal gelombang PPDB diperbarui.');
    },
    [handleSyncError, showToast],
  );

  const deletePpdbWave = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        ppdbWaves: prev.ppdbWaves.filter((w) => w.id !== id),
      }));
      void dbDeleteById('ppdb_waves', id, handleSyncError);
      showToast('Gelombang PPDB dihapus.', 'info');
    },
    [handleSyncError, showToast],
  );

  const addPpdbPage = useCallback(
    (payload: Omit<PpdbPageConfig, 'id' | 'updatedAt'>): PpdbPageConfig => {
      const baseSlug = slugifyPpdb(payload.slug || payload.judul);
      let uniqueSlug = baseSlug;
      let counter = 2;
      while (dataRef.current.ppdbPages.some((p) => p.slug === uniqueSlug)) {
        uniqueSlug = `${baseSlug}-${counter++}`;
      }
      const created: PpdbPageConfig = {
        ...payload,
        id: generateId('ppdb'),
        slug: uniqueSlug,
        updatedAt: new Date().toISOString(),
      };
      setData((prev) => ({ ...prev, ppdbPages: [...prev.ppdbPages, created] }));
      void dbUpsertPpdbPage(created, handleSyncError);
      showToast(`Halaman slug PPDB "?ppdb=${uniqueSlug}" berhasil dibuat.`);
      return created;
    },
    [handleSyncError, showToast],
  );

  const updatePpdbPage = useCallback(
    (id: string, payload: Partial<Omit<PpdbPageConfig, 'id'>>) => {
      const prev = dataRef.current;
      const target = prev.ppdbPages.find((p) => p.id === id);
      if (!target) return;
      const nextSlug =
        payload.slug !== undefined ? slugifyPpdb(payload.slug) : target.slug;
      const collision = prev.ppdbPages.some(
        (other) => other.id !== id && other.slug === nextSlug,
      );
      const updated: PpdbPageConfig = {
        ...target,
        ...payload,
        slug: collision ? `${nextSlug}-${id.slice(-3)}` : nextSlug,
        updatedAt: new Date().toISOString(),
      };

      setData((curr) => ({
        ...curr,
        ppdbPages: curr.ppdbPages.map((p) => (p.id === id ? updated : p)),
      }));
      void dbUpsertPpdbPage(updated, handleSyncError);
      showToast('Perubahan Website Builder PPDB disimpan.');
    },
    [handleSyncError, showToast],
  );

  const deletePpdbPage = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        ppdbPages: prev.ppdbPages.filter((p) => p.id !== id),
      }));
      void dbDeleteById('ppdb_pages', id, handleSyncError);
      showToast('Halaman slug PPDB dihapus.', 'info');
    },
    [handleSyncError, showToast],
  );

  const submitPpdbApplicant = useCallback(
    async (
      payload: Omit<
        PpdbApplicant,
        'id' | 'kodeRegistrasi' | 'createdAt' | 'updatedAt' | 'status' | 'paymentVerified'
      >,
    ): Promise<PpdbApplicant | null> => {
      const prev = dataRef.current;
      const nowIso = new Date().toISOString();
      const wave = prev.ppdbWaves.find((w) => w.id === payload.waveId);
      const waveKode = (wave?.kode || 'G1').toUpperCase();
      const yearPart = (wave?.tahunAjaran || '2027').split('/')[0] || '2027';
      const randSuffix = Math.floor(1000 + Math.random() * 9000);
      const kodeRegistrasi = `PPDB-${yearPart}-${waveKode}-${randSuffix}`;

      const created: PpdbApplicant = {
        ...payload,
        id: generateId('app'),
        kodeRegistrasi,
        status: 'baru',
        paymentVerified: false,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      const saved = await dbInsertPpdbApplicant(created, handleSyncError);
      if (!saved) return null;

      setData((curr) => ({
        ...curr,
        ppdbApplicants: [created, ...curr.ppdbApplicants],
      }));
      showToast(
        `Pendaftaran ${created.namaLengkap} (${kodeRegistrasi}) berhasil dikirim.`,
      );
      return created;
    },
    [handleSyncError, showToast],
  );

  const updatePpdbApplicant = useCallback(
    (id: string, payload: Partial<Omit<PpdbApplicant, 'id'>>) => {
      const prev = dataRef.current;
      const target = prev.ppdbApplicants.find((a) => a.id === id);
      if (!target) return;
      const updated: PpdbApplicant = {
        ...target,
        ...payload,
        updatedAt: new Date().toISOString(),
      };
      setData((curr) => ({
        ...curr,
        ppdbApplicants: curr.ppdbApplicants.map((a) => (a.id === id ? updated : a)),
      }));
      void dbUpdatePpdbApplicant(updated, handleSyncError);
      showToast('Data pendaftar PPDB diperbarui.');
    },
    [handleSyncError, showToast],
  );

  const deletePpdbApplicant = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        ppdbApplicants: prev.ppdbApplicants.filter((a) => a.id !== id),
      }));
      void dbDeleteById('ppdb_applicants', id, handleSyncError);
      showToast('Data pendaftar PPDB dihapus.', 'info');
    },
    [handleSyncError, showToast],
  );

  const convertPpdbApplicantToStudent = useCallback(
    async (applicantId: string, kelasOverride?: string): Promise<Student | null> => {
      const prev = dataRef.current;
      const target = prev.ppdbApplicants.find((a) => a.id === applicantId);
      if (!target) return null;
      if (target.convertedStudentId) {
        const existing = prev.students.find((s) => s.id === target.convertedStudentId);
        if (existing) {
          showToast(
            `${target.namaLengkap} sudah terdaftar di Database Siswa (${existing.nis}).`,
            'info',
          );
          return existing;
        }
      }

      const defaultClass =
        kelasOverride ||
        prev.classrooms.find(
          (c) =>
            c.aktif &&
            c.jenjang === target.jenjangTujuan &&
            c.tingkat === target.tingkatTujuan,
        )?.nama ||
        `${target.tingkatTujuan}A ${target.jenjangTujuan}`;

      const nisYear = new Date().getFullYear();
      const nis = `AM-${nisYear}-${String(prev.students.length + 1).padStart(3, '0')}`;
      const newStudentId = generateId('st');

      const cleanNkk = normalizeIdentityNumber(target.nkk) || undefined;
      const cleanNikWali = normalizeIdentityNumber(target.nikWali) || undefined;
      const cleanNikSiswa = normalizeIdentityNumber(target.nik) || undefined;
      const emailLower = (target.emailWali ?? '').trim().toLowerCase();

      const existingByNkk = cleanNkk ? findWaliByNkk(prev.users, cleanNkk) : undefined;
      const existingByNikWali = cleanNikWali
        ? prev.users.find(
            (u) =>
              u.role === 'wali' &&
              normalizeIdentityNumber(u.nik) === cleanNikWali,
          )
        : undefined;
      const existingByContact = prev.users.find(
        (u) =>
          u.role === 'wali' &&
          (u.email.toLowerCase() === emailLower ||
            u.telepon.replace(/\D/g, '') === target.noWhatsapp.replace(/\D/g, '')),
      );
      const existingWali = existingByNkk ?? existingByNikWali ?? existingByContact;

      let waliId = '';
      let nextUsers = prev.users;
      let resolvedCrossNkk = false;

      if (existingWali) {
        waliId = existingWali.id;
        const updatedWali: UserAccount = {
          ...existingWali,
          nkk: existingWali.nkk || cleanNkk,
          nik: existingWali.nik || cleanNikWali,
          anakIds: Array.from(new Set([...(existingWali.anakIds ?? []), newStudentId])),
        };
        resolvedCrossNkk = isCrossNkkLink({ nkk: cleanNkk }, updatedWali);
        nextUsers = prev.users.map((u) => (u.id === existingWali.id ? updatedWali : u));
        await dbUpsertUserProfile(updatedWali, handleSyncError);
      } else if (emailLower && emailLower.includes('@')) {
        const tempPass = generateRandomTempPassword();
        const authRes = await createAuthUserAccount({
          nama: target.namaWali || target.namaAyah || `Wali ${target.namaLengkap}`,
          email: emailLower,
          password: tempPass,
          role: 'wali',
          telepon: target.noWhatsapp,
          nik: cleanNikWali,
          nkk: cleanNkk,
          aktif: true,
          keterangan: `Akun otomatis hasil penerimaan PPDB ${target.kodeRegistrasi}`,
          mustChangePassword: true,
        });
        if (authRes.ok && authRes.id) {
          waliId = authRes.id;
          const newWali: UserAccount = {
            id: waliId,
            nama: target.namaWali || target.namaAyah || `Wali ${target.namaLengkap}`,
            email: emailLower,
            role: 'wali',
            telepon: target.noWhatsapp,
            nik: cleanNikWali,
            nkk: cleanNkk,
            aktif: true,
            anakIds: [newStudentId],
            keterangan: `Akun otomatis hasil penerimaan PPDB ${target.kodeRegistrasi}`,
            mustChangePassword: true,
          };
          nextUsers = [...prev.users, newWali];
        }
      }

      const newStudent: Student = {
        id: newStudentId,
        nis,
        nik: cleanNikSiswa,
        nkk: cleanNkk,
        nama: target.namaLengkap,
        jenisKelamin: target.jenisKelamin,
        kelas: defaultClass,
        asrama: target.programs.includes('pesantren')
          ? target.jenisKelamin === 'L'
            ? 'Asrama Putra (Baru)'
            : 'Asrama Putri (Baru)'
          : undefined,
        tanggalLahir: target.tanggalLahir,
        waliId,
        isCrossNkkWali: resolvedCrossNkk,
        programs: target.programs.length > 0 ? target.programs : ['formal'],
        diskonSpp: 0,
        status: 'aktif',
      };

      const nowIso = new Date().toISOString();
      const updatedApplicant: PpdbApplicant = {
        ...target,
        status: 'diterima',
        convertedStudentId: newStudentId,
        convertedAt: nowIso,
        updatedAt: nowIso,
      };

      setData((curr) => ({
        ...curr,
        users: nextUsers,
        students: [newStudent, ...curr.students],
        ppdbApplicants: curr.ppdbApplicants.map((a) =>
          a.id === applicantId ? updatedApplicant : a,
        ),
      }));

      await dbUpsertStudent(newStudent, 0, handleSyncError);
      await dbUpdatePpdbApplicant(updatedApplicant, handleSyncError);

      showToast(
        `${target.namaLengkap} diterima & aktif di kelas ${defaultClass} (NIS ${nis}).`,
      );
      return newStudent;
    },
    [createAuthUserAccount, handleSyncError, showToast],
  );

  const value: AppContextValue = {
    data,
    currentUser,
    authLoading,
    supabaseReady: isSupabaseConfigured,
    hasExistingUsers,
    activeMenu,
    setActiveMenu,
    selectedChildId,
    setSelectedChildId,
    waliChildren,
    toasts,
    showToast,
    dismissToast,
    refreshData,
    loginWithEmail,
    registerFirstAdmin,
    logout,
    changeOwnPassword,
    adminResetUserPassword,
    addStudent,
    updateStudent,
    deleteStudent,
    importStudents,
    generateMonthlySpp,
    createOptionalFee,
    issueOneTimeFee,
    uploadPaymentProof,
    verifyPayment,
    submitPayment,
    verifyPaymentRecord,
    applyDepositToInvoice,
    deleteInvoice,
    addFeeItem,
    updateFeeItem,
    deleteFeeItem,
    addPaymentChannel,
    updatePaymentChannel,
    deletePaymentChannel,
    setDefaultPaymentChannel,
    addAcademic,
    updateAcademic,
    deleteAcademic,
    addHafalan,
    updateHafalan,
    accHafalan,
    deleteHafalan,
    updateTahfidzConfig,
    addBaca,
    updateBaca,
    deleteBaca,
    saveAttendanceBatch,
    addUser,
    updateUser,
    deleteUser,
    getAllowedMenus,
    toggleRoleMenu: (role: Role, menuId: MenuId) => {
      if (menuId === 'dashboard') {
        showToast('Menu Dashboard wajib aktif untuk semua peran.', 'info');
        return;
      }
      if (role === 'admin' && menuId === 'rbac') {
        showToast(
          'Menu Akun & Hak Akses wajib aktif untuk Super Admin agar tidak terkunci.',
          'info',
        );
        return;
      }
      const current = new Set<MenuId>(
        dataRef.current.roleMenus?.[role] ?? DEFAULT_ROLE_MENUS[role],
      );
      if (current.has(menuId)) {
        current.delete(menuId);
      } else {
        current.add(menuId);
      }
      current.add('dashboard');
      if (role === 'admin') current.add('rbac');
      const nextMenus = Array.from(current);

      setData((prev) => ({
        ...prev,
        roleMenus: {
          ...prev.roleMenus,
          [role]: nextMenus,
        },
      }));
      void dbSaveRoleMenu(role, nextMenus, handleSyncError);
      const menuLabel = MENU_CATALOG.find((m) => m.id === menuId)?.label ?? menuId;
      showToast(`Akses menu "${menuLabel}" untuk ${ROLE_META[role].label} diperbarui.`);
    },
    resetRoleMenus: (role?: Role) => {
      const nextRoleMenus: RoleMenuPermissions = role
        ? { ...dataRef.current.roleMenus, [role]: [...DEFAULT_ROLE_MENUS[role]] }
        : {
            admin: [...DEFAULT_ROLE_MENUS.admin],
            operator: [...DEFAULT_ROLE_MENUS.operator],
            keuangan: [...DEFAULT_ROLE_MENUS.keuangan],
            guru: [...DEFAULT_ROLE_MENUS.guru],
            ustadz: [...DEFAULT_ROLE_MENUS.ustadz],
            pelatih: [...DEFAULT_ROLE_MENUS.pelatih],
            wali: [...DEFAULT_ROLE_MENUS.wali],
          };

      setData((prev) => ({
        ...prev,
        roleMenus: nextRoleMenus,
      }));
      void (async () => {
        const rolesToSave = role ? [role] : ROLE_ORDER;
        for (const r of rolesToSave) {
          await dbSaveRoleMenu(r, nextRoleMenus[r], handleSyncError);
        }
      })();
      showToast(
        role
          ? `Akses menu ${ROLE_META[role].label} dikembalikan ke pengaturan default.`
          : 'Seluruh akses menu peran dikembalikan ke pengaturan default.',
        'info',
      );
    },
    addTeacher,
    updateTeacher,
    deleteTeacher,
    addHomeroom,
    updateHomeroom,
    deleteHomeroom,
    addClassroom,
    generateClassrooms,
    updateClassroom,
    deleteClassroom,
    addSubject,
    updateSubject,
    deleteSubject,
    addSchedule,
    updateSchedule,
    deleteSchedule,
    importSchedules,
    addSubstitute,
    updateSubstitute,
    reviewSubstitute,
    deleteSubstitute,
    addSyllabus,
    updateSyllabus,
    deleteSyllabus,
    importSyllabus,
    addTeachingLog,
    deleteTeachingLog,
    addHomework,
    updateHomework,
    deleteHomework,
    saveHomeworkSubmissions,
    addAssessment,
    updateAssessment,
    deleteAssessment,
    saveAssessmentScores,
    updateReportSettings,
    syncSubjectTeachers,
    updateAppsScriptSettings,
    addPpdbWave,
    updatePpdbWave,
    deletePpdbWave,
    addPpdbPage,
    updatePpdbPage,
    deletePpdbPage,
    submitPpdbApplicant,
    updatePpdbApplicant,
    deletePpdbApplicant,
    convertPpdbApplicantToStudent,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp harus digunakan di dalam AppProvider');
  return ctx;
}
