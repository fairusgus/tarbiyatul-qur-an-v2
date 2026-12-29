import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Layers,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Classroom, EDUCATION_LEVELS, EducationLevel } from '../../types';
import {
  PARALEL_LETTERS,
  formatClassroomName,
  getDefaultTingkatForJenjang,
  getParalelRange,
  getTingkatRangeForJenjang,
  sortClassrooms,
} from '../../utils/classrooms';
import { ConfirmDialog, EmptyState, Modal } from '../ui/Primitives';
import { TablePagination, usePagination } from '../ui/Pagination';

export const ClassroomsView: React.FC = () => {
  const {
    data,
    addClassroom,
    generateClassrooms,
    updateClassroom,
    deleteClassroom,
  } = useApp();

  const [query, setQuery] = useState('');
  const [jenjangFilter, setJenjangFilter] = useState<'all' | EducationLevel>('all');
  const [tingkatFilter, setTingkatFilter] = useState<string>('all');

  const activeYear = data.reportSettings.tahunAjaran;

  const teacherMap = useMemo(
    () => new Map(data.teachers.map((t) => [t.id, t])),
    [data.teachers],
  );

  // Wali kelas aktif per nama kelas
  const homeroomByKelas = useMemo(() => {
    const map = new Map<string, string>();
    for (const hr of data.homerooms) {
      if (hr.tahunAjaran === activeYear) {
        const teacherName = teacherMap.get(hr.teacherId)?.nama;
        if (teacherName) map.set(hr.kelas.toLowerCase(), teacherName);
      }
    }
    return map;
  }, [data.homerooms, activeYear, teacherMap]);

  // Hitung siswa aktif per kelas
  const studentCountByKelas = useMemo(() => {
    const map = new Map<string, number>();
    for (const st of data.students) {
      if (st.status !== 'aktif') continue;
      const key = st.kelas.trim().toLowerCase();
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return map;
  }, [data.students]);

  const sortedAll = useMemo(() => sortClassrooms(data.classrooms), [data.classrooms]);

  // Tingkat unik yang tersedia untuk filter
  const availableTingkat = useMemo(() => {
    const set = new Set<number>();
    sortedAll.forEach((c) => {
      if (jenjangFilter === 'all' || c.jenjang === jenjangFilter) {
        set.add(c.tingkat);
      }
    });
    return Array.from(set).sort((a, b) => a - b);
  }, [sortedAll, jenjangFilter]);

  // Statistik KPI
  const stats = useMemo(() => {
    const totalRombel = sortedAll.length;
    const rombelAktif = sortedAll.filter((c) => c.aktif).length;
    const totalKapasitas = sortedAll
      .filter((c) => c.aktif)
      .reduce((acc, c) => acc + c.kapasitas, 0);
    const totalSiswa = sortedAll
      .filter((c) => c.aktif)
      .reduce((acc, c) => acc + (studentCountByKelas.get(c.nama.toLowerCase()) ?? 0), 0);
    const avgFill =
      totalKapasitas > 0 ? Math.round((totalSiswa / totalKapasitas) * 100) : 0;
    return { totalRombel, rombelAktif, totalKapasitas, totalSiswa, avgFill };
  }, [sortedAll, studentCountByKelas]);

  // Baris terfilter
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sortedAll.filter((c) => {
      if (jenjangFilter !== 'all' && c.jenjang !== jenjangFilter) return false;
      if (tingkatFilter !== 'all' && String(c.tingkat) !== tingkatFilter) return false;
      if (!q) return true;
      const wali = homeroomByKelas.get(c.nama.toLowerCase()) ?? '';
      return (
        c.nama.toLowerCase().includes(q) ||
        c.jenjang.toLowerCase().includes(q) ||
        (c.ruang ?? '').toLowerCase().includes(q) ||
        wali.toLowerCase().includes(q)
      );
    });
  }, [sortedAll, jenjangFilter, tingkatFilter, query, homeroomByKelas]);

  const classPagination = usePagination(filtered, {
    initialPageSize: 10,
    resetKey: `${query}|${jenjangFilter}|${tingkatFilter}`,
  });

  // Modal Tambah / Edit Satuan
  const [singleModalOpen, setSingleModalOpen] = useState(false);
  const [editing, setEditing] = useState<Classroom | null>(null);
  const [deleting, setDeleting] = useState<Classroom | null>(null);
  const [form, setForm] = useState<{
    jenjang: EducationLevel;
    tingkat: number;
    paralel: string;
    kapasitas: number;
    ruang: string;
    aktif: boolean;
  }>({
    jenjang: 'SMP',
    tingkat: 7,
    paralel: 'C',
    kapasitas: 30,
    ruang: 'R.7C',
    aktif: true,
  });

  const previewSingleName = formatClassroomName(
    form.tingkat,
    form.paralel || 'A',
    form.jenjang,
  );

  const singleDuplicateError = useMemo(() => {
    if (!form.paralel.trim()) return null;
    const dup = data.classrooms.find(
      (c) =>
        c.id !== editing?.id &&
        c.nama.trim().toLowerCase() === previewSingleName.toLowerCase(),
    );
    return dup ? `Rombel "${previewSingleName}" sudah terdaftar.` : null;
  }, [data.classrooms, editing, form.paralel, previewSingleName]);

  const openAddSingle = () => {
    setEditing(null);
    setForm({
      jenjang: 'SMP',
      tingkat: 7,
      paralel: 'C',
      kapasitas: 30,
      ruang: 'R.7C',
      aktif: true,
    });
    setSingleModalOpen(true);
  };

  const openEditSingle = (c: Classroom) => {
    setEditing(c);
    setForm({
      jenjang: c.jenjang,
      tingkat: c.tingkat,
      paralel: c.paralel,
      kapasitas: c.kapasitas,
      ruang: c.ruang ?? '',
      aktif: c.aktif,
    });
    setSingleModalOpen(true);
  };

  const handleSubmitSingle = (e: React.FormEvent) => {
    e.preventDefault();
    if (singleDuplicateError || !form.paralel.trim()) return;
    const paralel = form.paralel.trim().toUpperCase();
    const nama = formatClassroomName(form.tingkat, paralel, form.jenjang);
    const payload: Omit<Classroom, 'id'> = {
      jenjang: form.jenjang,
      tingkat: Number(form.tingkat),
      paralel,
      nama,
      kapasitas: Math.max(1, Number(form.kapasitas) || 30),
      ruang: form.ruang.trim() || undefined,
      aktif: form.aktif,
    };
    if (editing) {
      updateClassroom(editing.id, payload);
    } else {
      addClassroom(payload);
    }
    setSingleModalOpen(false);
  };

  // Modal Generator Rombel Massal (A–J)
  const [genOpen, setGenOpen] = useState(false);
  const [genForm, setGenForm] = useState<{
    jenjang: EducationLevel;
    tingkat: number;
    paralelAwal: string;
    paralelAkhir: string;
    kapasitas: number;
    ruangPrefix: string;
  }>({
    jenjang: 'SD',
    tingkat: 1,
    paralelAwal: 'A',
    paralelAkhir: 'J',
    kapasitas: 30,
    ruangPrefix: 'R.',
  });

  const genPreview = useMemo(() => {
    const letters = getParalelRange(genForm.paralelAwal, genForm.paralelAkhir);
    const existingSet = new Set(
      data.classrooms.map((c) => c.nama.trim().toLowerCase()),
    );
    const items = letters.map((letter) => {
      const nama = formatClassroomName(genForm.tingkat, letter, genForm.jenjang);
      return {
        nama,
        exists: existingSet.has(nama.toLowerCase()),
      };
    });
    const toCreate = items.filter((i) => !i.exists).length;
    const toSkip = items.filter((i) => i.exists).length;
    return { letters, items, toCreate, toSkip };
  }, [genForm, data.classrooms]);

  const openGenerator = () => {
    setGenForm({
      jenjang: 'SD',
      tingkat: 1,
      paralelAwal: 'A',
      paralelAkhir: 'J',
      kapasitas: 30,
      ruangPrefix: 'R.',
    });
    setGenOpen(true);
  };

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    if (genPreview.letters.length === 0) return;
    generateClassrooms({
      jenjang: genForm.jenjang,
      tingkat: Number(genForm.tingkat),
      paralelAwal: genForm.paralelAwal,
      paralelAkhir: genForm.paralelAkhir,
      kapasitas: Math.max(1, Number(genForm.kapasitas) || 30),
      ruangPrefix: genForm.ruangPrefix,
    });
    setGenOpen(false);
  };

  const singleTingkatBounds = getTingkatRangeForJenjang(form.jenjang);
  const genTingkatBounds = getTingkatRangeForJenjang(genForm.jenjang);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 tracking-tight">
            Master Kelas & Rombongan Belajar
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Atur struktur jenjang, tingkat, dan kelas paralel (A–J) secara terpusat sebagai acuan database siswa, wali kelas, dan jadwal pelajaran.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={openGenerator}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-emerald-900 bg-white border border-emerald-700/40 rounded-lg hover:bg-emerald-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Layers className="w-3.5 h-3.5" />
            Generator Rombel (A–J)
          </button>
          <button
            type="button"
            onClick={openAddSingle}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah Kelas
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-[11px] font-medium text-slate-500">Total Rombel</p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {stats.totalRombel}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Terdaftar di master</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-[11px] font-medium text-slate-500">Rombel Aktif</p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-emerald-900">
            {stats.rombelAktif}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Tampil di dropdown</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-[11px] font-medium text-slate-500">Total Kapasitas</p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {stats.totalKapasitas}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Daya tampung aktif</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-[11px] font-medium text-slate-500">Keterisian Siswa</p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {stats.avgFill}%
          </p>
          <p className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
            {stats.totalSiswa} / {stats.totalKapasitas} siswa
          </p>
        </div>
      </div>

      {/* Filter & Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px] sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari rombel, ruang, atau wali kelas..."
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-emerald-800"
              />
            </div>

            <select
              value={jenjangFilter}
              onChange={(e) => {
                setJenjangFilter(e.target.value as 'all' | EducationLevel);
                setTingkatFilter('all');
              }}
              aria-label="Filter jenjang"
              className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
            >
              <option value="all">Semua Jenjang</option>
              {EDUCATION_LEVELS.map((lv) => (
                <option key={lv} value={lv}>
                  {lv}
                </option>
              ))}
            </select>

            <select
              value={tingkatFilter}
              onChange={(e) => setTingkatFilter(e.target.value)}
              aria-label="Filter tingkat"
              className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
            >
              <option value="all">Semua Tingkat</option>
              {availableTingkat.map((t) => (
                <option key={t} value={String(t)}>
                  Kelas {t}
                </option>
              ))}
            </select>
          </div>

          <p className="text-xs text-slate-500 whitespace-nowrap">
            Menampilkan{' '}
            <span className="font-mono font-medium text-slate-900 tabular-nums">
              {filtered.length}
            </span>{' '}
            rombel · TA {activeYear}
          </p>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            title="Belum ada rombel yang sesuai"
            description="Gunakan tombol Generator Rombel (A–J) untuk membuat banyak kelas paralel sekaligus."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500">
                  <th className="py-3 px-5">Nama Rombel</th>
                  <th className="py-3 px-4">Jenjang & Tingkat</th>
                  <th className="py-3 px-4">Wali Kelas ({activeYear})</th>
                  <th className="py-3 px-4">Isi / Kapasitas</th>
                  <th className="py-3 px-4">Ruang</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {classPagination.paginatedItems.map((cls) => {
                  const count = studentCountByKelas.get(cls.nama.toLowerCase()) ?? 0;
                  const ratio =
                    cls.kapasitas > 0
                      ? Math.min(100, Math.round((count / cls.kapasitas) * 100))
                      : 0;
                  const overCapacity = count > cls.kapasitas;
                  const wali = homeroomByKelas.get(cls.nama.toLowerCase());
                  return (
                    <tr key={cls.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <p className="font-semibold text-slate-900">{cls.nama}</p>
                        <p className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                          Paralel {cls.paralel}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-slate-700">
                        {cls.jenjang} · Kelas{' '}
                        <span className="font-mono tabular-nums">{cls.tingkat}</span>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {wali ? (
                          <span className="text-slate-800">{wali}</span>
                        ) : (
                          <span className="text-slate-400">Belum ditetapkan</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 min-w-[160px]">
                        <div className="flex items-center justify-between gap-2 font-mono text-[11px] tabular-nums">
                          <span
                            className={
                              overCapacity
                                ? 'font-semibold text-red-700'
                                : 'font-medium text-slate-800'
                            }
                          >
                            {count} / {cls.kapasitas} siswa
                          </span>
                          <span className="text-slate-400">{ratio}%</span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              overCapacity
                                ? 'bg-red-600'
                                : ratio >= 85
                                  ? 'bg-amber-600'
                                  : 'bg-emerald-800'
                            }`}
                            style={{ width: `${ratio}%` }}
                          />
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-600 whitespace-nowrap">
                        {cls.ruang || '-'}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() =>
                            updateClassroom(cls.id, { aktif: !cls.aktif })
                          }
                          className={`text-xs font-medium hover:underline ${
                            cls.aktif ? 'text-emerald-800' : 'text-slate-400'
                          }`}
                        >
                          {cls.aktif ? 'Aktif' : 'Nonaktif'}
                        </button>
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditSingle(cls)}
                            aria-label={`Ubah kelas ${cls.nama}`}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-900 hover:bg-emerald-50"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleting(cls)}
                            aria-label={`Hapus kelas ${cls.nama}`}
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
        )}
        <TablePagination
          page={classPagination.page}
          pageSize={classPagination.pageSize}
          totalItems={classPagination.totalItems}
          totalPages={classPagination.totalPages}
          startIndex={classPagination.startIndex}
          endIndex={classPagination.endIndex}
          onPageChange={classPagination.setPage}
          onPageSizeChange={classPagination.setPageSize}
          itemLabel="rombel"
        />
      </section>

      {/* Modal Generator Rombel Massal (A–J) */}
      <Modal
        open={genOpen}
        onClose={() => setGenOpen(false)}
        title="Generator Rombel Massal (A–J)"
        subtitle="Buat banyak kelas paralel sekaligus dalam sekali klik. Rombel yang sudah ada otomatis dilewati."
        size="md"
      >
        <form onSubmit={handleGenerate} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Jenjang</label>
              <select
                value={genForm.jenjang}
                onChange={(e) => {
                  const jenjang = e.target.value as EducationLevel;
                  setGenForm({
                    ...genForm,
                    jenjang,
                    tingkat: getDefaultTingkatForJenjang(jenjang),
                  });
                }}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              >
                {EDUCATION_LEVELS.map((lv) => (
                  <option key={lv} value={lv}>
                    {lv}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Tingkat / Kelas ({genTingkatBounds.min}–{genTingkatBounds.max})
              </label>
              <input
                type="number"
                required
                min={1}
                max={12}
                value={genForm.tingkat}
                onChange={(e) =>
                  setGenForm({ ...genForm, tingkat: Number(e.target.value) })
                }
                className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Paralel Awal
              </label>
              <select
                value={genForm.paralelAwal}
                onChange={(e) =>
                  setGenForm({ ...genForm, paralelAwal: e.target.value })
                }
                className="w-full px-3 py-2 font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              >
                {PARALEL_LETTERS.map((letter) => (
                  <option key={letter} value={letter}>
                    {letter}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Paralel Akhir
              </label>
              <select
                value={genForm.paralelAkhir}
                onChange={(e) =>
                  setGenForm({ ...genForm, paralelAkhir: e.target.value })
                }
                className="w-full px-3 py-2 font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              >
                {PARALEL_LETTERS.map((letter) => (
                  <option key={letter} value={letter}>
                    {letter}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Kapasitas per Kelas
              </label>
              <input
                type="number"
                required
                min={1}
                max={100}
                value={genForm.kapasitas}
                onChange={(e) =>
                  setGenForm({ ...genForm, kapasitas: Number(e.target.value) })
                }
                className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Prefix Ruang (Opsional)
              </label>
              <input
                type="text"
                value={genForm.ruangPrefix}
                onChange={(e) =>
                  setGenForm({ ...genForm, ruangPrefix: e.target.value })
                }
                placeholder="Mis: R. atau Gd.A-"
                className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
          </div>

          {genPreview.letters.length === 0 ? (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Paralel akhir harus sama atau setelah paralel awal (contoh: A sampai J).
              </span>
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold text-slate-900">
                  Pratinjau ({genPreview.toCreate} baru · {genPreview.toSkip} sudah ada)
                </p>
                <span className="font-mono text-[11px] text-slate-500">
                  {genForm.ruangPrefix || 'R.'}
                  {genForm.tingkat}
                  {genPreview.letters[0]} …
                </span>
              </div>
              <p className="text-[11px] text-slate-700 leading-relaxed">
                {genPreview.items.map((item, idx) => (
                  <span key={item.nama}>
                    <span
                      className={
                        item.exists
                          ? 'text-slate-400 line-through'
                          : 'font-medium text-emerald-900'
                      }
                    >
                      {item.nama}
                    </span>
                    {idx < genPreview.items.length - 1 ? ', ' : ''}
                  </span>
                ))}
              </p>
              {genPreview.toSkip > 0 && (
                <p className="text-[11px] text-slate-500">
                  Rombel yang dicoret sudah terdaftar dan akan dilewati otomatis.
                </p>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setGenOpen(false)}
              className="px-4 py-2 font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={genPreview.toCreate === 0}
              className="inline-flex items-center gap-1.5 px-4 py-2 font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Buat {genPreview.toCreate} Rombel
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Tambah / Edit Satuan */}
      <Modal
        open={singleModalOpen}
        onClose={() => setSingleModalOpen(false)}
        title={editing ? 'Ubah Data Kelas' : 'Tambah Kelas Baru'}
        subtitle="Jika nama rombel diubah, data siswa, wali kelas, dan jadwal ikut diperbarui otomatis."
        size="md"
      >
        <form onSubmit={handleSubmitSingle} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Jenjang</label>
              <select
                value={form.jenjang}
                onChange={(e) => {
                  const jenjang = e.target.value as EducationLevel;
                  const nextTingkat = editing
                    ? form.tingkat
                    : getDefaultTingkatForJenjang(jenjang);
                  setForm({
                    ...form,
                    jenjang,
                    tingkat: nextTingkat,
                  });
                }}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              >
                {EDUCATION_LEVELS.map((lv) => (
                  <option key={lv} value={lv}>
                    {lv}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Tingkat ({singleTingkatBounds.min}–{singleTingkatBounds.max})
              </label>
              <input
                type="number"
                required
                min={1}
                max={12}
                value={form.tingkat}
                onChange={(e) =>
                  setForm({ ...form, tingkat: Number(e.target.value) })
                }
                className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Paralel (A–J)
              </label>
              <input
                type="text"
                required
                maxLength={6}
                value={form.paralel}
                onChange={(e) =>
                  setForm({ ...form, paralel: e.target.value.toUpperCase() })
                }
                placeholder="A"
                className="w-full px-3 py-2 font-mono uppercase border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
          </div>

          <div className="px-3.5 py-2.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between">
            <span className="text-slate-500">Nama Rombel Otomatis</span>
            <span className="font-semibold text-slate-900">{previewSingleName}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Kapasitas
              </label>
              <input
                type="number"
                required
                min={1}
                max={100}
                value={form.kapasitas}
                onChange={(e) =>
                  setForm({ ...form, kapasitas: Number(e.target.value) })
                }
                className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Ruang (Opsional)
              </label>
              <input
                type="text"
                value={form.ruang}
                onChange={(e) => setForm({ ...form, ruang: e.target.value })}
                placeholder="R.7A"
                className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Status</label>
              <select
                value={form.aktif ? 'aktif' : 'nonaktif'}
                onChange={(e) =>
                  setForm({ ...form, aktif: e.target.value === 'aktif' })
                }
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              >
                <option value="aktif">Aktif</option>
                <option value="nonaktif">Nonaktif</option>
              </select>
            </div>
          </div>

          {singleDuplicateError && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{singleDuplicateError}</span>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setSingleModalOpen(false)}
              className="px-4 py-2 font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={Boolean(singleDuplicateError)}
              className="px-4 py-2 font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {editing ? 'Simpan Perubahan' : 'Simpan Kelas'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && deleteClassroom(deleting.id)}
        title="Hapus Kelas dari Master?"
        description={`Rombel "${deleting?.nama}" akan dihapus dari master kelas. Data siswa, nilai, dan jadwal yang sudah ada tetap aman tersimpan.`}
        confirmLabel="Hapus Kelas"
      />
    </div>
  );
};
