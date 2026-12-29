import { supabase } from '../lib/supabase';
import { EMPTY_APP_DATA } from '../data/seed';
import {
  AcademicProgress,
  AppStateData,
  AppsScriptSettings,
  Assessment,
  AssessmentType,
  AttendanceRecord,
  BacaProgress,
  Classroom,
  DEFAULT_ROLE_MENUS,
  EducationLevel,
  FeeItem,
  FeeTierOverride,
  HafalanProgress,
  HariSekolah,
  HomeroomAssignment,
  Homework,
  HomeworkSubmission,
  Invoice,
  MENU_CATALOG,
  MenuId,
  PaymentChannel,
  PaymentProofFile,
  PaymentRecord,
  PpdbApplicant,
  PpdbBuilderBlock,
  PpdbDocumentFile,
  PpdbDocumentRequirement,
  PpdbFaqItem,
  PpdbPageConfig,
  PpdbSlidePhoto,
  PpdbWave,
  ProgramId,
  ROLE_ORDER,
  ReportSettings,
  Role,
  RoleMenuPermissions,
  ScheduleItem,
  Student,
  Subject,
  SubstituteRecord,
  SyllabusItem,
  TahfidzStudentConfig,
  TeacherProfile,
  TeachingLog,
  UserAccount,
} from '../types';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function asUuidOrNull(val?: string | null): string | null {
  if (!val) return null;
  const trimmed = val.trim();
  return UUID_RE.test(trimmed) ? trimmed : null;
}

export function resolveProfileUuid(
  val: string | undefined | null,
  users: UserAccount[],
): string | null {
  if (!val) return null;
  if (UUID_RE.test(val.trim())) return val.trim();
  const found = users.find((u) => u.nama.toLowerCase() === val.trim().toLowerCase());
  return found ? asUuidOrNull(found.id) : null;
}

export function resolveProfileDisplay(
  val: string | undefined | null,
  userMap: Map<string, UserAccount>,
): string | undefined {
  if (!val) return undefined;
  return userMap.get(val)?.nama ?? val;
}

function sanitizeMenus(raw: Partial<RoleMenuPermissions>): RoleMenuPermissions {
  const validIds = new Set<MenuId>(MENU_CATALOG.map((m) => m.id));
  const result = {} as RoleMenuPermissions;
  for (const role of ROLE_ORDER) {
    const saved = raw[role];
    const base = Array.isArray(saved)
      ? saved.filter((id): id is MenuId => validIds.has(id as MenuId))
      : [...DEFAULT_ROLE_MENUS[role]];
    const set = new Set<MenuId>(base);
    set.add('dashboard');
    if (role === 'admin') set.add('rbac');
    result[role] = Array.from(set);
  }
  return result;
}

function toDbDateOrNull(val?: string | null): string | null {
  if (!val) return null;
  const trimmed = val.trim();
  if (!trimmed) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  return trimmed.slice(0, 10);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type DbRow = Record<string, any>;

function mapPaymentChannelFromDb(row: DbRow): PaymentChannel {
  return {
    id: String(row.id),
    tipe: row.tipe,
    provider: String(row.provider ?? ''),
    nomor: row.nomor ?? undefined,
    atasNama: String(row.atas_nama ?? ''),
    peruntukan: row.peruntukan ?? undefined,
    instruksi: row.instruksi ?? undefined,
    qrisDataUrl: row.qris_url ?? undefined,
    qrisFileName: row.qris_file_name ?? undefined,
    isDefault: Boolean(row.is_default),
    aktif: Boolean(row.aktif),
  };
}

function mapFeeItemFromDb(row: DbRow, tiers: DbRow[]): FeeItem {
  return {
    id: String(row.id),
    nama: String(row.nama ?? ''),
    kategori: row.kategori,
    nominalDefault: Number(row.nominal_default ?? 0),
    targetMode: row.target_mode,
    targetProgram: (row.target_program as ProgramId | null) ?? undefined,
    tierOverrides: tiers
      .filter((t) => String(t.fee_item_id) === String(row.id))
      .map(
        (t): FeeTierOverride => ({
          jenjang: t.jenjang as EducationLevel,
          tingkat: Number(t.tingkat),
          nominal: Number(t.nominal),
        }),
      ),
    tahunAjaran: row.tahun_ajaran ?? undefined,
    aktif: Boolean(row.aktif),
    deskripsi: row.deskripsi ?? undefined,
  };
}

function mapPpdbWaveFromDb(row: DbRow): PpdbWave {
  return {
    id: String(row.id),
    nama: String(row.nama ?? ''),
    kode: String(row.kode ?? ''),
    tahunAjaran: String(row.tahun_ajaran ?? ''),
    tanggalMulai: String(row.tanggal_mulai ?? ''),
    tanggalSelesai: String(row.tanggal_selesai ?? ''),
    kuota: Number(row.kuota ?? 100),
    biayaPendaftaran: Number(row.biaya_pendaftaran ?? 0),
    potonganEarlyBird: Number(row.potongan_early_bird ?? 0),
    deskripsi: row.deskripsi ?? undefined,
    manualOverride: row.manual_override ?? 'auto',
  };
}

function mapPpdbPageFromDb(row: DbRow, reqRows: DbRow[]): PpdbPageConfig {
  const reqs: PpdbDocumentRequirement[] = reqRows
    .filter((r) => String(r.page_id) === String(row.id))
    .sort((a, b) => Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0))
    .map((r) => ({
      id: String(r.id),
      kode: String(r.kode ?? ''),
      nama: String(r.nama ?? ''),
      wajib: Boolean(r.wajib),
      format: String(r.format ?? 'PDF / JPG / PNG (maks. 5 MB)'),
      keterangan: r.keterangan ?? undefined,
    }));

  return {
    id: String(row.id),
    slug: String(row.slug ?? ''),
    judul: String(row.judul ?? ''),
    subjudul: String(row.subjudul ?? ''),
    badgeTeks: String(row.badge_teks ?? 'PPDB Online'),
    aktif: Boolean(row.aktif),
    themeColor: row.theme_color ?? 'emerald',
    heroImageUrl: row.hero_image_url ?? undefined,
    slidePhotos: Array.isArray(row.slide_photos)
      ? (row.slide_photos as PpdbSlidePhoto[])
      : [],
    autoWaveByDateNow: Boolean(row.auto_wave_by_date_now),
    pinnedWaveId: row.pinned_wave_id ?? undefined,
    targetJenjangList: Array.isArray(row.target_jenjang_list)
      ? (row.target_jenjang_list as EducationLevel[])
      : ['SMP', 'SMA'],
    allowedPrograms: Array.isArray(row.allowed_programs)
      ? (row.allowed_programs as ProgramId[])
      : ['formal', 'pesantren'],
    contactWhatsapp: String(row.contact_whatsapp ?? ''),
    contactEmail: String(row.contact_email ?? ''),
    alamatKampus: String(row.alamat_kampus ?? ''),
    jamOperasional: row.jam_operasional ?? undefined,
    mapsUrl: row.maps_url ?? undefined,
    footerCatatan: row.footer_catatan ?? undefined,
    documentRequirements: reqs,
    faqItems: Array.isArray(row.faq_items) ? (row.faq_items as PpdbFaqItem[]) : [],
    blocks: Array.isArray(row.blocks) ? (row.blocks as PpdbBuilderBlock[]) : [],
    updatedAt: String(row.updated_at ?? new Date().toISOString()),
  };
}

function mapPpdbApplicantFromDb(row: DbRow, docRows: DbRow[]): PpdbApplicant {
  const docs: PpdbDocumentFile[] = docRows
    .filter((d) => String(d.applicant_id) === String(row.id))
    .map((d) => ({
      requirementId: String(d.requirement_id ?? ''),
      kode: String(d.kode ?? ''),
      namaDokumen: String(d.nama_dokumen ?? ''),
      fileName: String(d.file_name ?? ''),
      mimeType: String(d.mime_type ?? ''),
      dataUrl: String(d.file_url ?? ''),
      driveUrl: d.drive_url ?? undefined,
      driveFileId: d.drive_file_id ?? undefined,
      driveFolderPath: d.drive_folder_path ?? undefined,
      storageMode: d.storage_mode === 'apps_script' ? 'apps_script' : 'local',
      uploadedAt: String(d.uploaded_at ?? ''),
      verifikasiStatus: d.verifikasi_status ?? 'menunggu',
      catatanVerifikasi: d.catatan_verifikasi ?? undefined,
    }));

  return {
    id: String(row.id),
    kodeRegistrasi: String(row.kode_registrasi ?? ''),
    pageId: String(row.page_id ?? ''),
    pageSlug: String(row.page_slug ?? ''),
    waveId: String(row.wave_id ?? ''),
    waveNama: String(row.wave_nama ?? ''),
    namaLengkap: String(row.nama_lengkap ?? ''),
    nkk: row.nkk ?? undefined,
    nik: String(row.nik ?? ''),
    nisn: row.nisn ?? undefined,
    jenisKelamin: row.jenis_kelamin === 'P' ? 'P' : 'L',
    tempatLahir: String(row.tempat_lahir ?? ''),
    tanggalLahir: String(row.tanggal_lahir ?? ''),
    anakKe: row.anak_ke !== null && row.anak_ke !== undefined ? Number(row.anak_ke) : undefined,
    jumlahSaudara:
      row.jumlah_saudara !== null && row.jumlah_saudara !== undefined
        ? Number(row.jumlah_saudara)
        : undefined,
    alamatLengkap: String(row.alamat_lengkap ?? ''),
    kota: String(row.kota ?? ''),
    asalSekolah: String(row.asal_sekolah ?? ''),
    jenjangTujuan: row.jenjang_tujuan as EducationLevel,
    tingkatTujuan: Number(row.tingkat_tujuan ?? 7),
    programs: Array.isArray(row.programs) ? (row.programs as ProgramId[]) : ['formal'],
    ukuranSeragam: row.ukuran_seragam ?? undefined,
    catatanKesehatan: row.catatan_kesehatan ?? undefined,
    namaAyah: String(row.nama_ayah ?? ''),
    pekerjaanAyah: row.pekerjaan_ayah ?? undefined,
    namaIbu: String(row.nama_ibu ?? ''),
    pekerjaanIbu: row.pekerjaan_ibu ?? undefined,
    namaWali: String(row.nama_wali ?? ''),
    hubunganWali: String(row.hubungan_wali ?? ''),
    nikWali: row.nik_wali ?? undefined,
    penghasilanWali: row.penghasilan_wali ?? undefined,
    noWhatsapp: String(row.no_whatsapp ?? ''),
    emailWali: row.email_wali ?? undefined,
    documents: docs,
    biayaPendaftaran: Number(row.biaya_pendaftaran ?? 0),
    paymentChannelId: row.payment_channel_id ?? undefined,
    paymentChannelLabel: row.payment_channel_label ?? undefined,
    paymentProof: (row.payment_proof as PaymentProofFile | null) ?? undefined,
    paymentVerified: Boolean(row.payment_verified),
    status: row.status,
    jadwalTes: row.jadwal_tes ?? undefined,
    nilaiSeleksi: row.nilai_seleksi ?? undefined,
    catatanPanitia: row.catatan_panitia ?? undefined,
    catatanPendaftar: row.catatan_pendaftar ?? undefined,
    convertedStudentId: row.converted_student_id ?? undefined,
    convertedAt: row.converted_at ?? undefined,
    createdAt: String(row.created_at ?? ''),
    updatedAt: String(row.updated_at ?? ''),
  };
}

export async function checkHasAnyUsers(): Promise<boolean | null> {
  if (!supabase) return null;
  try {
    const { data, error } = await supabase.rpc('has_any_users');
    if (error) return null;
    return Boolean(data);
  } catch {
    return null;
  }
}

export async function fetchPublicPpdbData(): Promise<Partial<AppStateData>> {
  if (!supabase) return {};

  const [pagesRes, reqsRes, wavesRes, channelsRes, feesRes, tiersRes, appsScriptRes] =
    await Promise.all([
      supabase.from('ppdb_pages').select('*').eq('aktif', true),
      supabase.from('ppdb_document_requirements').select('*').order('sort_order', { ascending: true }),
      supabase.from('ppdb_waves').select('*').order('tanggal_mulai', { ascending: true }),
      supabase.from('payment_channels').select('*').eq('aktif', true),
      supabase.from('fee_items').select('*').eq('aktif', true),
      supabase.from('fee_tier_overrides').select('*'),
      supabase.rpc('get_public_apps_script_config'),
    ]);

  const pagesRows = (pagesRes.data ?? []) as DbRow[];
  const reqRows = (reqsRes.data ?? []) as DbRow[];
  const wavesRows = (wavesRes.data ?? []) as DbRow[];
  const channelRows = (channelsRes.data ?? []) as DbRow[];
  const feeRows = (feesRes.data ?? []) as DbRow[];
  const tierRows = (tiersRes.data ?? []) as DbRow[];

  const asRow = Array.isArray(appsScriptRes.data)
    ? (appsScriptRes.data[0] as DbRow | undefined)
    : undefined;

  return {
    ppdbPages: pagesRows.map((p) => mapPpdbPageFromDb(p, reqRows)),
    ppdbWaves: wavesRows.map(mapPpdbWaveFromDb),
    paymentChannels: channelRows.map(mapPaymentChannelFromDb),
    feeItems: feeRows.map((f) => mapFeeItemFromDb(f, tierRows)),
    appsScriptSettings: asRow
      ? {
          ...EMPTY_APP_DATA.appsScriptSettings,
          enabled: Boolean(asRow.enabled),
          webAppUrl: String(asRow.web_app_url ?? ''),
          rootFolderId: String(asRow.root_folder_id ?? ''),
          rootFolderName: String(asRow.root_folder_name ?? 'Arsip_AlMizan_EduSuite'),
          ppdbFolderPattern:
            (asRow.ppdb_folder_pattern as AppsScriptSettings['ppdbFolderPattern']) ??
            'tahun_gelombang_pendaftar',
        }
      : EMPTY_APP_DATA.appsScriptSettings,
  };
}

export async function fetchAuthenticatedAppData(): Promise<AppStateData> {
  if (!supabase) return EMPTY_APP_DATA;

  const [
    profilesRes,
    rbacRes,
    classroomsRes,
    teachersRes,
    teacherSubRes,
    homeroomsRes,
    studentsRes,
    guardianLinksRes,
    channelsRes,
    feeItemsRes,
    feeTiersRes,
    invoicesRes,
    paymentsRes,
    allocationsRes,
    proofsRes,
    subjectsRes,
    schedulesRes,
    substitutesRes,
    syllabusRes,
    teachingLogsRes,
    subjectsTeachersRes,
    homeworksRes,
    hwSubsRes,
    assessmentsRes,
    assessmentScoresRes,
    reportSettingsRes,
    academicProgRes,
    tahfidzCfgRes,
    hafalanRes,
    bacaRes,
    attendanceRes,
    appsScriptRes,
    ppdbWavesRes,
    ppdbPagesRes,
    ppdbDocReqsRes,
    ppdbApplicantsRes,
    ppdbAppDocsRes,
  ] = await Promise.all([
    supabase.from('profiles').select('*').order('created_at', { ascending: true }),
    supabase.from('role_menu_permissions').select('*'),
    supabase.from('classrooms').select('*').order('tingkat', { ascending: true }),
    supabase.from('teachers').select('*').order('nama', { ascending: true }),
    supabase.from('teacher_subjects').select('*'),
    supabase.from('homeroom_assignments').select('*'),
    supabase.from('students').select('*').order('nama', { ascending: true }),
    supabase.from('guardian_student_links').select('*'),
    supabase.from('payment_channels').select('*'),
    supabase.from('fee_items').select('*'),
    supabase.from('fee_tier_overrides').select('*'),
    supabase.from('invoices').select('*').order('created_at', { ascending: false }),
    supabase.from('payments').select('*').order('created_at', { ascending: false }),
    supabase.from('payment_allocations').select('*'),
    supabase.from('payment_proofs').select('*'),
    supabase.from('subjects').select('*').order('nama', { ascending: true }),
    supabase.from('schedules').select('*'),
    supabase.from('substitutes').select('*').order('tanggal', { ascending: false }),
    supabase.from('syllabus_items').select('*').order('pertemuan_ke', { ascending: true }),
    supabase.from('teaching_logs').select('*').order('tanggal', { ascending: false }),
    supabase.from('subjects_teachers').select('*'),
    supabase.from('homeworks').select('*').order('tanggal_diberikan', { ascending: false }),
    supabase.from('homework_submissions').select('*'),
    supabase.from('assessments').select('*').order('tanggal', { ascending: false }),
    supabase.from('assessment_scores').select('*'),
    supabase.from('report_settings').select('*').limit(1),
    supabase.from('academic_progress').select('*').order('tanggal', { ascending: false }),
    supabase.from('tahfidz_student_configs').select('*'),
    supabase.from('hafalan_progress').select('*').order('tanggal', { ascending: false }),
    supabase.from('baca_progress').select('*').order('tanggal', { ascending: false }),
    supabase.from('attendance_records').select('*').order('tanggal', { ascending: false }),
    supabase.from('apps_script_settings').select('*').limit(1),
    supabase.from('ppdb_waves').select('*').order('tanggal_mulai', { ascending: true }),
    supabase.from('ppdb_pages').select('*'),
    supabase.from('ppdb_document_requirements').select('*').order('sort_order', { ascending: true }),
    supabase.from('ppdb_applicants').select('*').order('created_at', { ascending: false }),
    supabase.from('ppdb_applicant_documents').select('*'),
  ]);

  const guardianRows = (guardianLinksRes.data ?? []) as DbRow[];
  const studentRows = (studentsRes.data ?? []) as DbRow[];

  const users: UserAccount[] = ((profilesRes.data ?? []) as DbRow[]).map((p) => {
    const id = String(p.id);
    const linkedFromLinks = guardianRows
      .filter((g) => String(g.wali_id) === id)
      .map((g) => String(g.student_id));
    const linkedFromStudents = studentRows
      .filter((s) => String(s.wali_id ?? '') === id)
      .map((s) => String(s.id));
    const anakIds =
      p.role === 'wali'
        ? Array.from(new Set([...linkedFromLinks, ...linkedFromStudents]))
        : undefined;
    return {
      id,
      nama: String(p.nama ?? ''),
      email: String(p.email ?? ''),
      role: p.role as Role,
      telepon: String(p.telepon ?? ''),
      nik: p.nik ?? undefined,
      nkk: p.nkk ?? undefined,
      aktif: Boolean(p.aktif),
      anakIds,
      keterangan: p.keterangan ?? undefined,
      mustChangePassword: Boolean(p.must_change_password),
      passwordUpdatedAt: p.password_updated_at ?? undefined,
    };
  });

  const userMap = new Map(users.map((u) => [u.id, u]));

  const rawRbac: Partial<RoleMenuPermissions> = {};
  for (const row of (rbacRes.data ?? []) as DbRow[]) {
    rawRbac[row.role as Role] = Array.isArray(row.menus) ? (row.menus as MenuId[]) : [];
  }
  const roleMenus = sanitizeMenus(rawRbac);

  const classrooms: Classroom[] = ((classroomsRes.data ?? []) as DbRow[]).map((c) => ({
    id: String(c.id),
    jenjang: c.jenjang as EducationLevel,
    tingkat: Number(c.tingkat),
    paralel: String(c.paralel ?? 'A'),
    nama: String(c.nama ?? ''),
    kapasitas: Number(c.kapasitas ?? 30),
    ruang: c.ruang ?? undefined,
    aktif: Boolean(c.aktif),
  }));

  const teacherSubRows = (teacherSubRes.data ?? []) as DbRow[];
  const teachers: TeacherProfile[] = ((teachersRes.data ?? []) as DbRow[]).map((t) => ({
    id: String(t.id),
    userId: t.user_id ?? undefined,
    nip: String(t.nip ?? ''),
    nama: String(t.nama ?? ''),
    jenisKelamin: t.jenis_kelamin === 'P' ? 'P' : 'L',
    telepon: String(t.telepon ?? ''),
    statusKepegawaian: t.status_kepegawaian,
    pendidikan: t.pendidikan ?? undefined,
    tanggalBergabung: t.tanggal_bergabung ?? undefined,
    jabatan: Array.isArray(t.jabatan) ? (t.jabatan as string[]) : [],
    subjectIds: teacherSubRows
      .filter((ts) => String(ts.teacher_id) === String(t.id))
      .map((ts) => String(ts.subject_id)),
    aktif: Boolean(t.aktif),
    catatan: t.catatan ?? undefined,
  }));

  const homerooms: HomeroomAssignment[] = ((homeroomsRes.data ?? []) as DbRow[]).map((h) => ({
    id: String(h.id),
    tahunAjaran: String(h.tahun_ajaran ?? ''),
    kelas: String(h.kelas ?? ''),
    teacherId: String(h.teacher_id ?? ''),
    catatan: h.catatan ?? undefined,
  }));

  const studentDeposits: Record<string, number> = {};
  const students: Student[] = studentRows.map((s) => {
    const sid = String(s.id);
    const dep = Number(s.deposit_balance ?? 0);
    if (dep > 0) studentDeposits[sid] = dep;
    return {
      id: sid,
      nis: String(s.nis ?? ''),
      nik: s.nik ?? undefined,
      nkk: s.nkk ?? undefined,
      isCrossNkkWali: Boolean(s.is_cross_nkk_wali),
      nama: String(s.nama ?? ''),
      jenisKelamin: s.jenis_kelamin === 'P' ? 'P' : 'L',
      kelas: String(s.kelas ?? ''),
      asrama: s.asrama ?? undefined,
      tanggalLahir: String(s.tanggal_lahir ?? ''),
      waliId: String(s.wali_id ?? ''),
      programs: Array.isArray(s.programs) ? (s.programs as ProgramId[]) : ['formal'],
      diskonSpp: Number(s.diskon_spp ?? 0),
      alasanDiskon: s.alasan_diskon ?? undefined,
      status: s.status ?? 'aktif',
      tempatLahir: s.tempat_lahir ?? undefined,
      alamat: s.alamat ?? undefined,
      desa: s.desa ?? undefined,
      kecamatan: s.kecamatan ?? undefined,
      kabupaten: s.kabupaten ?? undefined,
      tahunMasuk: s.tahun_masuk != null ? Number(s.tahun_masuk) : undefined,
      namaBapak: s.nama_bapak ?? undefined,
      nikBapak: s.nik_bapak ?? undefined,
      pekerjaanAyah: s.pekerjaan_ayah ?? undefined,
      penghasilanAyah: s.penghasilan_ayah != null ? Number(s.penghasilan_ayah) : undefined,
      hpAyah: s.hp_ayah ?? undefined,
      nkkAyah: s.nkk_ayah ?? undefined,
      namaIbu: s.nama_ibu ?? undefined,
      nikIbu: s.nik_ibu ?? undefined,
      pekerjaanIbu: s.pekerjaan_ibu ?? undefined,
      penghasilanIbu: s.penghasilan_ibu != null ? Number(s.penghasilan_ibu) : undefined,
      hpIbu: s.hp_ibu ?? undefined,
      nkkIbu: s.nkk_ibu ?? undefined,
      listrikPerBulan: s.listrik_per_bulan != null ? Number(s.listrik_per_bulan) : undefined,
    };
  });

  const paymentChannels = ((channelsRes.data ?? []) as DbRow[]).map(mapPaymentChannelFromDb);
  const feeTierRows = (feeTiersRes.data ?? []) as DbRow[];
  const feeItems = ((feeItemsRes.data ?? []) as DbRow[]).map((f) =>
    mapFeeItemFromDb(f, feeTierRows),
  );

  const invoices: Invoice[] = ((invoicesRes.data ?? []) as DbRow[]).map((inv) => ({
    id: String(inv.id),
    kode: String(inv.kode ?? ''),
    studentId: String(inv.student_id ?? ''),
    tipe: inv.tipe,
    judul: String(inv.judul ?? ''),
    periode: String(inv.periode ?? ''),
    rincian: Array.isArray(inv.rincian)
      ? (inv.rincian as { label: string; nominal: number }[])
      : [],
    subtotal: Number(inv.subtotal ?? 0),
    diskon: Number(inv.diskon ?? 0),
    total: Number(inv.total ?? 0),
    jatuhTempo: String(inv.jatuh_tempo ?? ''),
    status: inv.status,
    targetMode: inv.target_mode ?? undefined,
    targetProgram: inv.target_program ?? undefined,
    createdAt: String(inv.created_at ?? ''),
    catatanVerifikasi: inv.catatan_verifikasi ?? undefined,
    diverifikasiOleh: resolveProfileDisplay(inv.diverifikasi_oleh, userMap),
    tanggalVerifikasi: inv.tanggal_verifikasi ?? undefined,
  }));

  const allocRows = (allocationsRes.data ?? []) as DbRow[];
  const proofRows = (proofsRes.data ?? []) as DbRow[];
  const payments: PaymentRecord[] = ((paymentsRes.data ?? []) as DbRow[]).map((p) => ({
    id: String(p.id),
    kode: String(p.kode ?? ''),
    waliId: p.wali_id ?? undefined,
    metode: p.metode,
    paymentChannelId: p.payment_channel_id ?? undefined,
    paymentChannelLabel: p.payment_channel_label ?? undefined,
    tanggalBayar: String(p.tanggal_bayar ?? ''),
    totalNominal: Number(p.total_nominal ?? 0),
    allocations: allocRows
      .filter((a) => String(a.payment_id) === String(p.id))
      .map((a) => ({
        invoiceId: String(a.invoice_id),
        nominal: Number(a.nominal ?? 0),
      })),
    depositAdded: Number(p.deposit_added ?? 0),
    studentIdForDeposit: p.student_id_for_deposit ?? undefined,
    proofs: proofRows
      .filter((pr) => String(pr.payment_id) === String(p.id))
      .map((pr) => ({
        id: String(pr.id),
        nama: String(pr.nama ?? ''),
        dataUrl: String(pr.file_url ?? ''),
        driveUrl: pr.drive_url ?? undefined,
        driveFileId: pr.drive_file_id ?? undefined,
        driveFolderPath: pr.drive_folder_path ?? undefined,
        storageMode: pr.storage_mode === 'apps_script' ? 'apps_script' : 'local',
      })),
    catatan: p.catatan ?? undefined,
    status: p.status,
    catatanVerifikasi: p.catatan_verifikasi ?? undefined,
    diverifikasiOleh: resolveProfileDisplay(p.diverifikasi_oleh, userMap),
    tanggalVerifikasi: p.tanggal_verifikasi ?? undefined,
    createdAt: String(p.created_at ?? ''),
  }));

  const subjects: Subject[] = ((subjectsRes.data ?? []) as DbRow[]).map((sb) => ({
    id: String(sb.id),
    kode: String(sb.kode ?? ''),
    nama: String(sb.nama ?? ''),
    targetJpMinggu: Number(sb.target_jp_minggu ?? 2),
    kkm: Number(sb.kkm ?? 75),
    kelompok: sb.kelompok ?? 'Wajib',
    kelas: Array.isArray(sb.kelas) ? (sb.kelas as string[]) : [],
    program: Array.isArray(sb.program) ? (sb.program as string[]) : [],
  }));

  const schedules: ScheduleItem[] = ((schedulesRes.data ?? []) as DbRow[]).map((sc) => ({
    id: String(sc.id),
    kelas: String(sc.kelas ?? ''),
    hari: sc.hari as HariSekolah,
    jamKe: Number(sc.jam_ke ?? 1),
    subjectId: String(sc.subject_id ?? ''),
    guruId: String(sc.guru_id ?? ''),
    ruang: sc.ruang ?? undefined,
  }));

  const substitutes: SubstituteRecord[] = ((substitutesRes.data ?? []) as DbRow[]).map((sb) => ({
    id: String(sb.id),
    tanggal: String(sb.tanggal ?? ''),
    scheduleId: String(sb.schedule_id ?? ''),
    guruAsliId: String(sb.guru_asli_id ?? ''),
    guruPenggantiId: String(sb.guru_pengganti_id ?? ''),
    alasan: sb.alasan,
    materiTitipan: sb.materi_titipan ?? undefined,
    status: sb.status,
    dibuatOleh: resolveProfileDisplay(sb.dibuat_oleh, userMap) ?? 'Admin',
    disetujuiOleh: resolveProfileDisplay(sb.disetujui_oleh, userMap),
    tanggalPersetujuan: sb.tanggal_persetujuan ?? undefined,
    catatanAdmin: sb.catatan_admin ?? undefined,
  }));

  const syllabus: SyllabusItem[] = ((syllabusRes.data ?? []) as DbRow[]).map((sy) => ({
    id: String(sy.id),
    subjectId: String(sy.subject_id ?? ''),
    kelas: String(sy.kelas ?? ''),
    semester: String(sy.semester ?? ''),
    pertemuanKe: Number(sy.pertemuan_ke ?? 1),
    judulTopik: String(sy.judul_topik ?? ''),
    indikator: String(sy.indikator ?? ''),
    estimasiJp: Number(sy.estimasi_jp ?? 2),
    status: sy.status ?? 'belum',
    tanggalSelesai: sy.tanggal_selesai ?? undefined,
  }));

  const teachingLogs: TeachingLog[] = ((teachingLogsRes.data ?? []) as DbRow[]).map((tl) => ({
    id: String(tl.id),
    tanggal: String(tl.tanggal ?? ''),
    scheduleId: tl.schedule_id ?? undefined,
    kelas: String(tl.kelas ?? ''),
    subjectId: String(tl.subject_id ?? ''),
    guruId: String(tl.guru_id ?? ''),
    isPengganti: Boolean(tl.is_pengganti),
    substituteId: tl.substitute_id ?? undefined,
    jumlahJp: Number(tl.jumlah_jp ?? 2),
    jamKeLabel: String(tl.jam_ke_label ?? ''),
    materiDiajarkan: String(tl.materi_diajarkan ?? ''),
    topikSilabusId: tl.topik_silabus_id ?? undefined,
    tandaiSilabusSelesai: Boolean(tl.tandai_silabus_selesai),
    jumlahHadir: tl.jumlah_hadir !== null ? Number(tl.jumlah_hadir) : undefined,
    jumlahTidakHadir: tl.jumlah_tidak_hadir !== null ? Number(tl.jumlah_tidak_hadir) : undefined,
    catatanKelas: tl.catatan_kelas ?? undefined,
    createdAt: String(tl.created_at ?? ''),
  }));

  const hwSubRows = (hwSubsRes.data ?? []) as DbRow[];
  const homeworks: Homework[] = ((homeworksRes.data ?? []) as DbRow[]).map((hw) => ({
    id: String(hw.id),
    subjectId: String(hw.subject_id ?? ''),
    kelas: String(hw.kelas ?? ''),
    judul: String(hw.judul ?? ''),
    instruksi: String(hw.instruksi ?? ''),
    tanggalDiberikan: String(hw.tanggal_diberikan ?? ''),
    tenggat: String(hw.tenggat ?? ''),
    dibuatOleh: resolveProfileDisplay(hw.dibuat_oleh, userMap) ?? 'Guru Formal',
    published: Boolean(hw.published),
    submissions: hwSubRows
      .filter((sub) => String(sub.homework_id) === String(hw.id))
      .map(
        (sub): HomeworkSubmission => ({
          studentId: String(sub.student_id),
          status: sub.status,
          nilai: sub.nilai !== null && sub.nilai !== undefined ? Number(sub.nilai) : undefined,
          catatan: sub.catatan ?? undefined,
          tanggalKumpul: sub.tanggal_kumpul ?? undefined,
        }),
      ),
  }));

  const scoreRows = (assessmentScoresRes.data ?? []) as DbRow[];
  const assessments: Assessment[] = ((assessmentsRes.data ?? []) as DbRow[]).map((a) => {
    const scores: Record<string, number> = {};
    for (const sc of scoreRows) {
      if (String(sc.assessment_id) === String(a.id)) {
        scores[String(sc.student_id)] = Number(sc.nilai ?? 0);
      }
    }
    return {
      id: String(a.id),
      subjectId: String(a.subject_id ?? ''),
      kelas: String(a.kelas ?? ''),
      semester: String(a.semester ?? ''),
      tipe: a.tipe as AssessmentType,
      judul: String(a.judul ?? ''),
      tanggal: String(a.tanggal ?? ''),
      published: Boolean(a.published),
      dibuatOleh: resolveProfileDisplay(a.dibuat_oleh, userMap) ?? 'Guru Formal',
      scores,
    };
  });

  const rsRow = (reportSettingsRes.data ?? [])[0] as DbRow | undefined;
  const reportSettings: ReportSettings = rsRow
    ? {
        namaSekolah: String(rsRow.nama_sekolah ?? EMPTY_APP_DATA.reportSettings.namaSekolah),
        tahunAjaran: String(rsRow.tahun_ajaran ?? EMPTY_APP_DATA.reportSettings.tahunAjaran),
        semesterAktif: String(rsRow.semester_aktif ?? EMPTY_APP_DATA.reportSettings.semesterAktif),
        kotaRapor: String(rsRow.kota_rapor ?? EMPTY_APP_DATA.reportSettings.kotaRapor),
        kepalaSekolah: String(rsRow.kepala_sekolah ?? ''),
        nipKepalaSekolah: String(rsRow.nip_kepala_sekolah ?? ''),
        durasiJpMenit: Number(rsRow.durasi_jp_menit ?? 40),
        kkmDefault: Number(rsRow.kkm_default ?? 75),
        normalisasiBobotKosong: Boolean(rsRow.normalisasi_bobot_kosong),
        gabungNilaiPrOtomatis: Boolean(rsRow.gabung_nilai_pr_otomatis),
        weights: (rsRow.weights as ReportSettings['weights']) ?? EMPTY_APP_DATA.reportSettings.weights,
        predicates: Array.isArray(rsRow.predicates) && rsRow.predicates.length > 0
          ? (rsRow.predicates as ReportSettings['predicates'])
          : EMPTY_APP_DATA.reportSettings.predicates,
      }
    : EMPTY_APP_DATA.reportSettings;

  const academicProgress: AcademicProgress[] = ((academicProgRes.data ?? []) as DbRow[]).map((a) => ({
    id: String(a.id),
    studentId: String(a.student_id ?? ''),
    mapel: String(a.mapel ?? ''),
    nilai: Number(a.nilai ?? 0),
    semester: String(a.semester ?? ''),
    tanggal: String(a.tanggal ?? ''),
    catatan: String(a.catatan ?? ''),
    dicatatOleh: String(a.dicatat_oleh ?? ''),
  }));

  const tahfidzConfigs: TahfidzStudentConfig[] = ((tahfidzCfgRes.data ?? []) as DbRow[]).map((c) => ({
    studentId: String(c.student_id ?? ''),
    urutan: c.urutan === 'mushaf' ? 'mushaf' : 'pesantren',
    juzAwal: Number(c.juz_awal ?? 30),
    catatan: c.catatan ?? undefined,
  }));

  const hafalanProgress: HafalanProgress[] = ((hafalanRes.data ?? []) as DbRow[]).map((h) => ({
    id: String(h.id),
    studentId: String(h.student_id ?? ''),
    juz: Number(h.juz ?? 30),
    surah: String(h.surah ?? ''),
    ayat: String(h.ayat ?? ''),
    kategori: h.kategori,
    predikat: h.predikat,
    tanggal: String(h.tanggal ?? ''),
    catatan: String(h.catatan ?? ''),
    dicatatOleh: String(h.dicatat_oleh ?? ''),
    surahNomor: h.surah_nomor !== null ? Number(h.surah_nomor) : undefined,
    ayatMulai: h.ayat_mulai !== null ? Number(h.ayat_mulai) : undefined,
    ayatSelesai: h.ayat_selesai !== null ? Number(h.ayat_selesai) : undefined,
    segmentKey: h.segment_key ?? undefined,
    accStatus: h.acc_status ?? 'menunggu',
    accOleh: h.acc_oleh ?? undefined,
    accTanggal: h.acc_tanggal ?? undefined,
    isTasmiJuz: Boolean(h.is_tasmi_juz),
  }));

  const bacaProgress: BacaProgress[] = ((bacaRes.data ?? []) as DbRow[]).map((b) => ({
    id: String(b.id),
    studentId: String(b.student_id ?? ''),
    level: String(b.level ?? ''),
    halaman: String(b.halaman ?? ''),
    predikat: b.predikat,
    tanggal: String(b.tanggal ?? ''),
    catatan: String(b.catatan ?? ''),
    dicatatOleh: String(b.dicatat_oleh ?? ''),
  }));

  const attendance: AttendanceRecord[] = ((attendanceRes.data ?? []) as DbRow[]).map((at) => ({
    id: String(at.id),
    tanggal: String(at.tanggal ?? ''),
    sesi: at.sesi as ProgramId,
    studentId: String(at.student_id ?? ''),
    status: at.status,
    catatan: at.catatan ?? undefined,
    dicatatOleh: String(at.dicatat_oleh ?? ''),
  }));

  const asRow = (appsScriptRes.data ?? [])[0] as DbRow | undefined;
  const appsScriptSettings: AppsScriptSettings = asRow
    ? {
        enabled: Boolean(asRow.enabled),
        webAppUrl: String(asRow.web_app_url ?? ''),
        rootFolderId: String(asRow.root_folder_id ?? ''),
        rootFolderName: String(asRow.root_folder_name ?? 'Arsip_AlMizan_EduSuite'),
        secretToken: asRow.secret_token ?? '',
        ppdbFolderPattern: asRow.ppdb_folder_pattern ?? 'tahun_gelombang_pendaftar',
        financeFolderPattern: asRow.finance_folder_pattern ?? 'periode_kode_siswa',
        autoArchiveTransferProofs: Boolean(asRow.auto_archive_transfer_proofs),
        lastTestedAt: asRow.last_tested_at ?? undefined,
        lastTestOk: asRow.last_test_ok ?? undefined,
        lastTestMessage: asRow.last_test_message ?? undefined,
      }
    : EMPTY_APP_DATA.appsScriptSettings;

  const ppdbWaves = ((ppdbWavesRes.data ?? []) as DbRow[]).map(mapPpdbWaveFromDb);
  const ppdbReqRows = (ppdbDocReqsRes.data ?? []) as DbRow[];
  const ppdbPages = ((ppdbPagesRes.data ?? []) as DbRow[]).map((p) =>
    mapPpdbPageFromDb(p, ppdbReqRows),
  );
  const ppdbAppDocRows = (ppdbAppDocsRes.data ?? []) as DbRow[];
  const ppdbApplicants = ((ppdbApplicantsRes.data ?? []) as DbRow[]).map((a) =>
    mapPpdbApplicantFromDb(a, ppdbAppDocRows),
  );

  const subjectTeachers = ((subjectsTeachersRes.data ?? []) as DbRow[]).map((st) => ({
    subjectId: String(st.subject_id ?? ''),
    teacherId: String(st.teacher_id ?? ''),
  }));

  return {
    users,
    students,
    invoices,
    payments,
    paymentChannels,
    studentDeposits,
    academicProgress,
    hafalanProgress,
    bacaProgress,
    attendance,
    tahfidzConfigs,
    teachers,
    homerooms,
    classrooms,
    feeItems,
    subjects,
    schedules,
    substitutes,
    syllabus,
    homeworks,
    assessments,
    teachingLogs,
    subjectTeachers,
    reportSettings,
    roleMenus,
    appsScriptSettings,
    ppdbWaves,
    ppdbPages,
    ppdbApplicants,
  };
}

// ============================================================================
// MUTATION HELPERS (Write-through persistence to Supabase)
// ============================================================================

export type SyncErrorHandler = (contextLabel: string, message: string) => void;

async function execMutation(
  promise: PromiseLike<{ error: { message: string } | null }>,
  label: string,
  onError?: SyncErrorHandler,
): Promise<boolean> {
  try {
    const { error } = await promise;
    if (error) {
      console.error(`[Supabase:${label}]`, error.message);
      onError?.(label, error.message);
      return false;
    }
    return true;
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Gagal terhubung ke Supabase';
    console.error(`[Supabase:${label}]`, msg);
    onError?.(label, msg);
    return false;
  }
}

export async function dbUpsertStudent(
  student: Student,
  depositBalance: number,
  onError?: SyncErrorHandler,
) {
  if (!supabase) return;
  await execMutation(
    supabase.from('students').upsert({
      id: student.id,
      nis: student.nis,
      nik: student.nik ?? null,
      nkk: student.nkk ?? null,
      is_cross_nkk_wali: Boolean(student.isCrossNkkWali),
      nama: student.nama,
      jenis_kelamin: student.jenisKelamin,
      kelas: student.kelas,
      asrama: student.asrama ?? null,
      tanggal_lahir: toDbDateOrNull(student.tanggalLahir) ?? '2012-01-01',
      wali_id: asUuidOrNull(student.waliId),
      programs: student.programs,
      diskon_spp: student.diskonSpp,
      alasan_diskon: student.alasanDiskon ?? null,
      deposit_balance: Math.max(0, depositBalance),
      status: student.status,
      tempat_lahir: student.tempatLahir ?? null,
      alamat: student.alamat ?? null,
      desa: student.desa ?? null,
      kecamatan: student.kecamatan ?? null,
      kabupaten: student.kabupaten ?? null,
      tahun_masuk: student.tahunMasuk ?? null,
      nama_bapak: student.namaBapak ?? null,
      nik_bapak: student.nikBapak ?? null,
      pekerjaan_ayah: student.pekerjaanAyah ?? null,
      penghasilan_ayah: student.penghasilanAyah ?? null,
      hp_ayah: student.hpAyah ?? null,
      nkk_ayah: student.nkkAyah ?? null,
      nama_ibu: student.namaIbu ?? null,
      nik_ibu: student.nikIbu ?? null,
      pekerjaan_ibu: student.pekerjaanIbu ?? null,
      penghasilan_ibu: student.penghasilanIbu ?? null,
      hp_ibu: student.hpIbu ?? null,
      nkk_ibu: student.nkkIbu ?? null,
      listrik_per_bulan: student.listrikPerBulan ?? null,
    }),
    'students.upsert',
    onError,
  );
}

export async function dbUpdateStudentDeposit(
  studentId: string,
  depositBalance: number,
  onError?: SyncErrorHandler,
) {
  if (!supabase) return;
  await execMutation(
    supabase
      .from('students')
      .update({ deposit_balance: Math.max(0, depositBalance) })
      .eq('id', studentId),
    'students.updateDeposit',
    onError,
  );
}

export async function dbDeleteById(
  table: string,
  id: string,
  onError?: SyncErrorHandler,
) {
  if (!supabase) return;
  await execMutation(supabase.from(table).delete().eq('id', id), `${table}.delete`, onError);
}

export async function dbImportUsers(
  users: {
    nama: string;
    email: string;
    password: string;
    role: Role;
    jabatan: string;
    telepon: string;
  }[],
  onError?: SyncErrorHandler,
) {
  if (!supabase) return;

  for (const u of users) {
    try {
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: u.email,
        password: u.password,
      });

      if (authError || !authData.user) {
        console.error(`[Supabase:ImportUser] Gagal daftar auth ${u.email}:`, authError?.message);
        onError?.('importUsers.auth', `Gagal daftar ${u.email}: ${authError?.message}`);
        continue;
      }

      await execMutation(
        supabase.from('profiles').insert({
          id: authData.user.id,
          nama: u.nama,
          email: u.email,
          role: u.role,
          telepon: u.telepon,
          aktif: true,
        }),
        'profiles.insert',
        onError,
      );

      if (u.role === 'guru') {
        await execMutation(
          supabase.from('teachers').insert({
            user_id: authData.user.id,
            nama: u.nama,
            telepon: u.telepon,
            jabatan: [u.jabatan],
            aktif: true,
          }),
          'teachers.insert',
          onError,
        );
      }
    } catch (err) {
      console.error(`[Supabase:ImportUser] Error sistem ${u.email}:`, err);
      onError?.('importUsers.system', String(err));
    }
  }
}

export async function dbSyncGuardianLinks(
  waliId: string,
  anakIds: string[],
  students: Student[],
  waliNkk?: string,
  onError?: SyncErrorHandler,
) {
  if (!supabase) return;
  await execMutation(
    supabase.from('guardian_student_links').delete().eq('wali_id', waliId),
    'guardian_student_links.clear',
    onError,
  );
  if (anakIds.length > 0) {
    const cleanWaliNkk = (waliNkk ?? '').replace(/\D/g, '');
    const rows = anakIds.map((studentId) => {
      const st = students.find((s) => s.id === studentId);
      const stNkk = (st?.nkk ?? '').replace(/\D/g, '');
      const isCross = Boolean(cleanWaliNkk && stNkk && cleanWaliNkk !== stNkk);
      return { wali_id: waliId, student_id: studentId, is_cross_nkk: isCross };
    });
    await execMutation(
      supabase.from('guardian_student_links').upsert(rows),
      'guardian_student_links.upsert',
      onError,
    );
  }
}

export async function dbSaveRoleMenu(
  role: Role,
  menus: MenuId[],
  onError?: SyncErrorHandler,
) {
  if (!supabase) return;
  await execMutation(
    supabase.from('role_menu_permissions').upsert({ role, menus }),
    'role_menu_permissions.upsert',
    onError,
  );
}

export async function dbUpsertClassroom(
  cls: Classroom,
  onError?: SyncErrorHandler,
) {
  if (!supabase) return;
  await execMutation(
    supabase.from('classrooms').upsert({
      id: cls.id,
      jenjang: cls.jenjang,
      tingkat: cls.tingkat,
      paralel: cls.paralel,
      nama: cls.nama,
      kapasitas: cls.kapasitas,
      ruang: cls.ruang ?? null,
      aktif: cls.aktif,
    }),
    'classrooms.upsert',
    onError,
  );
}

export async function dbUpsertTeacher(
  teacher: TeacherProfile,
  onError?: SyncErrorHandler,
) {
  if (!supabase) return;
  const ok = await execMutation(
    supabase.from('teachers').upsert({
      id: teacher.id,
      user_id: asUuidOrNull(teacher.userId),
      nip: teacher.nip ?? null,
      nama: teacher.nama,
      jenis_kelamin: teacher.jenisKelamin,
      telepon: teacher.telepon,
      status_kepegawaian: teacher.statusKepegawaian,
      pendidikan: teacher.pendidikan ?? null,
      tanggal_bergabung: toDbDateOrNull(teacher.tanggalBergabung),
      jabatan: teacher.jabatan,
      aktif: teacher.aktif,
      catatan: teacher.catatan ?? null,
    }),
    'teachers.upsert',
    onError,
  );
  if (!ok) return;

  await execMutation(
    supabase.from('teacher_subjects').delete().eq('teacher_id', teacher.id),
    'teacher_subjects.clear',
    onError,
  );
  const validSubIds = teacher.subjectIds.filter((sid) => UUID_RE.test(sid));
  if (validSubIds.length > 0) {
    await execMutation(
      supabase.from('teacher_subjects').insert(
        validSubIds.map((subject_id) => ({ teacher_id: teacher.id, subject_id })),
      ),
      'teacher_subjects.insert',
      onError,
    );
  }
}

export async function dbUpsertHomeroom(
  hr: HomeroomAssignment,
  onError?: SyncErrorHandler,
) {
  if (!supabase) return;
  await execMutation(
    supabase.from('homeroom_assignments').upsert({
      id: hr.id,
      tahun_ajaran: hr.tahunAjaran,
      kelas: hr.kelas,
      teacher_id: hr.teacherId,
      catatan: hr.catatan ?? null,
    }),
    'homeroom_assignments.upsert',
    onError,
  );
}

export async function dbUpsertFeeItem(
  fee: FeeItem,
  onError?: SyncErrorHandler,
) {
  if (!supabase) return;
  const ok = await execMutation(
    supabase.from('fee_items').upsert({
      id: fee.id,
      nama: fee.nama,
      kategori: fee.kategori,
      nominal_default: fee.nominalDefault,
      target_mode: fee.targetMode,
      target_program: fee.targetProgram ?? null,
      tahun_ajaran: fee.tahunAjaran ?? null,
      aktif: fee.aktif,
      deskripsi: fee.deskripsi ?? null,
    }),
    'fee_items.upsert',
    onError,
  );
  if (!ok) return;
  await execMutation(
    supabase.from('fee_tier_overrides').delete().eq('fee_item_id', fee.id),
    'fee_tier_overrides.clear',
    onError,
  );
  if (fee.tierOverrides.length > 0) {
    await execMutation(
      supabase.from('fee_tier_overrides').insert(
        fee.tierOverrides.map((t) => ({
          fee_item_id: fee.id,
          jenjang: t.jenjang,
          tingkat: t.tingkat,
          nominal: t.nominal,
        })),
      ),
      'fee_tier_overrides.insert',
      onError,
    );
  }
}

export async function dbUpsertPaymentChannel(
  ch: PaymentChannel,
  onError?: SyncErrorHandler,
) {
  if (!supabase) return;
  await execMutation(
    supabase.from('payment_channels').upsert({
      id: ch.id,
      tipe: ch.tipe,
      provider: ch.provider,
      nomor: ch.nomor ?? null,
      atas_nama: ch.atasNama,
      peruntukan: ch.peruntukan ?? null,
      instruksi: ch.instruksi ?? null,
      qris_url: ch.qrisDataUrl ?? null,
      qris_file_name: ch.qrisFileName ?? null,
      is_default: ch.isDefault,
      aktif: ch.aktif,
    }),
    'payment_channels.upsert',
    onError,
  );
}

export async function dbUpsertInvoices(
  invoices: Invoice[],
  users: UserAccount[],
  onError?: SyncErrorHandler,
) {
  if (!supabase || invoices.length === 0) return;
  await execMutation(
    supabase.from('invoices').upsert(
      invoices.map((inv) => ({
        id: inv.id,
        kode: inv.kode,
        student_id: inv.studentId,
        tipe: inv.tipe,
        judul: inv.judul,
        periode: inv.periode,
        rincian: inv.rincian,
        subtotal: inv.subtotal,
        diskon: inv.diskon,
        total: inv.total,
        jatuh_tempo: toDbDateOrNull(inv.jatuhTempo) ?? '2026-12-31',
        status: inv.status,
        target_mode: inv.targetMode ?? null,
        target_program: inv.targetProgram ?? null,
        catatan_verifikasi: inv.catatanVerifikasi ?? null,
        diverifikasi_oleh: resolveProfileUuid(inv.diverifikasiOleh, users),
        tanggal_verifikasi: inv.tanggalVerifikasi ?? null,
        created_at: inv.createdAt,
      })),
    ),
    'invoices.upsert',
    onError,
  );
}

export async function dbInsertPaymentRecord(
  payment: PaymentRecord,
  users: UserAccount[],
  onError?: SyncErrorHandler,
) {
  if (!supabase) return;
  const ok = await execMutation(
    supabase.from('payments').upsert({
      id: payment.id,
      kode: payment.kode,
      wali_id: asUuidOrNull(payment.waliId),
      metode: payment.metode,
      payment_channel_id: asUuidOrNull(payment.paymentChannelId),
      payment_channel_label: payment.paymentChannelLabel ?? null,
      tanggal_bayar: toDbDateOrNull(payment.tanggalBayar) ?? '2026-01-01',
      total_nominal: payment.totalNominal,
      deposit_added: payment.depositAdded,
      student_id_for_deposit: asUuidOrNull(payment.studentIdForDeposit),
      catatan: payment.catatan ?? null,
      status: payment.status,
      catatan_verifikasi: payment.catatanVerifikasi ?? null,
      diverifikasi_oleh: resolveProfileUuid(payment.diverifikasiOleh, users),
      tanggal_verifikasi: payment.tanggalVerifikasi ?? null,
      created_at: payment.createdAt,
    }),
    'payments.upsert',
    onError,
  );
  if (!ok) return;

  if (payment.allocations.length > 0) {
    await execMutation(
      supabase.from('payment_allocations').upsert(
        payment.allocations.map((a) => ({
          payment_id: payment.id,
          invoice_id: a.invoiceId,
          nominal: a.nominal,
        })),
        { onConflict: 'payment_id,invoice_id' },
      ),
      'payment_allocations.upsert',
      onError,
    );
  }
  if (payment.proofs.length > 0) {
    await execMutation(
      supabase.from('payment_proofs').upsert(
        payment.proofs.map((pr) => ({
          id: pr.id,
          payment_id: payment.id,
          nama: pr.nama,
          file_url: pr.dataUrl,
          drive_url: pr.driveUrl ?? null,
          drive_file_id: pr.driveFileId ?? null,
          drive_folder_path: pr.driveFolderPath ?? null,
          storage_mode: pr.storageMode === 'apps_script' ? 'apps_script' : 'local',
        })),
      ),
      'payment_proofs.upsert',
      onError,
    );
  }
}

export async function dbUpsertAcademicProgress(
  item: AcademicProgress,
  onError?: SyncErrorHandler,
) {
  if (!supabase) return;
  await execMutation(
    supabase.from('academic_progress').upsert({
      id: item.id,
      student_id: item.studentId,
      mapel: item.mapel,
      nilai: item.nilai,
      semester: item.semester,
      tanggal: toDbDateOrNull(item.tanggal) ?? '2026-01-01',
      catatan: item.catatan,
      dicatat_oleh: item.dicatatOleh,
    }),
    'academic_progress.upsert',
    onError,
  );
}

export async function dbUpsertHafalanProgress(
  item: HafalanProgress,
  onError?: SyncErrorHandler,
) {
  if (!supabase) return;
  await execMutation(
    supabase.from('hafalan_progress').upsert({
      id: item.id,
      student_id: item.studentId,
      juz: item.juz,
      surah: item.surah,
      ayat: item.ayat,
      kategori: item.kategori,
      predikat: item.predikat,
      tanggal: toDbDateOrNull(item.tanggal) ?? '2026-01-01',
      catatan: item.catatan,
      dicatat_oleh: item.dicatatOleh,
      surah_nomor: item.surahNomor ?? null,
      ayat_mulai: item.ayatMulai ?? null,
      ayat_selesai: item.ayatSelesai ?? null,
      segment_key: item.segmentKey ?? null,
      acc_status: item.accStatus ?? 'menunggu',
      acc_oleh: item.accOleh ?? null,
      acc_tanggal: toDbDateOrNull(item.accTanggal),
      is_tasmi_juz: Boolean(item.isTasmiJuz),
    }),
    'hafalan_progress.upsert',
    onError,
  );
}

export async function dbUpsertTahfidzConfig(
  cfg: TahfidzStudentConfig,
  onError?: SyncErrorHandler,
) {
  if (!supabase) return;
  await execMutation(
    supabase.from('tahfidz_student_configs').upsert({
      student_id: cfg.studentId,
      urutan: cfg.urutan,
      juz_awal: cfg.juzAwal,
      catatan: cfg.catatan ?? null,
    }),
    'tahfidz_student_configs.upsert',
    onError,
  );
}

export async function dbUpsertBacaProgress(
  item: BacaProgress,
  onError?: SyncErrorHandler,
) {
  if (!supabase) return;
  await execMutation(
    supabase.from('baca_progress').upsert({
      id: item.id,
      student_id: item.studentId,
      level: item.level,
      halaman: item.halaman,
      predikat: item.predikat,
      tanggal: toDbDateOrNull(item.tanggal) ?? '2026-01-01',
      catatan: item.catatan,
      dicatat_oleh: item.dicatatOleh,
    }),
    'baca_progress.upsert',
    onError,
  );
}

export async function dbSaveAttendanceBatch(
  tanggal: string,
  sesi: ProgramId,
  records: AttendanceRecord[],
  onError?: SyncErrorHandler,
) {
  if (!supabase) return;
  await execMutation(
    supabase
      .from('attendance_records')
      .delete()
      .eq('tanggal', tanggal)
      .eq('sesi', sesi),
    'attendance_records.clear',
    onError,
  );
  if (records.length > 0) {
    await execMutation(
      supabase.from('attendance_records').upsert(
        records.map((r) => ({
          id: r.id,
          tanggal: r.tanggal,
          sesi: r.sesi,
          student_id: r.studentId,
          status: r.status,
          catatan: r.catatan ?? null,
          dicatat_oleh: r.dicatatOleh,
        })),
      ),
      'attendance_records.upsert',
      onError,
    );
  }
}

export async function dbUpsertSubject(sb: Subject, onError?: SyncErrorHandler) {
  if (!supabase) return;
  await execMutation(
    supabase.from('subjects').upsert({
      id: sb.id,
      kode: sb.kode,
      nama: sb.nama,
      target_jp_minggu: sb.targetJpMinggu,
      kkm: sb.kkm,
      kelompok: sb.kelompok,
      kelas: sb.kelas,
      program: sb.program,
    }),
    'subjects.upsert',
    onError,
  );
}

export async function dbSyncSubjectTeachers(
  subjectId: string,
  teacherIds: string[],
  onError?: SyncErrorHandler
) {
  if (!supabase) return;
  // Hapus semua relasi lama
  await supabase.from('subjects_teachers').delete().eq('subject_id', subjectId);
  // Tambahkan relasi baru
  if (teacherIds.length > 0) {
    const data = teacherIds.map(id => ({ subject_id: subjectId, teacher_id: id }));
    await execMutation(supabase.from('subjects_teachers').upsert(data), 'subjects_teachers.upsert', onError);
  }
}

export async function dbUpsertSchedules(
  items: ScheduleItem[],
  onError?: SyncErrorHandler,
) {
  if (!supabase || items.length === 0) return;
  await execMutation(
    supabase.from('schedules').upsert(
      items.map((sc) => ({
        id: sc.id,
        kelas: sc.kelas,
        hari: sc.hari,
        jam_ke: sc.jamKe,
        subject_id: sc.subjectId,
        guru_id: sc.guruId,
        ruang: sc.ruang ?? null,
      })),
    ),
    'schedules.upsert',
    onError,
  );
}

export async function dbUpsertSubstitute(
  sub: SubstituteRecord,
  users: UserAccount[],
  onError?: SyncErrorHandler,
) {
  if (!supabase) return;
  await execMutation(
    supabase.from('substitutes').upsert({
      id: sub.id,
      tanggal: toDbDateOrNull(sub.tanggal) ?? '2026-01-01',
      schedule_id: sub.scheduleId,
      guru_asli_id: sub.guruAsliId,
      guru_pengganti_id: sub.guruPenggantiId,
      alasan: sub.alasan,
      materi_titipan: sub.materiTitipan ?? null,
      status: sub.status,
      dibuat_oleh: resolveProfileUuid(sub.dibuatOleh, users),
      disetujui_oleh: resolveProfileUuid(sub.disetujuiOleh, users),
      tanggal_persetujuan: sub.tanggalPersetujuan ?? null,
      catatan_admin: sub.catatanAdmin ?? null,
    }),
    'substitutes.upsert',
    onError,
  );
}

export async function dbUpsertSyllabusItems(
  items: SyllabusItem[],
  onError?: SyncErrorHandler,
) {
  if (!supabase || items.length === 0) return;
  await execMutation(
    supabase.from('syllabus_items').upsert(
      items.map((sy) => ({
        id: sy.id,
        subject_id: sy.subjectId,
        kelas: sy.kelas,
        semester: sy.semester,
        pertemuan_ke: sy.pertemuanKe,
        judul_topik: sy.judulTopik,
        indikator: sy.indikator,
        estimasi_jp: sy.estimasiJp,
        status: sy.status,
        tanggal_selesai: toDbDateOrNull(sy.tanggalSelesai),
      })),
    ),
    'syllabus_items.upsert',
    onError,
  );
}

export async function dbInsertTeachingLog(
  log: TeachingLog,
  onError?: SyncErrorHandler,
) {
  if (!supabase) return;
  await execMutation(
    supabase.from('teaching_logs').insert({
      id: log.id,
      tanggal: toDbDateOrNull(log.tanggal) ?? '2026-01-01',
      schedule_id: asUuidOrNull(log.scheduleId),
      kelas: log.kelas,
      subject_id: log.subjectId,
      guru_id: log.guruId,
      is_pengganti: log.isPengganti,
      substitute_id: asUuidOrNull(log.substituteId),
      jumlah_jp: log.jumlahJp,
      jam_ke_label: log.jamKeLabel,
      materi_diajarkan: log.materiDiajarkan,
      topik_silabus_id: asUuidOrNull(log.topikSilabusId),
      tandai_silabus_selesai: Boolean(log.tandaiSilabusSelesai),
      jumlah_hadir: log.jumlahHadir ?? null,
      jumlah_tidak_hadir: log.jumlahTidakHadir ?? null,
      catatan_kelas: log.catatanKelas ?? null,
      created_at: log.createdAt,
    }),
    'teaching_logs.insert',
    onError,
  );
}

export async function dbUpsertHomework(
  hw: Homework,
  users: UserAccount[],
  onError?: SyncErrorHandler,
) {
  if (!supabase) return;
  await execMutation(
    supabase.from('homeworks').upsert({
      id: hw.id,
      subject_id: hw.subjectId,
      kelas: hw.kelas,
      judul: hw.judul,
      instruksi: hw.instruksi,
      tanggal_diberikan: toDbDateOrNull(hw.tanggalDiberikan) ?? '2026-01-01',
      tenggat: toDbDateOrNull(hw.tenggat) ?? '2026-01-01',
      dibuat_oleh: resolveProfileUuid(hw.dibuatOleh, users),
      published: hw.published,
    }),
    'homeworks.upsert',
    onError,
  );
}

export async function dbSaveHomeworkSubmissions(
  homeworkId: string,
  submissions: HomeworkSubmission[],
  onError?: SyncErrorHandler,
) {
  if (!supabase) return;
  await execMutation(
    supabase.from('homework_submissions').delete().eq('homework_id', homeworkId),
    'homework_submissions.clear',
    onError,
  );
  if (submissions.length > 0) {
    await execMutation(
      supabase.from('homework_submissions').upsert(
        submissions.map((sub) => ({
          homework_id: homeworkId,
          student_id: sub.studentId,
          status: sub.status,
          nilai: sub.nilai ?? null,
          catatan: sub.catatan ?? null,
          tanggal_kumpul: sub.tanggalKumpul ?? null,
        })),
        { onConflict: 'homework_id,student_id' },
      ),
      'homework_submissions.upsert',
      onError,
    );
  }
}

export async function dbUpsertAssessment(
  asm: Assessment,
  users: UserAccount[],
  onError?: SyncErrorHandler,
) {
  if (!supabase) return;
  await execMutation(
    supabase.from('assessments').upsert({
      id: asm.id,
      subject_id: asm.subjectId,
      kelas: asm.kelas,
      semester: asm.semester,
      tipe: asm.tipe,
      judul: asm.judul,
      tanggal: toDbDateOrNull(asm.tanggal) ?? '2026-01-01',
      published: asm.published,
      dibuat_oleh: resolveProfileUuid(asm.dibuatOleh, users),
    }),
    'assessments.upsert',
    onError,
  );
}

export async function dbSaveAssessmentScores(
  assessmentId: string,
  scores: Record<string, number>,
  onError?: SyncErrorHandler,
) {
  if (!supabase) return;
  await execMutation(
    supabase.from('assessment_scores').delete().eq('assessment_id', assessmentId),
    'assessment_scores.clear',
    onError,
  );
  const rows = Object.entries(scores).map(([student_id, nilai]) => ({
    assessment_id: assessmentId,
    student_id,
    nilai,
  }));
  if (rows.length > 0) {
    await execMutation(
      supabase.from('assessment_scores').upsert(rows),
      'assessment_scores.upsert',
      onError,
    );
  }
}

export async function dbSaveReportSettings(
  rs: ReportSettings,
  onError?: SyncErrorHandler,
) {
  if (!supabase) return;
  await execMutation(
    supabase.from('report_settings').upsert({
      id: 1,
      nama_sekolah: rs.namaSekolah,
      tahun_ajaran: rs.tahunAjaran,
      semester_aktif: rs.semesterAktif,
      kota_rapor: rs.kotaRapor,
      kepala_sekolah: rs.kepalaSekolah,
      nip_kepala_sekolah: rs.nipKepalaSekolah,
      durasi_jp_menit: rs.durasiJpMenit,
      kkm_default: rs.kkmDefault,
      normalisasi_bobot_kosong: rs.normalisasiBobotKosong,
      gabung_nilai_pr_otomatis: rs.gabungNilaiPrOtomatis,
      weights: rs.weights,
      predicates: rs.predicates,
    }),
    'report_settings.upsert',
    onError,
  );
}

export async function dbSaveAppsScriptSettings(
  as: AppsScriptSettings,
  onError?: SyncErrorHandler,
) {
  if (!supabase) return;
  await execMutation(
    supabase.from('apps_script_settings').upsert({
      id: 1,
      enabled: as.enabled,
      web_app_url: as.webAppUrl,
      root_folder_id: as.rootFolderId,
      root_folder_name: as.rootFolderName,
      secret_token: as.secretToken ?? null,
      ppdb_folder_pattern: as.ppdbFolderPattern,
      finance_folder_pattern: as.financeFolderPattern,
      auto_archive_transfer_proofs: as.autoArchiveTransferProofs,
      last_tested_at: as.lastTestedAt ?? null,
      last_test_ok: as.lastTestOk ?? null,
      last_test_message: as.lastTestMessage ?? null,
    }),
    'apps_script_settings.upsert',
    onError,
  );
}

export async function dbUpsertPpdbWave(
  wave: PpdbWave,
  onError?: SyncErrorHandler,
) {
  if (!supabase) return;
  await execMutation(
    supabase.from('ppdb_waves').upsert({
      id: wave.id,
      nama: wave.nama,
      kode: wave.kode,
      tahun_ajaran: wave.tahunAjaran,
      tanggal_mulai: toDbDateOrNull(wave.tanggalMulai) ?? '2026-01-01',
      tanggal_selesai: toDbDateOrNull(wave.tanggalSelesai) ?? '2026-12-31',
      kuota: wave.kuota,
      biaya_pendaftaran: wave.biayaPendaftaran,
      potongan_early_bird: wave.potonganEarlyBird,
      deskripsi: wave.deskripsi ?? null,
      manual_override: wave.manualOverride,
    }),
    'ppdb_waves.upsert',
    onError,
  );
}

export async function dbUpsertPpdbPage(
  page: PpdbPageConfig,
  onError?: SyncErrorHandler,
) {
  if (!supabase) return;
  const ok = await execMutation(
    supabase.from('ppdb_pages').upsert({
      id: page.id,
      slug: page.slug,
      judul: page.judul,
      subjudul: page.subjudul,
      badge_teks: page.badgeTeks,
      aktif: page.aktif,
      theme_color: page.themeColor,
      hero_image_url: page.heroImageUrl ?? null,
      slide_photos: page.slidePhotos ?? [],
      auto_wave_by_date_now: page.autoWaveByDateNow,
      pinned_wave_id: asUuidOrNull(page.pinnedWaveId),
      target_jenjang_list: page.targetJenjangList,
      allowed_programs: page.allowedPrograms,
      contact_whatsapp: page.contactWhatsapp,
      contact_email: page.contactEmail,
      alamat_kampus: page.alamatKampus,
      jam_operasional: page.jamOperasional ?? null,
      maps_url: page.mapsUrl ?? null,
      footer_catatan: page.footerCatatan ?? null,
      faq_items: page.faqItems,
      blocks: page.blocks,
    }),
    'ppdb_pages.upsert',
    onError,
  );
  if (!ok) return;

  await execMutation(
    supabase.from('ppdb_document_requirements').delete().eq('page_id', page.id),
    'ppdb_document_requirements.clear',
    onError,
  );
  if (page.documentRequirements.length > 0) {
    await execMutation(
      supabase.from('ppdb_document_requirements').insert(
        page.documentRequirements.map((req, idx) => ({
          id: req.id,
          page_id: page.id,
          kode: req.kode,
          nama: req.nama,
          wajib: req.wajib,
          format: req.format,
          keterangan: req.keterangan ?? null,
          sort_order: idx,
        })),
      ),
      'ppdb_document_requirements.insert',
      onError,
    );
  }
}

export async function dbInsertPpdbApplicant(
  applicant: PpdbApplicant,
  onError?: SyncErrorHandler,
): Promise<boolean> {
  if (!supabase) return false;
  // Gunakan insert tanpa .select() agar tetap sukses untuk pengunjung anonim (RLS public insert)
  const ok = await execMutation(
    supabase.from('ppdb_applicants').insert({
      id: applicant.id,
      kode_registrasi: applicant.kodeRegistrasi,
      page_id: applicant.pageId,
      page_slug: applicant.pageSlug,
      wave_id: applicant.waveId,
      wave_nama: applicant.waveNama,
      nama_lengkap: applicant.namaLengkap,
      nkk: applicant.nkk ?? null,
      nik: applicant.nik,
      nisn: applicant.nisn ?? null,
      jenis_kelamin: applicant.jenisKelamin,
      tempat_lahir: applicant.tempatLahir,
      tanggal_lahir: toDbDateOrNull(applicant.tanggalLahir) ?? '2014-01-01',
      anak_ke: applicant.anakKe ?? null,
      jumlah_saudara: applicant.jumlahSaudara ?? null,
      alamat_lengkap: applicant.alamatLengkap,
      kota: applicant.kota,
      asal_sekolah: applicant.asalSekolah,
      jenjang_tujuan: applicant.jenjangTujuan,
      tingkat_tujuan: applicant.tingkatTujuan,
      programs: applicant.programs,
      ukuran_seragam: applicant.ukuranSeragam ?? null,
      catatan_kesehatan: applicant.catatanKesehatan ?? null,
      nama_ayah: applicant.namaAyah,
      pekerjaan_ayah: applicant.pekerjaanAyah ?? null,
      nama_ibu: applicant.namaIbu,
      pekerjaan_ibu: applicant.pekerjaanIbu ?? null,
      nama_wali: applicant.namaWali,
      hubungan_wali: applicant.hubunganWali,
      nik_wali: applicant.nikWali ?? null,
      penghasilan_wali: applicant.penghasilanWali ?? null,
      no_whatsapp: applicant.noWhatsapp,
      email_wali: applicant.emailWali ?? null,
      biaya_pendaftaran: applicant.biayaPendaftaran,
      payment_channel_id: asUuidOrNull(applicant.paymentChannelId),
      payment_channel_label: applicant.paymentChannelLabel ?? null,
      payment_proof: applicant.paymentProof ?? null,
      payment_verified: applicant.paymentVerified,
      status: applicant.status,
      jadwal_tes: applicant.jadwalTes ?? null,
      nilai_seleksi: applicant.nilaiSeleksi ?? null,
      catatan_panitia: applicant.catatanPanitia ?? null,
      catatan_pendaftar: applicant.catatanPendaftar ?? null,
      converted_student_id: asUuidOrNull(applicant.convertedStudentId),
      converted_at: applicant.convertedAt ?? null,
    }),
    'ppdb_applicants.insert',
    onError,
  );
  if (!ok) return false;

  if (applicant.documents.length > 0) {
    await execMutation(
      supabase.from('ppdb_applicant_documents').insert(
        applicant.documents.map((d) => ({
          applicant_id: applicant.id,
          requirement_id: asUuidOrNull(d.requirementId),
          kode: d.kode,
          nama_dokumen: d.namaDokumen,
          file_name: d.fileName,
          mime_type: d.mimeType,
          file_url: d.dataUrl,
          drive_url: d.driveUrl ?? null,
          drive_file_id: d.driveFileId ?? null,
          drive_folder_path: d.driveFolderPath ?? null,
          storage_mode: d.storageMode === 'apps_script' ? 'apps_script' : 'local',
          uploaded_at: d.uploadedAt,
          verifikasi_status: d.verifikasiStatus,
          catatan_verifikasi: d.catatanVerifikasi ?? null,
        })),
      ),
      'ppdb_applicant_documents.insert',
      onError,
    );
  }
  return true;
}

export async function dbUpdatePpdbApplicant(
  applicant: PpdbApplicant,
  onError?: SyncErrorHandler,
) {
  if (!supabase) return;
  const ok = await execMutation(
    supabase
      .from('ppdb_applicants')
      .update({
        status: applicant.status,
        payment_verified: applicant.paymentVerified,
        jadwal_tes: applicant.jadwalTes ?? null,
        nilai_seleksi: applicant.nilaiSeleksi ?? null,
        catatan_panitia: applicant.catatanPanitia ?? null,
        converted_student_id: asUuidOrNull(applicant.convertedStudentId),
        converted_at: applicant.convertedAt ?? null,
      })
      .eq('id', applicant.id),
    'ppdb_applicants.update',
    onError,
  );
  if (!ok) return;

  for (const doc of applicant.documents) {
    if (doc.requirementId && UUID_RE.test(doc.requirementId)) {
      await execMutation(
        supabase
          .from('ppdb_applicant_documents')
          .update({
            verifikasi_status: doc.verifikasiStatus,
            catatan_verifikasi: doc.catatanVerifikasi ?? null,
          })
          .eq('applicant_id', applicant.id)
          .eq('requirement_id', doc.requirementId),
        'ppdb_applicant_documents.update',
        onError,
      );
    }
  }
}

export interface PublicPpdbStatusResult {
  kodeRegistrasi: string;
  namaLengkap: string;
  jenjangTujuan: EducationLevel;
  waveNama: string;
  status: PpdbApplicant['status'];
  paymentVerified: boolean;
  jadwalTes?: string;
  catatanPanitia?: string;
  createdAt: string;
}

export async function rpcCheckPpdbStatus(
  kodeRegistrasi: string,
  nik: string,
): Promise<PublicPpdbStatusResult | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('check_ppdb_status', {
    p_kode_registrasi: kodeRegistrasi.trim(),
    p_nik: nik.trim(),
  });
  if (error || !Array.isArray(data) || data.length === 0) return null;
  const row = data[0] as DbRow;
  return {
    kodeRegistrasi: String(row.kode_registrasi ?? ''),
    namaLengkap: String(row.nama_lengkap ?? ''),
    jenjangTujuan: row.jenjang_tujuan as EducationLevel,
    waveNama: String(row.wave_nama ?? ''),
    status: row.status,
    paymentVerified: Boolean(row.payment_verified),
    jadwalTes: row.jadwal_tes ?? undefined,
    catatanPanitia: row.catatan_panitia ?? undefined,
    createdAt: String(row.created_at ?? ''),
  };
}

export async function dbUpsertUserProfile(
  user: UserAccount,
  onError?: SyncErrorHandler,
) {
  if (!supabase) return;
  await execMutation(
    supabase
      .from('profiles')
      .upsert({
        id: user.id,
        nama: user.nama,
        email: user.email,
        role: user.role,
        telepon: user.telepon,
        aktif: user.aktif ?? true,
      }),
    'profiles.upsert',
    onError,
  );
}
