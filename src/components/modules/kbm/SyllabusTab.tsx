import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Circle,
  Clock,
  Download,
  FileSpreadsheet,
  Pencil,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { SyllabusItem, SyllabusStatus, isAdminRole } from '../../../types';
import {
  downloadSyllabusTemplateExcel,
  exportSyllabusExcel,
  parseSyllabusExcelFile,
  ParsedSyllabusRow,
} from '../../../utils/excelTools';
import { getTodayIso } from '../../../utils/format';
import { ConfirmDialog, EmptyState, Modal } from '../../ui/Primitives';
import { TablePagination, usePagination } from '../../ui/Pagination';
import SearchableSelect from '../../ui/SearchableSelect';

interface Props {
  targetKelasOverride?: string;
}

export const SyllabusTab: React.FC<Props> = ({ targetKelasOverride }) => {
  const {
    data,
    currentUser,
    addSyllabus,
    updateSyllabus,
    deleteSyllabus,
    importSyllabus,
    showToast,
  } = useApp();
  const canEdit = isAdminRole(currentUser?.role) || currentUser?.role === 'guru';

  const subjectMap = useMemo(
    () => new Map(data.subjects.map((s) => [s.id, s])),
    [data.subjects],
  );

  const classes = useMemo(() => {
    const set = new Set<string>();
    data.students
      .filter((s) => s.programs.includes('formal'))
      .forEach((s) => set.add(s.kelas));
    data.syllabus.forEach((sy) => set.add(sy.kelas));
    return Array.from(set).sort();
  }, [data.students, data.syllabus]);

  const semesterDefault = `${data.reportSettings.semesterAktif} ${data.reportSettings.tahunAjaran}`;

  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [kelasFilter, setKelasFilter] = useState<string>(
    targetKelasOverride || 'all',
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SyllabusItem | null>(null);
  const [deleting, setDeleting] = useState<SyllabusItem | null>(null);

  // Upload Excel state
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importFileName, setImportFileName] = useState('');
  const [importRows, setImportRows] = useState<ParsedSyllabusRow[]>([]);
  const [importError, setImportError] = useState<string | null>(null);

  const [form, setForm] = useState<Omit<SyllabusItem, 'id'>>({
    subjectId: data.subjects[0]?.id ?? '',
    kelas: targetKelasOverride || '8A SMP',
    semester: semesterDefault,
    pertemuanKe: 1,
    judulTopik: '',
    indikator: '',
    estimasiJp: 4,
    status: 'belum',
  });

  const activeKelasFilter = targetKelasOverride || kelasFilter;

  const filtered = useMemo(() => {
    return data.syllabus
      .filter((sy) => {
        if (subjectFilter !== 'all' && sy.subjectId !== subjectFilter) return false;
        if (activeKelasFilter !== 'all' && sy.kelas !== activeKelasFilter) return false;
        return true;
      })
      .sort((a, b) => a.pertemuanKe - b.pertemuanKe);
  }, [data.syllabus, subjectFilter, activeKelasFilter]);

  const syllabusPagination = usePagination(filtered, {
    initialPageSize: 10,
    resetKey: `${subjectFilter}|${activeKelasFilter}`,
  });

  const progressStats = useMemo(() => {
    const total = filtered.length;
    const selesai = filtered.filter((s) => s.status === 'selesai').length;
    const berjalan = filtered.filter((s) => s.status === 'berjalan').length;
    const pct = total > 0 ? Math.round((selesai / total) * 100) : 0;
    return { total, selesai, berjalan, pct };
  }, [filtered]);

  const openAdd = () => {
    setEditing(null);
    setForm({
      subjectId: subjectFilter !== 'all' ? subjectFilter : (data.subjects[0]?.id ?? ''),
      kelas: activeKelasFilter !== 'all' ? activeKelasFilter : (classes[0] ?? '8A SMP'),
      semester: semesterDefault,
      pertemuanKe: filtered.length + 1,
      judulTopik: '',
      indikator: '',
      estimasiJp: 4,
      status: 'belum',
    });
    setModalOpen(true);
  };

  const openEdit = (item: SyllabusItem) => {
    setEditing(item);
    setForm({
      subjectId: item.subjectId,
      kelas: item.kelas,
      semester: item.semester,
      pertemuanKe: item.pertemuanKe,
      judulTopik: item.judulTopik,
      indikator: item.indikator,
      estimasiJp: item.estimasiJp,
      status: item.status,
      tanggalSelesai: item.tanggalSelesai,
    });
    setModalOpen(true);
  };

  const cycleStatus = (item: SyllabusItem) => {
    if (!canEdit) return;
    const order: SyllabusStatus[] = ['belum', 'berjalan', 'selesai'];
    const next = order[(order.indexOf(item.status) + 1) % order.length];
    updateSyllabus(item.id, {
      status: next,
      tanggalSelesai: next === 'selesai' ? getTodayIso() : undefined,
    });
  };

  const handlePickExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportError(null);
    setImportFileName(file.name);
    try {
      const parsed = await parseSyllabusExcelFile(file, data.subjects, semesterDefault);
      if (parsed.length === 0) {
        setImportError('File Excel tidak memiliki baris data silabus.');
      }
      setImportRows(parsed);
    } catch {
      setImportRows([]);
      setImportError('Gagal membaca file. Pastikan menggunakan template .xlsx yang valid.');
    }
  };

  const validImportRows = useMemo(
    () => importRows.filter((r) => r.valid),
    [importRows],
  );

  const handleConfirmImport = () => {
    if (validImportRows.length === 0) return;
    importSyllabus(
      validImportRows.map((r) => ({
        subjectId: r.subjectId,
        kelas: r.kelas,
        semester: r.semester,
        pertemuanKe: r.pertemuanKe,
        judulTopik: r.judulTopik,
        indikator: r.indikator,
        estimasiJp: r.estimasiJp,
        status: r.status,
        tanggalSelesai: r.status === 'selesai' ? getTodayIso() : undefined,
      })),
    );
    setImportOpen(false);
    setImportRows([]);
    setImportFileName('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="min-w-[200px]">
            <SearchableSelect
              value={subjectFilter}
              onChange={setSubjectFilter}
              placeholder="Semua Mata Pelajaran"
              searchPlaceholder="Cari mata pelajaran..."
              className="py-1.5"
              options={[
                { value: 'all', label: 'Semua Mata Pelajaran' },
                ...data.subjects.map((sb) => ({
                  value: sb.id,
                  label: sb.nama,
                  description: sb.kode,
                  keywords: `${sb.nama} ${sb.kode}`,
                })),
              ]}
            />
          </div>

          {!targetKelasOverride && (
            <div className="min-w-[160px]">
              <SearchableSelect
                value={kelasFilter}
                onChange={setKelasFilter}
                placeholder="Semua Kelas"
                searchPlaceholder="Cari kelas..."
                className="py-1.5"
                options={[
                  { value: 'all', label: 'Semua Kelas' },
                  ...classes.map((k) => ({
                    value: k,
                    label: `Kelas ${k}`,
                    keywords: k,
                  })),
                ]}
              />
            </div>
          )}
        </div>

        {canEdit && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                downloadSyllabusTemplateExcel(data.subjects, semesterDefault);
                showToast('Template Excel silabus berhasil diunduh.');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Template Excel
            </button>
            <button
              type="button"
              onClick={() => {
                setImportRows([]);
                setImportFileName('');
                setImportError(null);
                setImportOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-emerald-900 bg-white border border-emerald-700/40 rounded-lg hover:bg-emerald-50 whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              Upload Excel
            </button>
            <button
              type="button"
              onClick={() => {
                exportSyllabusExcel(filtered, data.subjects);
                showToast('Data silabus berhasil diexport ke Excel.');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Export
            </button>
            <button
              type="button"
              onClick={openAdd}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950 whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah Topik
            </button>
          </div>
        )}
      </div>

      {/* Bar Ketuntasan Silabus */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-semibold text-slate-900">Ketuntasan Materi Silabus</span>
            <span className="font-mono font-semibold text-emerald-900 tabular-nums">
              {progressStats.pct}%
            </span>
          </div>
          <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-emerald-800 rounded-full transition-[width] duration-300"
              style={{ width: `${progressStats.pct}%` }}
            />
          </div>
        </div>
        <div className="text-xs text-slate-500 shrink-0 tabular-nums">
          <span className="font-mono text-slate-900 font-semibold">
            {progressStats.selesai}
          </span>{' '}
          selesai ·{' '}
          <span className="font-mono text-amber-800 font-semibold">
            {progressStats.berjalan}
          </span>{' '}
          berjalan ·{' '}
          <span className="font-mono text-slate-700 font-semibold">
            {progressStats.total}
          </span>{' '}
          topik
        </div>
      </div>

      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState
            title="Belum ada topik silabus"
            description="Tambahkan bab atau upload file Excel silabus untuk memantau progres pembelajaran."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500">
                  <th className="py-3 px-5">Bab / Topik</th>
                  <th className="py-3 px-4">Mapel & Kelas</th>
                  <th className="py-3 px-4 text-right">Estimasi</th>
                  <th className="py-3 px-4">Status</th>
                  {canEdit && <th className="py-3 px-5 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {syllabusPagination.paginatedItems.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-5 min-w-[260px]">
                      <p className="font-semibold text-slate-900">
                        <span className="font-mono text-slate-400 mr-1.5">
                          {String(item.pertemuanKe).padStart(2, '0')}.
                        </span>
                        {item.judulTopik}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                        {item.indikator}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <p className="text-slate-800 font-medium">
                        {subjectMap.get(item.subjectId)?.nama ?? '-'}
                      </p>
                      <p className="text-[11px] text-slate-500">Kelas {item.kelas}</p>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {item.estimasiJp} JP
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => cycleStatus(item)}
                        disabled={!canEdit}
                        title={canEdit ? 'Klik untuk mengubah status' : undefined}
                        className="inline-flex items-center gap-1.5 font-medium disabled:cursor-default"
                      >
                        {item.status === 'selesai' ? (
                          <span className="inline-flex items-center gap-1.5 text-emerald-800">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Selesai
                          </span>
                        ) : item.status === 'berjalan' ? (
                          <span className="inline-flex items-center gap-1.5 text-amber-800">
                            <Clock className="w-3.5 h-3.5" />
                            Berjalan
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-slate-500">
                            <Circle className="w-3.5 h-3.5" />
                            Belum Dimulai
                          </span>
                        )}
                      </button>
                    </td>
                    {canEdit && (
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(item)}
                            aria-label="Ubah topik"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-900 hover:bg-emerald-50"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleting(item)}
                            aria-label="Hapus topik"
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
        )}
        <TablePagination
          page={syllabusPagination.page}
          pageSize={syllabusPagination.pageSize}
          totalItems={syllabusPagination.totalItems}
          totalPages={syllabusPagination.totalPages}
          startIndex={syllabusPagination.startIndex}
          endIndex={syllabusPagination.endIndex}
          onPageChange={syllabusPagination.setPage}
          onPageSizeChange={syllabusPagination.setPageSize}
          itemLabel="topik"
        />
      </section>

      {/* Modal Tambah/Edit Silabus */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Ubah Topik Silabus' : 'Tambah Topik Silabus'}
        size="md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (editing) {
              updateSyllabus(editing.id, form);
            } else {
              addSyllabus(form);
            }
            setModalOpen(false);
          }}
          className="space-y-4 text-xs"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Mata Pelajaran
              </label>
              <SearchableSelect
                required
                value={form.subjectId}
                onChange={(val) => setForm({ ...form, subjectId: val })}
                placeholder="Pilih mata pelajaran..."
                searchPlaceholder="Cari mapel..."
                options={data.subjects.map((sb) => ({
                  value: sb.id,
                  label: sb.nama,
                  description: sb.kode,
                  keywords: `${sb.nama} ${sb.kode}`,
                }))}
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Kelas</label>
              <input
                type="text"
                required
                value={form.kelas}
                onChange={(e) => setForm({ ...form, kelas: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Bab / Urutan</label>
              <input
                type="number"
                min={1}
                required
                value={form.pertemuanKe}
                onChange={(e) =>
                  setForm({ ...form, pertemuanKe: Number(e.target.value) })
                }
                className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Estimasi JP</label>
              <input
                type="number"
                min={1}
                required
                value={form.estimasiJp}
                onChange={(e) =>
                  setForm({ ...form, estimasiJp: Number(e.target.value) })
                }
                className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm({ ...form, status: e.target.value as SyllabusStatus })
                }
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              >
                <option value="belum">Belum Dimulai</option>
                <option value="berjalan">Berjalan</option>
                <option value="selesai">Selesai</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">Judul Topik / Bab</label>
            <input
              type="text"
              required
              value={form.judulTopik}
              onChange={(e) => setForm({ ...form, judulTopik: e.target.value })}
              placeholder="Contoh: Teorema Pythagoras"
              className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
            />
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Indikator Capaian
            </label>
            <textarea
              rows={2}
              value={form.indikator}
              onChange={(e) => setForm({ ...form, indikator: e.target.value })}
              placeholder="Tujuan pembelajaran yang diharapkan..."
              className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950"
            >
              Simpan Topik
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Upload Excel Silabus */}
      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Upload Excel Silabus Mata Pelajaran"
        subtitle="Pratinjau dan validasi topik silabus sebelum disimpan ke sistem."
        size="xl"
      >
        <div className="space-y-4 text-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border border-dashed border-slate-300 bg-slate-50/70">
            <div className="flex items-center gap-3 min-w-0">
              <FileSpreadsheet className="w-5 h-5 text-emerald-800 shrink-0" />
              <div className="min-w-0">
                <p className="font-medium text-slate-900 truncate">
                  {importFileName || 'Pilih file Excel silabus (.xlsx, .xls, .csv)'}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Kolom: Kode_Mapel, Kelas, Semester, Pertemuan_Ke, Judul_Topik, Indikator, Estimasi_JP, Status.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() =>
                  downloadSyllabusTemplateExcel(data.subjects, semesterDefault)
                }
                className="px-3 py-1.5 font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
              >
                Unduh Template
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-3 py-1.5 font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950 whitespace-nowrap"
              >
                Pilih File
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handlePickExcel}
                className="hidden"
              />
            </div>
          </div>

          {importError && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{importError}</span>
            </div>
          )}

          {importRows.length > 0 && (
            <div className="space-y-2.5">
              <div className="text-[11px] text-slate-600">
                Terbaca <strong className="font-mono text-slate-900">{importRows.length}</strong> baris ·{' '}
                <strong className="font-mono text-emerald-800">{validImportRows.length}</strong> valid ·{' '}
                <strong className="font-mono text-red-700">
                  {importRows.length - validImportRows.length}
                </strong>{' '}
                perlu diperbaiki
              </div>
              <div className="max-h-72 overflow-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left border-collapse text-[11px]">
                  <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="py-2 px-3">Baris</th>
                      <th className="py-2 px-3">Mapel</th>
                      <th className="py-2 px-3">Kelas</th>
                      <th className="py-2 px-3">Bab & Topik</th>
                      <th className="py-2 px-3 text-right">JP</th>
                      <th className="py-2 px-3">Validasi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {importRows.map((row) => (
                      <tr
                        key={row.rowNumber}
                        className={row.valid ? '' : 'bg-red-50/40'}
                      >
                        <td className="py-2 px-3 font-mono text-slate-500">
                          {row.rowNumber}
                        </td>
                        <td className="py-2 px-3 text-slate-800 whitespace-nowrap">
                          {row.subjectLabel}
                        </td>
                        <td className="py-2 px-3 text-slate-700 whitespace-nowrap">
                          {row.kelas || '-'}
                        </td>
                        <td className="py-2 px-3 font-medium text-slate-900">
                          {row.pertemuanKe}. {row.judulTopik || '-'}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-700">
                          {row.estimasiJp}
                        </td>
                        <td className="py-2 px-3">
                          {row.valid ? (
                            <span className="inline-flex items-center gap-1 text-emerald-800 font-medium">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Siap
                            </span>
                          ) : (
                            <span className="text-red-700 leading-snug">
                              {row.errors.join('; ')}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setImportOpen(false)}
              className="px-4 py-2 font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              Tutup
            </button>
            <button
              type="button"
              disabled={validImportRows.length === 0}
              onClick={handleConfirmImport}
              className="px-4 py-2 font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Import {validImportRows.length} Topik Valid
            </button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && deleteSyllabus(deleting.id)}
        title="Hapus Topik Silabus?"
        description={`Topik "${deleting?.judulTopik}" akan dihapus permanen.`}
        confirmLabel="Hapus"
      />
    </div>
  );
};
