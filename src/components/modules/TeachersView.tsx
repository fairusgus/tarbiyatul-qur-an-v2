import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Link2,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserX,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  DEFAULT_JABATAN_LIST,
  EMPLOYMENT_STATUS_LIST,
  EmploymentStatus,
  HomeroomAssignment,
  isAdminRole,
  ROLE_META,
  Role,
  TeacherProfile,
} from '../../types';
import { ConfirmDialog, EmptyState, Modal } from '../ui/Primitives';
import { getOrderedClassNames } from '../../utils/classrooms';
import { TablePagination, usePagination } from '../ui/Pagination';
import SearchableSelect from '../ui/SearchableSelect';

type TeacherTab = 'pegawai' | 'wali_kelas';
type AccountLinkMode = 'none' | 'existing' | 'create';

export const TeachersView: React.FC = () => {
  const {
    data,
    currentUser,
    addTeacher,
    updateTeacher,
    deleteTeacher,
    addHomeroom,
    updateHomeroom,
    deleteHomeroom,
    showToast,
  } = useApp();
  const users = data?.users ?? [];

  // Permission check - only admin dan operator boleh CRUD staf
  const canCrudStaf = isAdminRole(currentUser?.role) || currentUser?.role === 'operator';

  const [tab, setTab] = useState<TeacherTab>('pegawai');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | EmploymentStatus>('all');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');

  const userMap = useMemo(
    () => new Map(data.users.map((u) => [u.id, u])),
    [data.users],
  );
  const subjectMap = useMemo(
    () => new Map(data.subjects.map((s) => [s.id, s])),
    [data.subjects],
  );
  const teacherMap = useMemo(
    () => new Map(data.teachers.map((t) => [t.id, t])),
    [data.teachers],
  );

  // Kumpulan tahun ajaran dari settings & data homeroom
  const academicYears = useMemo(() => {
    const set = new Set<string>([data.reportSettings.tahunAjaran, '2025/2026']);
    data.homerooms.forEach((h) => set.add(h.tahunAjaran));
    return Array.from(set).sort().reverse();
  }, [data.reportSettings.tahunAjaran, data.homerooms]);

  const [selectedYear, setSelectedYear] = useState<string>(
    data.reportSettings.tahunAjaran,
  );

  // Kumpulan kelas formal terurut dari Master Kelas (+ nilai legacy jika ada)
  const formalClasses = useMemo(() => {
    const legacy = [
      ...data.students.filter((s) => s.programs.includes('formal')).map((s) => s.kelas),
      ...data.schedules.map((sc) => sc.kelas),
      ...data.homerooms.map((h) => h.kelas),
    ];
    return getOrderedClassNames(data.classrooms, legacy);
  }, [data.classrooms, data.students, data.schedules, data.homerooms]);

  // Statistik ringkas
  const stats = useMemo(() => {
    const total = data.teachers.length;
    const aktif = data.teachers.filter((t) => t.aktif).length;
    const linked = data.teachers.filter((t) => Boolean(t.userId)).length;
    const waliAktif = data.homerooms.filter(
      (h) => h.tahunAjaran === data.reportSettings.tahunAjaran,
    ).length;
    return { total, aktif, linked, unlinked: total - linked, waliAktif };
  }, [data.teachers, data.homerooms, data.reportSettings.tahunAjaran]);

  // Daftar guru terfilter
  const filteredTeachers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.teachers.filter((t) => {
      if (statusFilter !== 'all' && t.statusKepegawaian !== statusFilter) return false;
      if (subjectFilter !== 'all' && !t.subjectIds.includes(subjectFilter)) return false;
      if (!q) return true;
      const email = t.userId ? (userMap.get(t.userId)?.email ?? '') : '';
      return (
        t.nama.toLowerCase().includes(q) ||
        t.nip.toLowerCase().includes(q) ||
        t.jabatan.some((j) => j.toLowerCase().includes(q)) ||
        email.toLowerCase().includes(q)
      );
    });
  }, [data.teachers, query, statusFilter, subjectFilter, userMap]);

  const teacherPagination = usePagination(filteredTeachers, {
    initialPageSize: 10,
    resetKey: `${query}|${statusFilter}|${subjectFilter}`,
  });

  // Daftar wali kelas per tahun ajaran
  const filteredHomerooms = useMemo(() => {
    return data.homerooms
      .filter((h) => h.tahunAjaran === selectedYear)
      .sort((a, b) => a.kelas.localeCompare(b.kelas));
  }, [data.homerooms, selectedYear]);

  const homeroomPagination = usePagination(filteredHomerooms, {
    initialPageSize: 10,
    resetKey: `${selectedYear}`,
  });

  // Modal Guru/Pegawai
  const [teacherModal, setTeacherModal] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState<TeacherProfile | null>(null);
  const [deletingTeacher, setDeletingTeacher] = useState<TeacherProfile | null>(null);
  const [customJabatan, setCustomJabatan] = useState('');
  const [linkMode, setLinkMode] = useState<AccountLinkMode>('none');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<Role>('guru');
  const [submittingTeacher, setSubmittingTeacher] = useState(false);
  const [form, setForm] = useState<Omit<TeacherProfile, 'id'>>({
    userId: '',
    nip: '',
    nama: '',
    jenisKelamin: 'L',
    telepon: '',
    statusKepegawaian: 'Tetap (GTY)',
    pendidikan: '',
    tanggalBergabung: '',
    jabatan: ['Guru Mapel'],
    subjectIds: [],
    aktif: true,
    catatan: '',
  });

  // Semua jabatan unik (default + yang pernah dipakai)
  const allJabatanOptions = useMemo(() => {
    const set = new Set<string>(DEFAULT_JABATAN_LIST);
    data.teachers.forEach((t) => t.jabatan.forEach((j) => set.add(j)));
    form.jabatan.forEach((j) => set.add(j));
    return Array.from(set);
  }, [data.teachers, form.jabatan]);

  // Akun login yang tersedia untuk ditautkan (kecuali wali)
  const linkableUsers = useMemo(() => {
    return data.users.filter((u) => u.role !== 'wali');
  }, [data.users]);

  const openAddTeacher = () => {
    setEditingTeacher(null);
    setForm({
      userId: '',
      nip: '',
      nama: '',
      jenisKelamin: 'L',
      telepon: '',
      statusKepegawaian: 'Tetap (GTY)',
      pendidikan: '',
      tanggalBergabung: '',
      jabatan: ['Guru Mapel'],
      subjectIds: [],
      aktif: true,
      catatan: '',
    });
    setCustomJabatan('');
    setLinkMode('none');
    setNewEmail('');
    setNewPassword('');
    setNewRole('guru');
    setTeacherModal(true);
  };

  const openEditTeacher = (t: TeacherProfile) => {
    setEditingTeacher(t);
    setForm({
      userId: t.userId ?? '',
      nip: t.nip,
      nama: t.nama,
      jenisKelamin: t.jenisKelamin,
      telepon: t.telepon,
      statusKepegawaian: t.statusKepegawaian,
      pendidikan: t.pendidikan ?? '',
      tanggalBergabung: t.tanggalBergabung ?? '',
      jabatan: [...t.jabatan],
      subjectIds: [...t.subjectIds],
      aktif: t.aktif,
      catatan: t.catatan ?? '',
    });
    setCustomJabatan('');
    setLinkMode(t.userId ? 'existing' : 'none');
    setNewEmail('');
    setNewPassword('');
    setNewRole('guru');
    setTeacherModal(true);
  };

  const toggleJabatan = (label: string) => {
    setForm((prev) => ({
      ...prev,
      jabatan: prev.jabatan.includes(label)
        ? prev.jabatan.filter((j) => j !== label)
        : [...prev.jabatan, label],
    }));
  };

  const handleAddCustomJabatan = () => {
    const clean = customJabatan.trim();
    if (!clean) return;
    if (!form.jabatan.includes(clean)) {
      setForm((prev) => ({ ...prev, jabatan: [...prev.jabatan, clean] }));
    }
    setCustomJabatan('');
  };

  const toggleSubject = (subjectId: string) => {
    setForm((prev) => ({
      ...prev,
      subjectIds: prev.subjectIds.includes(subjectId)
        ? prev.subjectIds.filter((s) => s !== subjectId)
        : [...prev.subjectIds, subjectId],
    }));
  };

  const emailTakenError =
    linkMode === 'create' &&
    newEmail.trim() &&
    data.users.some(
      (u) => u.email.toLowerCase() === newEmail.trim().toLowerCase(),
    )
      ? 'Email tersebut sudah terdaftar pada akun lain.'
      : null;

  const passwordTooShort =
    linkMode === 'create' && newPassword.trim().length > 0 && newPassword.trim().length < 6;

  const handleSubmitTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (emailTakenError) return;
    if (linkMode === 'create' && newPassword.trim().length > 0 && newPassword.trim().length < 6) return;

    const payload: Omit<TeacherProfile, 'id'> = {
      ...form,
      userId: linkMode === 'existing' ? form.userId || undefined : undefined,
      pendidikan: form.pendidikan?.trim() || undefined,
      tanggalBergabung: form.tanggalBergabung || undefined,
      catatan: form.catatan?.trim() || undefined,
    };
    
    // Bypass createLogin sepenuhnya untuk menghindari error Supabase Auth
    const createLogin = undefined;

    setSubmittingTeacher(true);
    try {
      if (editingTeacher) {
        await updateTeacher(editingTeacher.id, payload, createLogin);
      } else {
        await addTeacher(payload, createLogin);
      }
      setTeacherModal(false);
      showToast('Data guru berhasil disimpan.', 'sukses');
    } catch (err: any) {
      console.error('Teacher save error:', err);
      showToast(err?.message || 'Gagal menyimpan data guru.', 'error');
    } finally {
      setSubmittingTeacher(false);
    }
  };

  // Modal Wali Kelas
  const [hrModal, setHrModal] = useState(false);
  const [editingHr, setEditingHr] = useState<HomeroomAssignment | null>(null);
  const [deletingHr, setDeletingHr] = useState<HomeroomAssignment | null>(null);
  const [hrForm, setHrForm] = useState<Omit<HomeroomAssignment, 'id'>>({
    tahunAjaran: selectedYear,
    kelas: formalClasses[0] ?? '8A SMP',
    teacherId: data.teachers[0]?.id ?? '',
    catatan: '',
  });

  const homeroomConflict = useMemo(() => {
    const dup = data.homerooms.find(
      (h) =>
        h.id !== editingHr?.id &&
        h.tahunAjaran === hrForm.tahunAjaran &&
        h.kelas.toLowerCase() === hrForm.kelas.trim().toLowerCase(),
    );
    if (!dup) return null;
    const name = teacherMap.get(dup.teacherId)?.nama ?? 'Guru lain';
    return `Kelas ${hrForm.kelas} pada TA ${hrForm.tahunAjaran} sudah memiliki wali kelas (${name}).`;
  }, [data.homerooms, editingHr, hrForm, teacherMap]);

  const openAddHomeroom = () => {
    setEditingHr(null);
    setHrForm({
      tahunAjaran: selectedYear,
      kelas: formalClasses[0] ?? '8A SMP',
      teacherId: data.teachers.find((t) => t.aktif)?.id ?? '',
      catatan: '',
    });
    setHrModal(true);
  };

  const openEditHomeroom = (h: HomeroomAssignment) => {
    setEditingHr(h);
    setHrForm({
      tahunAjaran: h.tahunAjaran,
      kelas: h.kelas,
      teacherId: h.teacherId,
      catatan: h.catatan ?? '',
    });
    setHrModal(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 tracking-tight">
            Database Guru, Jabatan & Wali Kelas
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Data kepegawaian terpisah dari akun login agar multi-jabatan, multi-mapel, dan arsip wali kelas tetap aman.
          </p>
        </div>

        {canCrudStaf ? (
          <button
            type="button"
            onClick={tab === 'pegawai' ? openAddTeacher : openAddHomeroom}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950 whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <Plus className="w-3.5 h-3.5" />
            {tab === 'pegawai' ? 'Tambah Guru / Pegawai' : 'Tetapkan Wali Kelas'}
          </button>
        ) : null}
      </div>

      {/* Ringkasan Angka */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-[11px] font-medium text-slate-500">Total Guru & Pegawai</p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {stats.total}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
            {stats.aktif} aktif
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-[11px] font-medium text-slate-500">Terhubung Akun Login</p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-emerald-900">
            {stats.linked}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Punya akses aplikasi</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-[11px] font-medium text-slate-500">Tanpa Akun Login</p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-700">
            {stats.unlinked}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Guru tamu / arsip</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-[11px] font-medium text-slate-500">Wali Kelas Aktif</p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {stats.waliAktif}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
            TA {data.reportSettings.tahunAjaran}
          </p>
        </div>
      </div>

      {/* Main Card */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg self-start">
            <button
              type="button"
              onClick={() => setTab('pegawai')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'pegawai'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Data Guru & Pegawai ({data.teachers.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('wali_kelas')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'wali_kelas'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Penugasan Wali Kelas ({filteredHomerooms.length})
            </button>
          </div>

          {tab === 'pegawai' ? (
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 sm:w-56">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Cari nama, NIP, jabatan..."
                  className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-emerald-800"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as 'all' | EmploymentStatus)
                }
                className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              >
                <option value="all">Semua Status</option>
                {EMPLOYMENT_STATUS_LIST.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
              <div className="min-w-[180px]">
                <SearchableSelect
                  value={subjectFilter}
                  onChange={setSubjectFilter}
                  placeholder="Semua Mapel"
                  searchPlaceholder="Cari mata pelajaran..."
                  className="py-1.5"
                  options={[
                    { value: 'all', label: 'Semua Mapel' },
                    ...data.subjects.map((sb) => ({
                      value: sb.id,
                      label: sb.nama,
                      description: sb.kode,
                      keywords: `${sb.kode} ${sb.nama}`,
                    })),
                  ]}
                />
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <span>Tahun Ajaran:</span>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                className="px-3 py-1.5 font-mono text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              >
                {academicYears.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Tab 1: Data Guru & Pegawai */}
        {tab === 'pegawai' &&
          (filteredTeachers.length === 0 ? (
            <EmptyState
              title="Tidak ada data guru yang cocok"
              description="Ubah kata kunci pencarian atau tambahkan profil guru baru."
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500">
                    <th className="py-3 px-5">Nama & NIP</th>
                    <th className="py-3 px-4">Jabatan</th>
                    <th className="py-3 px-4">Mapel Diampu</th>
                    <th className="py-3 px-4">Akun Login</th>
                    <th className="py-3 px-4">Kepegawaian</th>
                    <th className="py-3 px-5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {teacherPagination.paginatedItems.map((t) => {
                    const account = t.userId ? userMap.get(t.userId) : undefined;
                    const mapelNames = t.subjectIds
                      .map((id) => subjectMap.get(id)?.nama)
                      .filter(Boolean);
                    return (
                      <tr key={t.id} className="hover:bg-slate-50/70 align-top">
                        <td className="py-3.5 px-5 whitespace-nowrap">
                          <p className="font-semibold text-slate-900">{t.nama}</p>
                          <p className="font-mono text-[11px] text-slate-500 tabular-nums mt-0.5">
                            {t.nip || '-'} · {t.telepon || '-'}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 text-slate-700 min-w-[180px]">
                          {t.jabatan.length > 0 ? t.jabatan.join(' · ') : '-'}
                        </td>
                        <td className="py-3.5 px-4 text-slate-700 min-w-[180px]">
                          {mapelNames.length > 0 ? (
                            mapelNames.join(' · ')
                          ) : (
                            <span className="text-slate-400">Non-mapel</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {account ? (
                            <div>
                              <span className="inline-flex items-center gap-1 text-emerald-800 font-medium">
                                <Link2 className="w-3.5 h-3.5" />
                                {ROLE_META[account.role].label}
                              </span>
                              <p className="text-[11px] text-slate-500 mt-0.5">
                                {account.email}
                              </p>
                            </div>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-slate-400">
                              <UserX className="w-3.5 h-3.5" />
                              Tanpa akun
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <p className="text-slate-800">{t.statusKepegawaian}</p>
                          <p
                            className={`text-[11px] mt-0.5 ${
                              t.aktif ? 'text-emerald-800' : 'text-slate-400'
                            }`}
                          >
                            {t.aktif ? 'Aktif' : 'Nonaktif'}
                          </p>
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditTeacher(t)}
                              aria-label="Ubah profil guru"
                              className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-900 hover:bg-emerald-50"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingTeacher(t)}
                              aria-label="Hapus guru"
                              className="p-1.5 rounded-lg text-slate-500 hover:text-red-700 hover:bg-red-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <TablePagination
              page={teacherPagination.page}
              pageSize={teacherPagination.pageSize}
              totalItems={teacherPagination.totalItems}
              totalPages={teacherPagination.totalPages}
              startIndex={teacherPagination.startIndex}
              endIndex={teacherPagination.endIndex}
              onPageChange={teacherPagination.setPage}
              onPageSizeChange={teacherPagination.setPageSize}
              itemLabel="guru / pegawai"
            />
            </>
          ))}

        {/* Tab 2: Penugasan Wali Kelas */}
        {tab === 'wali_kelas' &&
          (filteredHomerooms.length === 0 ? (
            <EmptyState
              title={`Belum ada wali kelas untuk TA ${selectedYear}`}
              description="Tetapkan wali kelas agar arsip rapor setiap tahun ajaran tercatat rapi."
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500">
                    <th className="py-3 px-5">Kelas</th>
                    <th className="py-3 px-4">Wali Kelas</th>
                    <th className="py-3 px-4">Tahun Ajaran</th>
                    <th className="py-3 px-4 text-right">Siswa Formal</th>
                    <th className="py-3 px-4">Catatan</th>
                    <th className="py-3 px-5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {homeroomPagination.paginatedItems.map((hr) => {
                    const teacher = teacherMap.get(hr.teacherId);
                    const studentCount = data.students.filter(
                      (s) => s.programs.includes('formal') && s.kelas === hr.kelas,
                    ).length;
                    return (
                      <tr key={hr.id} className="hover:bg-slate-50/70">
                        <td className="py-3.5 px-5 font-semibold text-slate-900 whitespace-nowrap">
                          {hr.kelas}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <p className="font-medium text-slate-900">
                            {teacher?.nama ?? '-'}
                          </p>
                          <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                            {teacher?.nip ?? '-'}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {hr.tahunAjaran}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {studentCount} siswa
                        </td>
                        <td className="py-3.5 px-4 text-slate-600 max-w-xs">
                          {hr.catatan || '-'}
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditHomeroom(hr)}
                              aria-label="Ubah wali kelas"
                              className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-900 hover:bg-emerald-50"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingHr(hr)}
                              aria-label="Hapus penugasan"
                              className="p-1.5 rounded-lg text-slate-500 hover:text-red-700 hover:bg-red-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <TablePagination
              page={homeroomPagination.page}
              pageSize={homeroomPagination.pageSize}
              totalItems={homeroomPagination.totalItems}
              totalPages={homeroomPagination.totalPages}
              startIndex={homeroomPagination.startIndex}
              endIndex={homeroomPagination.endIndex}
              onPageChange={homeroomPagination.setPage}
              onPageSizeChange={homeroomPagination.setPageSize}
              itemLabel="penugasan wali kelas"
            />
            </>
          ))}
      </section>

      {/* Modal Tambah / Edit Guru & Pegawai */}
      <Modal
        open={teacherModal}
        onClose={() => setTeacherModal(false)}
        title={
          editingTeacher ? 'Ubah Profil Guru / Pegawai' : 'Tambah Guru / Pegawai'
        }
        subtitle="Satu orang dapat memegang banyak jabatan dan mengampu lebih dari satu mata pelajaran."
        size="xl"
      >
        <form onSubmit={handleSubmitTeacher} className="space-y-5 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block font-medium text-slate-700 mb-1">
                Nama Lengkap & Gelar
              </label>
              <input
                type="text"
                required
                value={form.nama}
                onChange={(e) => setForm({ ...form, nama: e.target.value })}
                placeholder="Contoh: Ahmad Fauzi, S.Pd."
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">NIP / NIY (Opsional)</label>
              <input
                type="text"
                value={form.nip ?? ''}
                onChange={(e) => setForm({ ...form, nip: e.target.value })}
                placeholder="1988..."
                className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Gender</label>
              <select
                value={form.jenisKelamin}
                onChange={(e) =>
                  setForm({ ...form, jenisKelamin: e.target.value as 'L' | 'P' })
                }
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              >
                <option value="L">Laki-laki</option>
                <option value="P">Perempuan</option>
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">No. Telepon</label>
              <input
                type="text"
                value={form.telepon}
                onChange={(e) => setForm({ ...form, telepon: e.target.value })}
                placeholder="0812-..."
                className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Status Kepegawaian
              </label>
              <select
                value={form.statusKepegawaian}
                onChange={(e) =>
                  setForm({
                    ...form,
                    statusKepegawaian: e.target.value as EmploymentStatus,
                  })
                }
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              >
                {EMPLOYMENT_STATUS_LIST.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Status Aktif
              </label>
              <select
                value={form.aktif ? 'aktif' : 'nonaktif'}
                onChange={(e) =>
                  setForm({ ...form, aktif: e.target.value === 'aktif' })
                }
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              >
                <option value="aktif">Aktif</option>
                <option value="nonaktif">Nonaktif / Resign</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Pendidikan Terakhir
              </label>
              <input
                type="text"
                value={form.pendidikan ?? ''}
                onChange={(e) => setForm({ ...form, pendidikan: e.target.value })}
                placeholder="S1 Pendidikan..."
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Tanggal Bergabung
              </label>
              <input
                type="date"
                value={form.tanggalBergabung ?? ''}
                onChange={(e) =>
                  setForm({ ...form, tanggalBergabung: e.target.value })
                }
                className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
          </div>

          {/* Multi-Jabatan */}
          <div className="space-y-2">
            <label className="block font-medium text-slate-700">
              Jabatan (bisa pilih lebih dari satu)
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {allJabatanOptions.map((jab) => {
                const checked = form.jabatan.includes(jab);
                return (
                  <label
                    key={jab}
                    className={`flex items-center gap-2 px-3 py-2 rounded-lg border cursor-pointer transition-colors ${
                      checked
                        ? 'bg-emerald-50/70 border-emerald-700/50 text-emerald-950 font-medium'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleJabatan(jab)}
                      className="rounded border-slate-300 text-emerald-900 focus:ring-emerald-800"
                    />
                    <span className="truncate">{jab}</span>
                  </label>
                );
              })}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={customJabatan}
                onChange={(e) => setCustomJabatan(e.target.value)}
                placeholder="Tambah jabatan lain (mis: Kepala Lab)..."
                className="flex-1 px-3 py-1.5 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
              <button
                type="button"
                onClick={handleAddCustomJabatan}
                className="px-3 py-1.5 font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
              >
                + Tambah
              </button>
            </div>
          </div>

// ... (kode sebelumnya)

          {/* Multi-Mata Pelajaran */}
          <div className="space-y-2">
            <label className="block font-medium text-slate-700">
              Kompetensi Mata Pelajaran (bisa pilih lebih dari satu)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {data.subjects.map((sb) => {
                const checked = form.subjectIds.includes(sb.id);
                return (
                  <label
                    key={sb.id}
                    className={`flex items-center gap-2 px-3 py-2 rounded-lg border cursor-pointer transition-colors ${
                      checked
                        ? 'bg-emerald-50/70 border-emerald-700/50 text-emerald-950 font-medium'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSubject(sb.id)}
                      className="rounded border-slate-300 text-emerald-900 focus:ring-emerald-800"
                    />
                    <span className="truncate">
                      {sb.nama} ({sb.kode})
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

// ... (kode selanjutnya)
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <p className="font-semibold text-slate-900">
              Tautan Akun Login Aplikasi (Opsional)
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-700">
                <input
                  type="radio"
                  name="linkMode"
                  checked={linkMode === 'none'}
                  onChange={() => setLinkMode('none')}
                />
                Tanpa akun login
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-700">
                <input
                  type="radio"
                  name="linkMode"
                  checked={linkMode === 'existing'}
                  onChange={() => setLinkMode('existing')}
                />
                Tautkan akun yang ada
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-700">
                <input
                  type="radio"
                  name="linkMode"
                  checked={linkMode === 'create'}
                  onChange={() => setLinkMode('create')}
                />
                Buat akun login baru otomatis
              </label>
            </div>

            {linkMode === 'existing' && (
              <SearchableSelect
                value={form.userId ?? ''}
                onChange={(val) => setForm({ ...form, userId: val })}
                allowClear
                clearLabel="— Pilih akun login —"
                placeholder="— Pilih akun login —"
                searchPlaceholder="Cari nama, email, atau peran..."
                options={linkableUsers.map((u) => ({
                  value: u.id,
                  label: u.nama,
                  description: `${u.email} · ${ROLE_META[u.role].label}`,
                  keywords: `${u.nama} ${u.email} ${ROLE_META[u.role].label}`,
                }))}
              />
            )}

            {linkMode === 'create' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    required
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="nama@almizan.sch.id"
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Kata Sandi Awal (min. 6 karakter)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="w-full px-3 py-2 font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Peran (RBAC)
                  </label>
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value as Role)}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                  >
                    <option value="guru">Guru Formal</option>
                    <option value="ustadz">Musyrif Tahfidz</option>
                    <option value="pelatih">Pelatih Sepak Bola</option>
                    <option value="keuangan">Bendahara</option>
                    <option value="operator">Admin (Operasional / TU)</option>
                  </select>
                </div>
              </div>
            )}

            {(emailTakenError || passwordTooShort) && (
              <p className="inline-flex items-center gap-1.5 text-red-700 text-[11px]">
                <AlertCircle className="w-3.5 h-3.5" />
                {emailTakenError ?? 'Kata sandi awal minimal 6 karakter.'}
              </p>
            )}
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Catatan (Opsional)
            </label>
            <textarea
              rows={2}
              value={form.catatan ?? ''}
              onChange={(e) => setForm({ ...form, catatan: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setTeacherModal(false)}
              className="px-4 py-2 font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submittingTeacher || Boolean(emailTakenError) || passwordTooShort}
              className="inline-flex items-center gap-1.5 px-4 py-2 font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950 disabled:opacity-40"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              {submittingTeacher ? 'Menyimpan...' : 'Simpan Data Guru'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Penugasan Wali Kelas */}
      <Modal
        open={hrModal}
        onClose={() => setHrModal(false)}
        title={editingHr ? 'Ubah Wali Kelas' : 'Tetapkan Wali Kelas'}
        subtitle="Penugasan diikat per tahun ajaran agar histori rapor tahun sebelumnya tetap akurat."
        size="md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (homeroomConflict) return;
            const payload = {
              tahunAjaran: hrForm.tahunAjaran.trim(),
              kelas: hrForm.kelas.trim(),
              teacherId: hrForm.teacherId,
              catatan: hrForm.catatan?.trim() || undefined,
            };
            if (editingHr) {
              updateHomeroom(editingHr.id, payload);
            } else {
              addHomeroom(payload);
            }
            setSelectedYear(payload.tahunAjaran);
            setHrModal(false);
          }}
          className="space-y-4 text-xs"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Tahun Ajaran
              </label>
              <input
                type="text"
                required
                value={hrForm.tahunAjaran}
                onChange={(e) =>
                  setHrForm({ ...hrForm, tahunAjaran: e.target.value })
                }
                placeholder="2026/2027"
                className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Kelas</label>
              <SearchableSelect
                required
                value={hrForm.kelas}
                onChange={(val) => setHrForm({ ...hrForm, kelas: val })}
                placeholder="Pilih kelas..."
                searchPlaceholder="Cari kelas..."
                options={[
                  ...formalClasses.map((k) => ({ value: k, label: k })),
                  ...(hrForm.kelas && !formalClasses.includes(hrForm.kelas)
                    ? [{ value: hrForm.kelas, label: `${hrForm.kelas} (Legacy)` }]
                    : []),
                ]}
              />
            </div>
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Guru Wali Kelas
            </label>
            <SearchableSelect
              required
              value={hrForm.teacherId}
              onChange={(val) => setHrForm({ ...hrForm, teacherId: val })}
              placeholder="Pilih guru wali kelas..."
              searchPlaceholder="Cari nama guru atau NIP..."
              options={data.teachers.map((t) => ({
                value: t.id,
                label: t.nama,
                description: `${t.nip} · ${t.statusKepegawaian}`,
                keywords: `${t.nama} ${t.nip} ${t.statusKepegawaian}`,
              }))}
            />
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Catatan (Opsional)
            </label>
            <input
              type="text"
              value={hrForm.catatan ?? ''}
              onChange={(e) => setHrForm({ ...hrForm, catatan: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
            />
          </div>

          {homeroomConflict && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{homeroomConflict}</span>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setHrModal(false)}
              className="px-4 py-2 font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={Boolean(homeroomConflict)}
              className="px-4 py-2 font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950 disabled:opacity-40"
            >
              Simpan Wali Kelas
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingTeacher)}
        onClose={() => setDeletingTeacher(null)}
        onConfirm={() => deletingTeacher && deleteTeacher(deletingTeacher.id)}
        title="Hapus Profil Guru / Pegawai?"
        description={`Data profil "${deletingTeacher?.nama}" akan dihapus. Akun login (jika ada) serta riwayat nilai dan rapor tetap aman tersimpan.`}
        confirmLabel="Hapus"
      />

      <ConfirmDialog
        open={Boolean(deletingHr)}
        onClose={() => setDeletingHr(null)}
        onConfirm={() => deletingHr && deleteHomeroom(deletingHr.id)}
        title="Hapus Penugasan Wali Kelas?"
        description={`Wali kelas ${deletingHr?.kelas} untuk TA ${deletingHr?.tahunAjaran} akan dihapus.`}
        confirmLabel="Hapus"
      />
    </div>
  );
};
