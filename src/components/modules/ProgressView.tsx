import React, { useEffect, useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  AcademicProgress,
  BacaPredikat,
  BacaProgress,
  HafalanKategori,
  HafalanPredikat,
  HafalanProgress,
} from '../../types';
import { formatTanggal, getNilaiPredikat, getTodayIso } from '../../utils/format';
import { ConfirmDialog, EmptyState, Modal } from '../ui/Primitives';
import { TahfidzPanel } from './TahfidzPanel';
import { TablePagination, usePagination } from '../ui/Pagination';
import SearchableSelect from '../ui/SearchableSelect';

type ProgressTab = 'akademik' | 'hafalan' | 'baca';

export const ProgressView: React.FC = () => {
  const {
    data,
    currentUser,
    waliChildren,
    selectedChildId,
    addAcademic,
    updateAcademic,
    deleteAcademic,
    addHafalan,
    updateHafalan,
    deleteHafalan,
    addBaca,
    updateBaca,
    deleteBaca,
  } = useApp();

  if (!currentUser) return null;
  const role = currentUser.role;
  const isWali = role === 'wali';

  const allowedTabs: ProgressTab[] = useMemo(() => {
    if (role === 'guru') return ['akademik'];
    if (role === 'ustadz') return ['hafalan', 'baca'];
    return ['akademik', 'hafalan', 'baca'];
  }, [role]);

  const [tab, setTab] = useState<ProgressTab>(allowedTabs[0]);
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!allowedTabs.includes(tab)) {
      setTab(allowedTabs[0]);
    }
  }, [allowedTabs, tab]);

  const studentMap = useMemo(
    () => new Map(data.students.map((s) => [s.id, s])),
    [data.students],
  );

  // Scoped students for input dropdowns
  const formalStudents = useMemo(
    () => data.students.filter((s) => s.programs.includes('formal')),
    [data.students],
  );
  const quranStudents = useMemo(
    () =>
      data.students.filter(
        (s) => s.programs.includes('tahfidz') || s.programs.includes('pesantren'),
      ),
    [data.students],
  );

  // Filter visibility for Wali Murid
  const allowedStudentIds = useMemo(() => {
    if (!isWali) return null;
    if (selectedChildId !== 'all') return new Set([selectedChildId]);
    return new Set(waliChildren.map((c) => c.id));
  }, [isWali, selectedChildId, waliChildren]);

  const q = query.trim().toLowerCase();

  const academicRows = useMemo(
    () =>
      data.academicProgress.filter((row) => {
        if (allowedStudentIds && !allowedStudentIds.has(row.studentId)) return false;
        if (!q) return true;
        const nama = studentMap.get(row.studentId)?.nama ?? '';
        return (
          nama.toLowerCase().includes(q) ||
          row.mapel.toLowerCase().includes(q) ||
          row.catatan.toLowerCase().includes(q)
        );
      }),
    [data.academicProgress, allowedStudentIds, q, studentMap],
  );

  const hafalanRows = useMemo(
    () =>
      data.hafalanProgress.filter((row) => {
        if (allowedStudentIds && !allowedStudentIds.has(row.studentId)) return false;
        if (!q) return true;
        const nama = studentMap.get(row.studentId)?.nama ?? '';
        return (
          nama.toLowerCase().includes(q) ||
          row.surah.toLowerCase().includes(q) ||
          row.catatan.toLowerCase().includes(q)
        );
      }),
    [data.hafalanProgress, allowedStudentIds, q, studentMap],
  );

  const bacaRows = useMemo(
    () =>
      data.bacaProgress.filter((row) => {
        if (allowedStudentIds && !allowedStudentIds.has(row.studentId)) return false;
        if (!q) return true;
        const nama = studentMap.get(row.studentId)?.nama ?? '';
        return (
          nama.toLowerCase().includes(q) ||
          row.level.toLowerCase().includes(q) ||
          row.halaman.toLowerCase().includes(q)
        );
      }),
    [data.bacaProgress, allowedStudentIds, q, studentMap],
  );

  const academicPagination = usePagination(academicRows, {
    initialPageSize: 10,
    resetKey: `${query}|${selectedChildId}|akademik`,
  });

  const bacaPagination = usePagination(bacaRows, {
    initialPageSize: 10,
    resetKey: `${query}|${selectedChildId}|baca`,
  });

  // Modal state per tab
  const [akModal, setAkModal] = useState(false);
  const [editAk, setEditAk] = useState<AcademicProgress | null>(null);
  const [akForm, setAkForm] = useState({
    studentId: formalStudents[0]?.id ?? '',
    mapel: 'Matematika',
    nilai: 85,
    semester: 'Ganjil 2026/2027',
    tanggal: getTodayIso(),
    catatan: '',
  });

  const [hfModal, setHfModal] = useState(false);
  const [editHf, setEditHf] = useState<HafalanProgress | null>(null);
  const [hfForm, setHfForm] = useState<{
    studentId: string;
    juz: number;
    surah: string;
    ayat: string;
    kategori: HafalanKategori;
    predikat: HafalanPredikat;
    tanggal: string;
    catatan: string;
  }>({
    studentId: quranStudents[0]?.id ?? '',
    juz: 30,
    surah: 'An-Naba’',
    ayat: '1–20',
    kategori: 'Ziyadah',
    predikat: 'Jayyid Jiddan',
    tanggal: getTodayIso(),
    catatan: '',
  });

  const [bcModal, setBcModal] = useState(false);
  const [editBc, setEditBc] = useState<BacaProgress | null>(null);
  const [bcForm, setBcForm] = useState<{
    studentId: string;
    level: string;
    halaman: string;
    predikat: BacaPredikat;
    tanggal: string;
    catatan: string;
  }>({
    studentId: quranStudents[0]?.id ?? '',
    level: 'Tahsin Al-Qur’an',
    halaman: 'QS. Al-Baqarah: 1–20',
    predikat: 'Baik',
    tanggal: getTodayIso(),
    catatan: '',
  });

  const [confirmDelete, setConfirmDelete] = useState<{
    type: ProgressTab;
    id: string;
    label: string;
  } | null>(null);

  const canEditCurrentTab =
    role === 'admin' ||
    (role === 'guru' && tab === 'akademik') ||
    (role === 'ustadz' && (tab === 'hafalan' || tab === 'baca'));

  const openAddCurrent = () => {
    if (tab === 'akademik') {
      setEditAk(null);
      setAkForm({
        studentId: formalStudents[0]?.id ?? data.students[0]?.id ?? '',
        mapel: 'Matematika',
        nilai: 85,
        semester: 'Ganjil 2026/2027',
        tanggal: getTodayIso(),
        catatan: '',
      });
      setAkModal(true);
    } else if (tab === 'hafalan') {
      setEditHf(null);
      setHfForm({
        studentId: quranStudents[0]?.id ?? data.students[0]?.id ?? '',
        juz: 30,
        surah: '',
        ayat: '',
        kategori: 'Ziyadah',
        predikat: 'Jayyid Jiddan',
        tanggal: getTodayIso(),
        catatan: '',
      });
      setHfModal(true);
    } else {
      setEditBc(null);
      setBcForm({
        studentId: quranStudents[0]?.id ?? data.students[0]?.id ?? '',
        level: 'Tahsin Al-Qur’an',
        halaman: '',
        predikat: 'Baik',
        tanggal: getTodayIso(),
        catatan: '',
      });
      setBcModal(true);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 tracking-tight">
            {role === 'guru'
              ? 'Progres Akademik Siswa'
              : role === 'ustadz'
                ? 'Progres Hafalan & Membaca Al-Qur’an'
                : role === 'wali'
                  ? 'Laporan Progres Perkembangan Anak'
                  : 'Progres Perkembangan Santri'}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {isWali
              ? 'Rekap nilai akademik, setoran hafalan, dan evaluasi membaca Al-Qur’an (baca-saja).'
              : 'Catat dan pantau perkembangan belajar santri secara berkala.'}
          </p>
        </div>
        {canEditCurrentTab && tab !== 'hafalan' && (
          <button
            type="button"
            onClick={openAddCurrent}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            {tab === 'akademik' ? 'Input Nilai Akademik' : 'Catat Progres Baca'}
          </button>
        )}
      </div>

      {/* Tabs + Search */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg overflow-x-auto max-w-full">
            {allowedTabs.includes('akademik') && (
              <button
                type="button"
                onClick={() => setTab('akademik')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  tab === 'akademik'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Akademik ({academicRows.length})
              </button>
            )}
            {allowedTabs.includes('hafalan') && (
              <button
                type="button"
                onClick={() => setTab('hafalan')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  tab === 'hafalan'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Hafalan Qur’an ({hafalanRows.length})
              </button>
            )}
            {allowedTabs.includes('baca') && (
              <button
                type="button"
                onClick={() => setTab('baca')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  tab === 'baca'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Membaca / Tahsin ({bacaRows.length})
              </button>
            )}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari santri, surah, atau mapel..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-emerald-800"
            />
          </div>
        </div>

        {/* Akademik Table */}
        {tab === 'akademik' &&
          (academicRows.length === 0 ? (
            <EmptyState
              title="Belum ada catatan nilai akademik"
              description="Nilai mata pelajaran sekolah formal akan tampil di sini."
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500">
                    <th className="py-3 px-5">Siswa</th>
                    <th className="py-3 px-4">Mata Pelajaran</th>
                    <th className="py-3 px-4 text-right">Nilai</th>
                    <th className="py-3 px-4">Predikat</th>
                    <th className="py-3 px-4">Tanggal</th>
                    <th className="py-3 px-4">Catatan Guru</th>
                    {canEditCurrentTab && <th className="py-3 px-5 text-right">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {academicPagination.paginatedItems.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-5 font-semibold text-slate-900 whitespace-nowrap">
                        {studentMap.get(row.studentId)?.nama ?? '-'}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-slate-700">
                        <p>{row.mapel}</p>
                        <p className="text-[11px] text-slate-400">{row.semester}</p>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {row.nilai}
                      </td>
                      <td className="py-3.5 px-4 text-slate-700 whitespace-nowrap">
                        {getNilaiPredikat(row.nilai)}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-500 tabular-nums whitespace-nowrap">
                        {formatTanggal(row.tanggal)}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 max-w-xs">
                        {row.catatan || '-'}
                      </td>
                      {canEditCurrentTab && (
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditAk(row);
                                setAkForm({
                                  studentId: row.studentId,
                                  mapel: row.mapel,
                                  nilai: row.nilai,
                                  semester: row.semester,
                                  tanggal: row.tanggal,
                                  catatan: row.catatan,
                                });
                                setAkModal(true);
                              }}
                              aria-label="Ubah nilai"
                              className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-900 hover:bg-emerald-50"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmDelete({
                                  type: 'akademik',
                                  id: row.id,
                                  label: `${row.mapel} (${studentMap.get(row.studentId)?.nama ?? ''})`,
                                })
                              }
                              aria-label="Hapus nilai"
                              className="p-1.5 rounded-lg text-slate-500 hover:text-red-700 hover:bg-red-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
                </table>
              </div>
              <TablePagination
                page={academicPagination.page}
                pageSize={academicPagination.pageSize}
                totalItems={academicPagination.totalItems}
                totalPages={academicPagination.totalPages}
                startIndex={academicPagination.startIndex}
                endIndex={academicPagination.endIndex}
                onPageChange={academicPagination.setPage}
                onPageSizeChange={academicPagination.setPageSize}
                itemLabel="nilai"
              />
            </>
          ))}

        {/* Hafalan 30 Juz & ACC Ustadz */}
        {tab === 'hafalan' && <TahfidzPanel searchQuery={query} />}

        {/* Membaca Qur'an Table */}
        {tab === 'baca' &&
          (bacaRows.length === 0 ? (
            <EmptyState
              title="Belum ada evaluasi membaca Al-Qur’an"
              description="Progres Iqro dan Tahsin santri akan muncul di sini."
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500">
                    <th className="py-3 px-5">Santri</th>
                    <th className="py-3 px-4">Jilid / Level</th>
                    <th className="py-3 px-4">Halaman / Ayat</th>
                    <th className="py-3 px-4">Evaluasi</th>
                    <th className="py-3 px-4">Tanggal</th>
                    <th className="py-3 px-4">Catatan</th>
                    {canEditCurrentTab && <th className="py-3 px-5 text-right">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {bacaPagination.paginatedItems.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-5 font-semibold text-slate-900 whitespace-nowrap">
                        {studentMap.get(row.studentId)?.nama ?? '-'}
                      </td>
                      <td className="py-3.5 px-4 text-slate-800 whitespace-nowrap">
                        {row.level}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                        {row.halaman}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap font-medium text-emerald-900">
                        {row.predikat}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-500 tabular-nums whitespace-nowrap">
                        {formatTanggal(row.tanggal)}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 max-w-xs">
                        {row.catatan || '-'}
                      </td>
                      {canEditCurrentTab && (
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditBc(row);
                                setBcForm({
                                  studentId: row.studentId,
                                  level: row.level,
                                  halaman: row.halaman,
                                  predikat: row.predikat,
                                  tanggal: row.tanggal,
                                  catatan: row.catatan,
                                });
                                setBcModal(true);
                              }}
                              aria-label="Ubah evaluasi"
                              className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-900 hover:bg-emerald-50"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmDelete({
                                  type: 'baca',
                                  id: row.id,
                                  label: `${row.level} (${studentMap.get(row.studentId)?.nama ?? ''})`,
                                })
                              }
                              aria-label="Hapus evaluasi"
                              className="p-1.5 rounded-lg text-slate-500 hover:text-red-700 hover:bg-red-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
                </table>
              </div>
              <TablePagination
                page={bacaPagination.page}
                pageSize={bacaPagination.pageSize}
                totalItems={bacaPagination.totalItems}
                totalPages={bacaPagination.totalPages}
                startIndex={bacaPagination.startIndex}
                endIndex={bacaPagination.endIndex}
                onPageChange={bacaPagination.setPage}
                onPageSizeChange={bacaPagination.setPageSize}
                itemLabel="evaluasi"
              />
            </>
          ))}
      </section>

      {/* Modal Akademik */}
      <Modal
        open={akModal}
        onClose={() => setAkModal(false)}
        title={editAk ? 'Ubah Nilai Akademik' : 'Input Nilai Akademik'}
        size="md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (editAk) {
              updateAcademic(editAk.id, akForm);
            } else {
              addAcademic(akForm);
            }
            setAkModal(false);
          }}
          className="space-y-4 text-xs"
        >
          <div>
            <label className="block font-medium text-slate-700 mb-1">Siswa Formal</label>
            <SearchableSelect
              required
              value={akForm.studentId}
              onChange={(val) => setAkForm({ ...akForm, studentId: val })}
              placeholder="Pilih siswa..."
              searchPlaceholder="Cari nama siswa, NIS, atau kelas..."
              options={formalStudents.map((s) => ({
                value: s.id,
                label: s.nama,
                description: `NIS ${s.nis} · Kelas ${s.kelas}`,
                keywords: `${s.nama} ${s.nis} ${s.kelas}`,
              }))}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Mata Pelajaran</label>
              <input
                type="text"
                required
                value={akForm.mapel}
                onChange={(e) => setAkForm({ ...akForm, mapel: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Nilai (0–100)</label>
              <input
                type="number"
                required
                min={0}
                max={100}
                value={akForm.nilai}
                onChange={(e) => setAkForm({ ...akForm, nilai: Number(e.target.value) })}
                className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Semester</label>
              <input
                type="text"
                required
                value={akForm.semester}
                onChange={(e) => setAkForm({ ...akForm, semester: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Tanggal</label>
              <input
                type="date"
                required
                value={akForm.tanggal}
                onChange={(e) => setAkForm({ ...akForm, tanggal: e.target.value })}
                className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Catatan Guru</label>
            <textarea
              rows={3}
              value={akForm.catatan}
              onChange={(e) => setAkForm({ ...akForm, catatan: e.target.value })}
              placeholder="Evaluasi singkat perkembangan belajar..."
              className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAkModal(false)}
              className="px-4 py-2 font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950"
            >
              Simpan Nilai
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Hafalan */}
      <Modal
        open={hfModal}
        onClose={() => setHfModal(false)}
        title={editHf ? 'Ubah Setoran Hafalan' : 'Catat Setoran Hafalan Qur’an'}
        size="md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (editHf) {
              updateHafalan(editHf.id, hfForm);
            } else {
              addHafalan(hfForm);
            }
            setHfModal(false);
          }}
          className="space-y-4 text-xs"
        >
          <div>
            <label className="block font-medium text-slate-700 mb-1">Santri</label>
            <SearchableSelect
              required
              value={hfForm.studentId}
              onChange={(val) => setHfForm({ ...hfForm, studentId: val })}
              placeholder="Pilih santri..."
              searchPlaceholder="Cari nama santri, NIS, atau kelas..."
              options={quranStudents.map((s) => ({
                value: s.id,
                label: s.nama,
                description: `NIS ${s.nis} · Kelas ${s.kelas}`,
                keywords: `${s.nama} ${s.nis} ${s.kelas}`,
              }))}
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Juz</label>
              <input
                type="number"
                required
                min={1}
                max={30}
                value={hfForm.juz}
                onChange={(e) => setHfForm({ ...hfForm, juz: Number(e.target.value) })}
                className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Surah</label>
              <input
                type="text"
                required
                value={hfForm.surah}
                onChange={(e) => setHfForm({ ...hfForm, surah: e.target.value })}
                placeholder="Al-Mulk"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Ayat</label>
              <input
                type="text"
                required
                value={hfForm.ayat}
                onChange={(e) => setHfForm({ ...hfForm, ayat: e.target.value })}
                placeholder="1–15"
                className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Kategori</label>
              <select
                value={hfForm.kategori}
                onChange={(e) =>
                  setHfForm({ ...hfForm, kategori: e.target.value as HafalanKategori })
                }
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              >
                <option value="Ziyadah">Ziyadah</option>
                <option value="Murojaah">Murojaah</option>
                <option value="Tasmi’">Tasmi’</option>
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Predikat</label>
              <select
                value={hfForm.predikat}
                onChange={(e) =>
                  setHfForm({ ...hfForm, predikat: e.target.value as HafalanPredikat })
                }
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              >
                <option value="Mumtaz">Mumtaz</option>
                <option value="Jayyid Jiddan">Jayyid Jiddan</option>
                <option value="Jayyid">Jayyid</option>
                <option value="Perlu Pengulangan">Perlu Pengulangan</option>
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Tanggal</label>
              <input
                type="date"
                required
                value={hfForm.tanggal}
                onChange={(e) => setHfForm({ ...hfForm, tanggal: e.target.value })}
                className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Catatan Musyrif</label>
            <textarea
              rows={3}
              value={hfForm.catatan}
              onChange={(e) => setHfForm({ ...hfForm, catatan: e.target.value })}
              placeholder="Catatan kelancaran, tajwid, atau target setoran berikutnya..."
              className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setHfModal(false)}
              className="px-4 py-2 font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950"
            >
              Simpan Setoran
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Membaca Qur'an */}
      <Modal
        open={bcModal}
        onClose={() => setBcModal(false)}
        title={editBc ? 'Ubah Progres Membaca' : 'Catat Progres Membaca / Tahsin'}
        size="md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (editBc) {
              updateBaca(editBc.id, bcForm);
            } else {
              addBaca(bcForm);
            }
            setBcModal(false);
          }}
          className="space-y-4 text-xs"
        >
          <div>
            <label className="block font-medium text-slate-700 mb-1">Santri</label>
            <SearchableSelect
              required
              value={bcForm.studentId}
              onChange={(val) => setBcForm({ ...bcForm, studentId: val })}
              placeholder="Pilih santri..."
              searchPlaceholder="Cari nama santri, NIS, atau kelas..."
              options={quranStudents.map((s) => ({
                value: s.id,
                label: s.nama,
                description: `NIS ${s.nis} · Kelas ${s.kelas}`,
                keywords: `${s.nama} ${s.nis} ${s.kelas}`,
              }))}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Level / Jilid</label>
              <input
                type="text"
                required
                value={bcForm.level}
                onChange={(e) => setBcForm({ ...bcForm, level: e.target.value })}
                placeholder="Iqro 5 / Tahsin Al-Qur’an"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Halaman / Ayat</label>
              <input
                type="text"
                required
                value={bcForm.halaman}
                onChange={(e) => setBcForm({ ...bcForm, halaman: e.target.value })}
                placeholder="Hal. 12–15"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Evaluasi Tajwid</label>
              <select
                value={bcForm.predikat}
                onChange={(e) =>
                  setBcForm({ ...bcForm, predikat: e.target.value as BacaPredikat })
                }
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              >
                <option value="Sangat Baik">Sangat Baik</option>
                <option value="Baik">Baik</option>
                <option value="Cukup">Cukup</option>
                <option value="Perlu Bimbingan">Perlu Bimbingan</option>
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Tanggal</label>
              <input
                type="date"
                required
                value={bcForm.tanggal}
                onChange={(e) => setBcForm({ ...bcForm, tanggal: e.target.value })}
                className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Catatan</label>
            <textarea
              rows={3}
              value={bcForm.catatan}
              onChange={(e) => setBcForm({ ...bcForm, catatan: e.target.value })}
              placeholder="Evaluasi makhraj, mad, ghunnah..."
              className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setBcModal(false)}
              className="px-4 py-2 font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950"
            >
              Simpan Evaluasi
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        onConfirm={() => {
          if (!confirmDelete) return;
          if (confirmDelete.type === 'akademik') deleteAcademic(confirmDelete.id);
          if (confirmDelete.type === 'hafalan') deleteHafalan(confirmDelete.id);
          if (confirmDelete.type === 'baca') deleteBaca(confirmDelete.id);
        }}
        title="Hapus Catatan Progres?"
        description={`Catatan "${confirmDelete?.label}" akan dihapus permanen.`}
        confirmLabel="Hapus"
      />
    </div>
  );
};
