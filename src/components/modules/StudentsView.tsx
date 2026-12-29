import React, { useMemo, useState } from 'react';
import { Download, FileDown, Pencil, Plus, Search, Trash2, Upload } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { PROGRAM_LIST, ProgramId, Student, isAdminRole } from '../../types';
import { formatRupiah } from '../../utils/format';
import { calculateStudentMonthlyFees } from '../../utils/fees';
import { downloadStudentTemplate, exportStudentsCsv } from '../../utils/studentCsv';
import { getOrderedClassNames } from '../../utils/classrooms';
import {
  ConfirmDialog,
  EmptyState,
  Modal,
  ProgramListText,
} from '../ui/Primitives';
import { ImportStudentsModal } from './ImportStudentsModal';
import { TablePagination, usePagination } from '../ui/Pagination';
import SearchableSelect from '../ui/SearchableSelect';
import {
  findWaliByNkk,
  isCrossNkkLink,
  normalizeIdentityNumber,
} from '../../utils/family';

interface FormState {
  nis: string;
  nik: string;
  nkk: string;
  nama: string;
  jenisKelamin: 'L' | 'P';
  kelas: string;
  asrama: string;
  tanggalLahir: string;
  waliId: string;
  programs: ProgramId[];
  diskonSpp: number;
  alasanDiskon: string;
  status: 'aktif' | 'cuti' | 'lulus' | 'keluar' | 'drop_out';
  // Data diri tambahan
  tempatLahir: string;
  alamat: string;
  desa: string;
  kecamatan: string;
  kabupaten: string;
  tahunMasuk: string;
  // Data ayah
  namaBapak: string;
  nikBapak: string;
  pekerjaanAyah: string;
  penghasilanAyah: string;
  hpAyah: string;
  nkkAyah: string;
  // Data ibu
  namaIbu: string;
  nikIbu: string;
  pekerjaanIbu: string;
  penghasilanIbu: string;
  hpIbu: string;
  nkkIbu: string;
  // Lain-lain
  listrikPerBulan: string;
}

type StudentFormTab = 'siswa' | 'ayah' | 'ibu';

export const StudentsView: React.FC = () => {
  const { data, currentUser, addStudent, updateStudent, deleteStudent, showToast } = useApp();
  const users = data?.users ?? [];
  // Permission: hanya admin boleh CRUD murid
  const canCrudMurid = isAdminRole(currentUser?.role) || currentUser?.role === 'operator';
  const canEdit = canCrudMurid;

  const [query, setQuery] = useState('');
  const [programFilter, setProgramFilter] = useState<'all' | ProgramId>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'aktif' | 'cuti' | 'lulus'>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [editing, setEditing] = useState<Student | null>(null);
  const [deleting, setDeleting] = useState<Student | null>(null);
  const [formTab, setFormTab] = useState<StudentFormTab>('siswa');
  const [ayahSatuKk, setAyahSatuKk] = useState(true);
  const [ibuSatuKk, setIbuSatuKk] = useState(true);

  const waliAccounts = useMemo(
    () => data.users.filter((u) => u.role === 'wali'),
    [data.users],
  );
  const userMap = useMemo(
    () => new Map(data.users.map((u) => [u.id, u])),
    [data.users],
  );
  const classOptions = useMemo(() => {
    const legacy = data.students.map((s) => s.kelas);
    if (editing?.kelas) legacy.push(editing.kelas);
    return getOrderedClassNames(data.classrooms, legacy);
  }, [data.classrooms, data.students, editing]);

  const defaultForm: FormState = {
    nis: `20260${String(data.students.length + 109).slice(-3)}`,
    nik: '',
    nkk: '',
    nama: '',
    jenisKelamin: 'L',
    kelas: classOptions[0] ?? '7A SMP',
    asrama: '',
    tanggalLahir: '2013-01-15',
    waliId: '', // Akan diisi manual/auto-detect oleh admin
    programs: ['formal', 'pesantren'],
    diskonSpp: 0,
    alasanDiskon: '',
    status: 'aktif',
    tempatLahir: '',
    alamat: '',
    desa: '',
    kecamatan: '',
    kabupaten: '',
    tahunMasuk: '',
    namaBapak: '',
    nikBapak: '',
    pekerjaanAyah: '',
    penghasilanAyah: '',
    hpAyah: '',
    nkkAyah: '',
    namaIbu: '',
    nikIbu: '',
    pekerjaanIbu: '',
    penghasilanIbu: '',
    hpIbu: '',
    nkkIbu: '',
    listrikPerBulan: '',
  };

  const [form, setForm] = useState<FormState>(defaultForm);

  const matchedWaliByNkk = useMemo(
    () => findWaliByNkk(waliAccounts, form.nkk),
    [waliAccounts, form.nkk],
  );
  const selectedWaliAccount = useMemo(
    () => waliAccounts.find((w) => w.id === form.waliId) ?? null,
    [waliAccounts, form.waliId],
  );
  const formIsCrossNkk = isCrossNkkLink({ nkk: form.nkk }, selectedWaliAccount);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.students.filter((st) => {
      if (programFilter !== 'all' && !st.programs.includes(programFilter)) {
        return false;
      }
      if (statusFilter !== 'all' && st.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      const waliNama = userMap.get(st.waliId)?.nama ?? '';
      return (
        st.nama.toLowerCase().includes(q) ||
        st.nis.toLowerCase().includes(q) ||
        (st.nkk ?? '').toLowerCase().includes(q) ||
        (st.nik ?? '').toLowerCase().includes(q) ||
        st.kelas.toLowerCase().includes(q) ||
        waliNama.toLowerCase().includes(q)
      );
    });
  }, [data.students, programFilter, statusFilter, query, userMap]);

  const studentPagination = usePagination(filtered, {
    initialPageSize: 10,
    resetKey: `${query}|${programFilter}|${statusFilter}`,
  });

  const openAdd = () => {
    setEditing(null);
    setFormTab('siswa');
    setAyahSatuKk(true);
    setIbuSatuKk(true);
    setForm({
      ...defaultForm,
      nis: `2026${String(101 + data.students.length).padStart(4, '0')}`,
      waliId: '', // Aktif diisi manual/auto-detect
    });
    // Auto-detect wali berdasarkan NIK/NKK yang akan diinput nanti
    setTimeout(() => {
      const matchedWali = waliAccounts.find(
        w => w.nik === form.nikBapak || w.nik === form.nikIbu
      );
      if (matchedWali) {
        setForm(prev => ({ ...prev, waliId: matchedWali.id }));
      }
    }, 0);
    setModalOpen(true);
  };

  const openEdit = (st: Student) => {
    setEditing(st);
    setFormTab('siswa');
    // Jika NKK ayah/ibu sama dengan NKK siswa → satu KK; jika kosong → default satu KK
    setAyahSatuKk(!st.nkkAyah || !st.nkk || st.nkkAyah === st.nkk);
    setIbuSatuKk(!st.nkkIbu || !st.nkk || st.nkkIbu === st.nkk);
    setForm({
      nis: st.nis,
      nik: st.nik ?? '',
      nkk: st.nkk ?? '',
      nama: st.nama,
      jenisKelamin: st.jenisKelamin,
      kelas: st.kelas,
      asrama: st.asrama ?? '',
      tanggalLahir: st.tanggalLahir,
      waliId: st.waliId,
      programs: [...st.programs],
      diskonSpp: st.diskonSpp,
      alasanDiskon: st.alasanDiskon ?? '',
      status: st.status,
      tempatLahir: st.tempatLahir ?? '',
      alamat: st.alamat ?? '',
      desa: st.desa ?? '',
      kecamatan: st.kecamatan ?? '',
      kabupaten: st.kabupaten ?? '',
      tahunMasuk: st.tahunMasuk != null ? String(st.tahunMasuk) : '',
      namaBapak: st.namaBapak ?? '',
      nikBapak: st.nikBapak ?? '',
      pekerjaanAyah: st.pekerjaanAyah ?? '',
      penghasilanAyah: st.penghasilanAyah != null ? String(st.penghasilanAyah) : '',
      hpAyah: st.hpAyah ?? '',
      nkkAyah: st.nkkAyah ?? '',
      namaIbu: st.namaIbu ?? '',
      nikIbu: st.nikIbu ?? '',
      pekerjaanIbu: st.pekerjaanIbu ?? '',
      penghasilanIbu: st.penghasilanIbu != null ? String(st.penghasilanIbu) : '',
      hpIbu: st.hpIbu ?? '',
      nkkIbu: st.nkkIbu ?? '',
      listrikPerBulan: st.listrikPerBulan != null ? String(st.listrikPerBulan) : '',
    });
    setModalOpen(true);
  };

  const handleNkkChange = (val: string) => {
    const matched = findWaliByNkk(waliAccounts, val);
    setForm((prev) => ({
      ...prev,
      nkk: val,
      waliId: matched ? matched.id : prev.waliId,
    }));
  };

  const toggleProgram = (pid: ProgramId) => {
    setForm((prev) => ({
      ...prev,
      programs: prev.programs.includes(pid)
        ? prev.programs.filter((x) => x !== pid)
        : [...prev.programs, pid],
    }));
  };

  const previewCalc = calculateStudentMonthlyFees(
    {
      kelas: form.kelas,
      programs: form.programs,
      diskonSpp: Number(form.diskonSpp) || 0,
    },
    data.feeItems,
    data.classrooms,
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nama.trim()) return;
    const cleanNkk = normalizeIdentityNumber(form.nkk) || undefined;
    const cleanNik = normalizeIdentityNumber(form.nik) || undefined;
    const crossNkk = isCrossNkkLink({ nkk: cleanNkk }, selectedWaliAccount);

    const payload: Omit<Student, 'id'> = {
      nis: form.nis.trim(),
      nik: cleanNik,
      nkk: cleanNkk,
      nama: form.nama.trim(),
      jenisKelamin: form.jenisKelamin,
      kelas: form.kelas.trim(),
      asrama: form.asrama.trim() || undefined,
      tanggalLahir: form.tanggalLahir,
      waliId: form.waliId,
      isCrossNkkWali: crossNkk,
      programs: form.programs,
      diskonSpp: Math.max(0, Number(form.diskonSpp) || 0),
      alasanDiskon: form.alasanDiskon.trim() || undefined,
      status: form.status,
      tempatLahir: form.tempatLahir.trim() || undefined,
      alamat: form.alamat.trim() || undefined,
      desa: form.desa.trim() || undefined,
      kecamatan: form.kecamatan.trim() || undefined,
      kabupaten: form.kabupaten.trim() || undefined,
      tahunMasuk: form.tahunMasuk.trim() ? Number(form.tahunMasuk) : undefined,
      namaBapak: form.namaBapak.trim() || undefined,
      nikBapak: form.nikBapak.trim() || undefined,
      pekerjaanAyah: form.pekerjaanAyah.trim() || undefined,
      penghasilanAyah: form.penghasilanAyah.trim() ? Number(form.penghasilanAyah) : undefined,
      hpAyah: form.hpAyah.trim() || undefined,
      nkkAyah: ayahSatuKk ? (form.nkk.trim() || undefined) : (form.nkkAyah.trim() || undefined),
      namaIbu: form.namaIbu.trim() || undefined,
      nikIbu: form.nikIbu.trim() || undefined,
      pekerjaanIbu: form.pekerjaanIbu.trim() || undefined,
      penghasilanIbu: form.penghasilanIbu.trim() ? Number(form.penghasilanIbu) : undefined,
      hpIbu: form.hpIbu.trim() || undefined,
      nkkIbu: ibuSatuKk ? (form.nkk.trim() || undefined) : (form.nkkIbu.trim() || undefined),
      listrikPerBulan: form.listrikPerBulan.trim() ? Number(form.listrikPerBulan) : undefined,
    };
    if (editing) {
      updateStudent(editing.id, payload);
    } else {
      addStudent(payload);
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 tracking-tight">
            Database Siswa
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {canEdit
              ? 'Kelola data induk siswa, kombinasi program, impor massal CSV/Excel, dan kalkulasi SPP otomatis.'
              : 'Tampilan baca-saja database siswa untuk memverifikasi program dan estimasi SPP bulanan.'}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {canEdit && (
            <button
              type="button"
              onClick={() => {
                downloadStudentTemplate();
                showToast('Template Excel import siswa berhasil diunduh.');
              }}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Download Template
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              exportStudentsCsv(filtered, data.users);
              showToast(`Mengekspor ${filtered.length} data siswa ke Excel.`);
            }}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <FileDown className="w-3.5 h-3.5" />
            Export Excel
          </button>
          {canEdit && (
            <>
              {canCrudMurid ? (
                <>
                  <button
                    type="button"
                    onClick={() => setImportOpen(true)}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-emerald-700 bg-white border border-emerald-700/40 rounded-lg hover:bg-emerald-50 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Import Data Siswa
                  </button>
                  <button
                    type="button"
                    onClick={openAdd}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Tambah Siswa
                  </button>
                </>
              ) : null}
            </>
          )}
        </div>
      </div>

      {/* Ringkasan Tarif Program */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200 border border-slate-200 rounded-xl overflow-hidden">
        {PROGRAM_LIST.map((p) => {
          const matchingFees = data.feeItems.filter(
            (f) => f.aktif && f.kategori === 'bulanan' && f.targetMode === 'program' && f.targetProgram === p.id,
          );
          const baseTarif = matchingFees.reduce((sum, f) => sum + f.nominalDefault, 0) || p.tarif;
          const hasTier = matchingFees.some((f) => f.tierOverrides.length > 0);
          const fromMaster = matchingFees.length > 0;
          return (
            <div key={p.id} className="bg-white px-4 py-3.5">
              <p className="text-xs font-medium text-slate-600">{p.nama}</p>
              <p className="mt-1 font-mono text-base font-semibold text-slate-900 tabular-nums">
                {formatRupiah(baseTarif)}
                <span className="text-[11px] font-normal text-slate-400">/bln</span>
              </p>
              <p className="text-[10px] text-slate-400 mt-0.5">
                {hasTier
                  ? 'Tarif berjenjang per tingkat'
                  : fromMaster
                    ? `${matchingFees.length} komponen aktif`
                    : 'Tarif default program (belum ada komponen biaya)'}
              </p>
            </div>
          );
        })}
      </div>

      {/* Filter & Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap w-full lg:w-auto">
            <div className="relative flex-1 min-w-[210px] lg:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari nama, NIS, NKK, NIK, kelas, atau wali..."
                className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-emerald-800"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'all' | 'aktif' | 'cuti' | 'lulus')
              }
              aria-label="Filter status siswa"
              className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-emerald-800"
            >
              <option value="all">Semua Status</option>
              <option value="aktif">Aktif</option>
              <option value="cuti">Cuti</option>
              <option value="lulus">Lulus</option>
            </select>
          </div>

          <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg overflow-x-auto max-w-full">
            <button
              type="button"
              onClick={() => setProgramFilter('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                programFilter === 'all'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Semua ({data.students.length})
            </button>
            {PROGRAM_LIST.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setProgramFilter(p.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  programFilter === p.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {p.singkat}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            title="Tidak ada santri yang sesuai"
            description="Coba ubah kata kunci pencarian atau pilih filter program yang berbeda."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500">
                  <th className="py-3 px-5">Santri / NIS</th>
                  <th className="py-3 px-4">Kelas & Asrama</th>
                  <th className="py-3 px-4">Wali Murid</th>
                  <th className="py-3 px-4">Program Diikuti</th>
                  <th className="py-3 px-4 text-right">Diskon</th>
                  <th className="py-3 px-4 text-right">SPP / Bulan</th>
                  {canEdit && <th className="py-3 px-5 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {studentPagination.paginatedItems.map((st) => {
                  const spp = calculateStudentMonthlyFees(st, data.feeItems, data.classrooms);
                  const tierLabel = spp.rincian.find((r) => r.isTierOverride)?.tierLabel;
                  const wali = userMap.get(st.waliId);
                  const crossNkk = isCrossNkkLink(st, wali);
                  const sameNkk =
                    !crossNkk &&
                    Boolean(st.nkk && wali?.nkk) &&
                    normalizeIdentityNumber(st.nkk) === normalizeIdentityNumber(wali?.nkk);
                  return (
                    <tr key={st.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <p className="font-semibold text-slate-900">
                          {st.nama}
                          {st.status !== 'aktif' && (
                            <span className="ml-2 text-[11px] font-normal text-amber-800">
                              ({st.status === 'cuti' ? 'Cuti' : 'Lulus'})
                            </span>
                          )}
                        </p>
                        <p className="font-mono text-[11px] text-slate-500 tabular-nums mt-0.5">
                          {st.nis} · {st.jenisKelamin === 'L' ? 'Putra' : 'Putri'}
                          {st.nkk ? ` · NKK ${st.nkk}` : ''}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <p className="text-slate-800">{st.kelas}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {st.asrama ?? 'Non-Asrama'}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-slate-700">
                        <p className="font-medium text-slate-800">{wali?.nama ?? '-'}</p>
                        {crossNkk ? (
                          <p className="text-[10px] font-medium text-amber-800 mt-0.5">
                            Lintas NKK (Admin)
                          </p>
                        ) : sameNkk ? (
                          <p className="text-[10px] text-emerald-800 mt-0.5">
                            Sesuai NKK Keluarga
                          </p>
                        ) : null}
                      </td>
                      <td className="py-3.5 px-4 min-w-[200px]">
                        <ProgramListText programs={st.programs} />
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                        {st.diskonSpp > 0 ? (
                          <div>
                            <p className="text-emerald-800">-{formatRupiah(st.diskonSpp)}</p>
                            {st.alasanDiskon && (
                              <p className="font-sans text-[10px] text-slate-400">
                                {st.alasanDiskon}
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <p className="font-mono font-semibold text-slate-900 tabular-nums">
                          {formatRupiah(spp.total)}
                        </p>
                        {tierLabel && (
                          <p className="text-[10px] text-slate-400 mt-0.5">
                            Tarif {tierLabel}
                          </p>
                        )}
                      </td>
                      {canEdit && (
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEdit(st)}
                              aria-label={`Ubah ${st.nama}`}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-900 hover:bg-emerald-50 transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleting(st)}
                              aria-label={`Hapus ${st.nama}`}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-red-700 hover:bg-red-50 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <TablePagination
          page={studentPagination.page}
          pageSize={studentPagination.pageSize}
          totalItems={studentPagination.totalItems}
          totalPages={studentPagination.totalPages}
          startIndex={studentPagination.startIndex}
          endIndex={studentPagination.endIndex}
          onPageChange={studentPagination.setPage}
          onPageSizeChange={studentPagination.setPageSize}
          itemLabel="santri"
        />
      </section>

      {/* Modal Tambah/Edit Santri */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Ubah Data Santri & Program' : 'Tambah Santri Baru'}
        subtitle="Pilih kombinasi program untuk menghitung nominal SPP bulanan secara otomatis."
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Tab Switcher */}
          <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg border border-slate-200">
            {([
              { id: 'siswa', label: 'Data Siswa' },
              { id: 'ayah', label: 'Data Ayah' },
              { id: 'ibu', label: 'Data Ibu' },
            ] as { id: StudentFormTab; label: string }[]).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setFormTab(t.id)}
                className={`flex-1 px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  formTab === t.id
                    ? 'bg-white text-emerald-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {formTab === 'siswa' && (
          <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nomor Induk (NIS)
              </label>
              <input
                type="text"
                required
                value={form.nis}
                onChange={(e) => setForm({ ...form, nis: e.target.value })}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nama Lengkap Santri
              </label>
              <input
                type="text"
                required
                value={form.nama}
                onChange={(e) => setForm({ ...form, nama: e.target.value })}
                placeholder="Contoh: Muhammad Rayyan"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Kelas / Rombel
              </label>
              <SearchableSelect
                required
                value={form.kelas}
                onChange={(val) => setForm({ ...form, kelas: val })}
                placeholder="Pilih kelas..."
                searchPlaceholder="Cari nama kelas..."
                options={[
                  ...classOptions.map((kelas) => ({
                    value: kelas,
                    label: kelas,
                  })),
                  ...(form.kelas && !classOptions.includes(form.kelas)
                    ? [{ value: form.kelas, label: `${form.kelas} (Legacy)` }]
                    : []),
                ]}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Kamar Asrama (Opsional)
              </label>
              <input
                type="text"
                value={form.asrama}
                onChange={(e) => setForm({ ...form, asrama: e.target.value })}
                placeholder="Kosongkan jika non-asrama"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Jenis Kelamin
              </label>
              <select
                value={form.jenisKelamin}
                onChange={(e) =>
                  setForm({ ...form, jenisKelamin: e.target.value as 'L' | 'P' })
                }
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              >
                <option value="L">Laki-laki (Putra)</option>
                <option value="P">Perempuan (Putri)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                No. Kartu Keluarga (NKK)
              </label>
              <input
                type="text"
                value={form.nkk}
                onChange={(e) => handleNkkChange(e.target.value)}
                placeholder="16 digit NKK untuk tautkan wali otomatis"
                className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                NIK Siswa (Opsional)
              </label>
              <input
                type="text"
                value={form.nik}
                onChange={(e) => setForm({ ...form, nik: e.target.value })}
                placeholder="16 digit NIK siswa"
                className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Tempat Lahir
              </label>
              <input
                type="text"
                value={form.tempatLahir}
                onChange={(e) => setForm({ ...form, tempatLahir: e.target.value })}
                placeholder="Contoh: Malang"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Tahun Masuk
              </label>
              <input
                type="number"
                value={form.tahunMasuk}
                onChange={(e) => setForm({ ...form, tahunMasuk: e.target.value })}
                placeholder="Contoh: 2024"
                className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Alamat
              </label>
              <input
                type="text"
                value={form.alamat}
                onChange={(e) => setForm({ ...form, alamat: e.target.value })}
                placeholder="Alamat jalan / RT RW"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Desa / Kelurahan
              </label>
              <input
                type="text"
                value={form.desa}
                onChange={(e) => setForm({ ...form, desa: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Kecamatan
              </label>
              <input
                type="text"
                value={form.kecamatan}
                onChange={(e) => setForm({ ...form, kecamatan: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Kabupaten
              </label>
              <input
                type="text"
                value={form.kabupaten}
                onChange={(e) => setForm({ ...form, kabupaten: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
            <div className="sm:col-span-2">
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="block text-xs font-medium text-slate-700">
                  Wali Murid
                </label>
                {matchedWaliByNkk && form.waliId !== matchedWaliByNkk.id && (
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, waliId: matchedWaliByNkk.id })}
                    className="text-[11px] font-medium text-emerald-800 hover:underline"
                  >
                    Pakai Wali Sesuai NKK ({matchedWaliByNkk.nama})
                  </button>
                )}
              </div>
              <SearchableSelect
                required
                value={form.waliId}
                onChange={(val) => setForm({ ...form, waliId: val })}
                placeholder="Cari & pilih wali murid..."
                searchPlaceholder="Cari nama wali, NKK, NIK, atau email..."
                options={waliAccounts.map((w) => ({
                  value: w.id,
                  label: w.nama,
                  description: [
                    w.nkk ? `NKK ${w.nkk}` : null,
                    w.nik ? `NIK ${w.nik}` : null,
                    w.telepon || w.email,
                  ]
                    .filter(Boolean)
                    .join(' · '),
                  keywords: `${w.nama} ${w.nkk ?? ''} ${w.nik ?? ''} ${w.email} ${w.telepon}`,
                }))}
              />
              {matchedWaliByNkk && form.waliId === matchedWaliByNkk.id ? (
                <p className="mt-1 text-[11px] text-emerald-800">
                  Terhubung otomatis karena NKK sama dengan akun wali {matchedWaliByNkk.nama}.
                </p>
              ) : formIsCrossNkk ? (
                <p className="mt-1 text-[11px] text-amber-800">
                  Mode Lintas NKK (Ditambahkan Admin): NKK siswa berbeda dengan NKK wali terpilih.
                </p>
              ) : form.nkk.trim() ? (
                <p className="mt-1 text-[11px] text-slate-500">
                  Belum ada akun Wali dengan NKK ini. Anda dapat memilih wali lintas NKK di atas atau melengkapi NKK pada menu Akun Wali.
                </p>
              ) : null}
            </div>
          </div>

          {/* Pilihan Program */}
          <div className="pt-2">
            <label className="block text-xs font-medium text-slate-700 mb-2">
              Program yang Diikuti
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {PROGRAM_LIST.filter((p) => {
                const hasFee = data.feeItems.some(
                  (f) => f.aktif && f.kategori === 'bulanan' && f.targetProgram === p.id,
                );
                return hasFee;
              }).map((p) => {
                const checked = form.programs.includes(p.id);
                return (
                  <label
                    key={p.id}
                    className={`flex items-start gap-2.5 p-3 rounded-lg border cursor-pointer transition-colors ${
                      checked
                        ? 'border-emerald-700 bg-emerald-50/50'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleProgram(p.id)}
                      className="mt-0.5 accent-emerald-800"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900">
                          {p.nama}
                        </span>
                        <span className="font-mono text-[11px] text-slate-600 tabular-nums shrink-0">
                          {formatRupiah(p.tarif)}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">{p.jadwal}</p>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Diskon SPP */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Diskon / Beasiswa SPP (Rp)
              </label>
              <input
                type="number"
                min={0}
                step={25000}
                value={form.diskonSpp}
                onChange={(e) => setForm({ ...form, diskonSpp: Number(e.target.value) })}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Alasan Diskon (Opsional)
              </label>
              <input
                type="text"
                value={form.alasanDiskon}
                onChange={(e) => setForm({ ...form, alasanDiskon: e.target.value })}
                placeholder="Misal: Potongan Saudara Kandung"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
          </div>

          {/* Ringkasan Kalkulasi SPP Otomatis */}
          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1.5">
            <p className="font-semibold text-slate-800 mb-2">
              Kalkulasi SPP Otomatis per Bulan
            </p>
            {previewCalc.rincian.length === 0 ? (
              <p className="text-slate-500">Pilih minimal satu program di atas.</p>
            ) : (
              previewCalc.rincian.map((r) => (
                <div key={r.label} className="flex justify-between text-slate-600">
                  <span>{r.label}</span>
                  <span className="font-mono tabular-nums">{formatRupiah(r.nominal)}</span>
                </div>
              ))
            )}
            {previewCalc.diskon > 0 && (
              <div className="flex justify-between text-emerald-800">
                <span>Potongan Diskon Siswa</span>
                <span className="font-mono tabular-nums">
                  -{formatRupiah(previewCalc.diskon)}
                </span>
              </div>
            )}
            <div className="pt-2 mt-2 border-t border-slate-200 flex justify-between font-semibold text-slate-900">
              <span>Total Tagihan SPP Bulanan</span>
              <span className="font-mono text-sm tabular-nums">
                {formatRupiah(previewCalc.total)}
              </span>
            </div>
          </div>
          </>
          )}

          {/* Tab Data Ayah */}
          {formTab === 'ayah' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nama Ayah
                </label>
                <input
                  type="text"
                  value={form.namaBapak}
                  onChange={(e) => setForm({ ...form, namaBapak: e.target.value })}
                  placeholder="Nama lengkap ayah"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  NIK Ayah
                </label>
                <input
                  type="text"
                  value={form.nikBapak}
                  onChange={(e) =>
                    setForm({ ...form, nikBapak: e.target.value.replace(/\D/g, '').slice(0, 16) })
                  }
                  placeholder="16 digit NIK ayah"
                  maxLength={16}
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Pekerjaan Ayah
                </label>
                <input
                  type="text"
                  value={form.pekerjaanAyah}
                  onChange={(e) => setForm({ ...form, pekerjaanAyah: e.target.value })}
                  placeholder="Contoh: Petani / Wiraswasta"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Penghasilan Ayah per Bulan (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  step={100000}
                  value={form.penghasilanAyah}
                  onChange={(e) => setForm({ ...form, penghasilanAyah: e.target.value })}
                  placeholder="Contoh: 3000000"
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  No. HP Ayah
                </label>
                <input
                  type="text"
                  value={form.hpAyah}
                  onChange={(e) => setForm({ ...form, hpAyah: e.target.value })}
                  placeholder="0812-xxxx-xxxx"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={ayahSatuKk}
                    onChange={(e) => setAyahSatuKk(e.target.checked)}
                    className="accent-emerald-800"
                  />
                  <span className="text-xs font-medium text-slate-700">
                    Ayah satu KK dengan siswa (NKK otomatis sama dengan NKK siswa)
                  </span>
                </label>
              </div>
              {!ayahSatuKk && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    NKK Ayah (16 digit)
                  </label>
                  <input
                    type="text"
                    value={form.nkkAyah}
                    onChange={(e) =>
                      setForm({ ...form, nkkAyah: e.target.value.replace(/\D/g, '').slice(0, 16) })
                    }
                    placeholder="16 digit NKK ayah"
                    maxLength={16}
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                  />
                </div>
              )}
            </div>
          )}

          {/* Tab Data Ibu */}
          {formTab === 'ibu' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nama Ibu
                </label>
                <input
                  type="text"
                  value={form.namaIbu}
                  onChange={(e) => setForm({ ...form, namaIbu: e.target.value })}
                  placeholder="Nama lengkap ibu"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  NIK Ibu
                </label>
                <input
                  type="text"
                  value={form.nikIbu}
                  onChange={(e) =>
                    setForm({ ...form, nikIbu: e.target.value.replace(/\D/g, '').slice(0, 16) })
                  }
                  placeholder="16 digit NIK ibu"
                  maxLength={16}
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Pekerjaan Ibu
                </label>
                <input
                  type="text"
                  value={form.pekerjaanIbu}
                  onChange={(e) => setForm({ ...form, pekerjaanIbu: e.target.value })}
                  placeholder="Contoh: Ibu Rumah Tangga"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Penghasilan Ibu per Bulan (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  step={100000}
                  value={form.penghasilanIbu}
                  onChange={(e) => setForm({ ...form, penghasilanIbu: e.target.value })}
                  placeholder="Contoh: 1500000"
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  No. HP Ibu
                </label>
                <input
                  type="text"
                  value={form.hpIbu}
                  onChange={(e) => setForm({ ...form, hpIbu: e.target.value })}
                  placeholder="0812-xxxx-xxxx"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={ibuSatuKk}
                    onChange={(e) => setIbuSatuKk(e.target.checked)}
                    className="accent-emerald-800"
                  />
                  <span className="text-xs font-medium text-slate-700">
                    Ibu satu KK dengan siswa (NKK otomatis sama dengan NKK siswa)
                  </span>
                </label>
              </div>
              {!ibuSatuKk && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    NKK Ibu (16 digit)
                  </label>
                  <input
                    type="text"
                    value={form.nkkIbu}
                    onChange={(e) =>
                      setForm({ ...form, nkkIbu: e.target.value.replace(/\D/g, '').slice(0, 16) })
                    }
                    placeholder="16 digit NKK ibu"
                    maxLength={16}
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                  />
                </div>
              )}
            </div>
          )}

          {/* Listrik per Bulan (semua tab) */}
          {formTab === 'siswa' && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Listrik per Bulan (Rp)
              </label>
              <input
                type="number"
                min={0}
                step={50000}
                value={form.listrikPerBulan}
                onChange={(e) => setForm({ ...form, listrikPerBulan: e.target.value })}
                placeholder="Contoh: 200000"
                className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950"
            >
              {editing ? 'Simpan Perubahan' : 'Simpan Santri'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && deleteStudent(deleting.id)}
        title="Hapus Data Santri?"
        description={`Menghapus "${deleting?.nama}" juga akan menghapus riwayat tagihan, progres, dan absensi yang terkait.`}
        confirmLabel="Hapus Permanen"
      />

      <ImportStudentsModal open={importOpen} onClose={() => setImportOpen(false)} />
    </div>
  );
};
