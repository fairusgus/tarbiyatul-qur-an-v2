import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardEdit,
  Eye,
  EyeOff,
  Plus,
  Printer,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import {
  ASSESSMENT_TYPE_LABEL,
  Assessment,
  AssessmentType,
  isAdminRole,
} from '../../../types';
import { formatTanggal, getTodayIso } from '../../../utils/format';
import { buildStudentReport } from '../../../utils/reportCalc';
import { ConfirmDialog, EmptyState, Modal } from '../../ui/Primitives';
import { TablePagination, usePagination } from '../../ui/Pagination';
import SearchableSelect from '../../ui/SearchableSelect';

interface AssessmentTabProps {
  targetStudentIds?: Set<string>;
  targetKelasSet?: Set<string>;
}

export const AssessmentsTab: React.FC<AssessmentTabProps> = ({
  targetStudentIds,
  targetKelasSet,
}) => {
  const {
    data,
    currentUser,
    addAssessment,
    updateAssessment,
    deleteAssessment,
    saveAssessmentScores,
  } = useApp();
  const isWali = currentUser?.role === 'wali';
  const canEdit = isAdminRole(currentUser?.role) || currentUser?.role === 'guru';

  const subjectMap = useMemo(
    () => new Map(data.subjects.map((s) => [s.id, s])),
    [data.subjects],
  );
  const formalClasses = useMemo(() => {
    const set = new Set<string>();
    data.students
      .filter((s) => s.programs.includes('formal'))
      .forEach((s) => set.add(s.kelas));
    return Array.from(set).sort();
  }, [data.students]);

  const [typeFilter, setTypeFilter] = useState<'all' | AssessmentType>('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [deleting, setDeleting] = useState<Assessment | null>(null);
  const [scoringAs, setScoringAs] = useState<Assessment | null>(null);
  const [scoreDraft, setScoreDraft] = useState<Record<string, string>>({});

  const [form, setForm] = useState<{
    subjectId: string;
    kelas: string;
    semester: string;
    tipe: AssessmentType;
    judul: string;
    tanggal: string;
    published: boolean;
  }>({
    subjectId: data.subjects[0]?.id ?? '',
    kelas: formalClasses[0] ?? '8A SMP',
    semester: `${data.reportSettings.semesterAktif} ${data.reportSettings.tahunAjaran}`,
    tipe: 'ulangan_harian',
    judul: '',
    tanggal: getTodayIso(),
    published: true,
  });

  const filtered = useMemo(() => {
    return data.assessments
      .filter((a) => {
        if (isWali && !a.published) return false;
        if (targetKelasSet && !targetKelasSet.has(a.kelas)) return false;
        if (typeFilter !== 'all' && a.tipe !== typeFilter) return false;
        return true;
      })
      .sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  }, [data.assessments, isWali, targetKelasSet, typeFilter]);

  const assessmentPagination = usePagination(filtered, {
    initialPageSize: 10,
    resetKey: `${typeFilter}`,
  });

  const openScoring = (a: Assessment) => {
    const classStudents = data.students.filter(
      (s) => s.programs.includes('formal') && s.kelas === a.kelas,
    );
    const next: Record<string, string> = {};
    for (const st of classStudents) {
      next[st.id] =
        typeof a.scores[st.id] === 'number' ? String(a.scores[st.id]) : '';
    }
    setScoreDraft(next);
    setScoringAs(a);
  };

  const handleSaveScores = () => {
    if (!scoringAs) return;
    const clean: Record<string, number> = {};
    for (const [sid, val] of Object.entries(scoreDraft)) {
      if (val.trim() !== '') {
        const num = Number(val);
        if (Number.isFinite(num)) {
          clean[sid] = Math.max(0, Math.min(100, num));
        }
      }
    }
    saveAssessmentScores(scoringAs.id, clean);
    setScoringAs(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg overflow-x-auto max-w-full">
          <button
            type="button"
            onClick={() => setTypeFilter('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
              typeFilter === 'all'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Semua
          </button>
          {(
            [
              ['ulangan_harian', 'UH'],
              ['pts', 'PTS'],
              ['pas', 'PAS'],
              ['pr', 'Tugas'],
              ['praktik', 'Praktik'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTypeFilter(key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                typeFilter === key
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {canEdit && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950 whitespace-nowrap self-start sm:self-auto"
          >
            <Plus className="w-3.5 h-3.5" />
            Buat Ulangan / Ujian
          </button>
        )}
      </div>

      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState
            title="Belum ada jadwal atau nilai ulangan/ujian"
            description="Buat ulangan harian, PTS, PAS, atau praktik untuk mengisi komponen nilai rapor otomatis."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500">
                  <th className="py-3 px-5">Judul & Jenis</th>
                  <th className="py-3 px-4">Mapel & Kelas</th>
                  <th className="py-3 px-4">Tanggal</th>
                  <th className="py-3 px-4 text-right">
                    {isWali ? 'Nilai Anak' : 'Peserta Dinilai'}
                  </th>
                  {canEdit && <th className="py-3 px-4">Visibilitas Wali</th>}
                  {canEdit && <th className="py-3 px-5 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {assessmentPagination.paginatedItems.map((a) => {
                  const sb = subjectMap.get(a.subjectId);
                  const kkm = sb?.kkm ?? data.reportSettings.kkmDefault;
                  const scoredCount = Object.keys(a.scores).length;
                  const childList = isWali
                    ? data.students.filter(
                        (s) =>
                          s.kelas === a.kelas &&
                          (!targetStudentIds || targetStudentIds.has(s.id)),
                      )
                    : [];

                  return (
                    <tr key={a.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <p className="font-semibold text-slate-900">{a.judul}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {ASSESSMENT_TYPE_LABEL[a.tipe]}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <p className="text-slate-800 font-medium">{sb?.nama ?? '-'}</p>
                        <p className="text-[11px] text-slate-500">
                          Kelas {a.kelas} · KKM {kkm}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-600 tabular-nums whitespace-nowrap">
                        {formatTanggal(a.tanggal)}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        {isWali ? (
                          <div className="space-y-0.5">
                            {childList.map((ch) => {
                              const val = a.scores[ch.id];
                              return (
                                <p key={ch.id} className="font-mono tabular-nums">
                                  <span className="font-sans text-slate-500 mr-1.5">
                                    {ch.nama.split(' ')[0]}:
                                  </span>
                                  {typeof val === 'number' ? (
                                    <span
                                      className={`font-semibold ${
                                        val >= kkm ? 'text-emerald-800' : 'text-red-700'
                                      }`}
                                    >
                                      {val}
                                    </span>
                                  ) : (
                                    <span className="text-slate-400">-</span>
                                  )}
                                </p>
                              );
                            })}
                          </div>
                        ) : (
                          <span className="font-mono font-medium text-slate-900 tabular-nums">
                            {scoredCount} siswa
                          </span>
                        )}
                      </td>
                      {canEdit && (
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() =>
                              updateAssessment(a.id, { published: !a.published })
                            }
                            className={`inline-flex items-center gap-1 font-medium ${
                              a.published ? 'text-emerald-800' : 'text-slate-500'
                            }`}
                          >
                            {a.published ? (
                              <>
                                <Eye className="w-3.5 h-3.5" />
                                Publik
                              </>
                            ) : (
                              <>
                                <EyeOff className="w-3.5 h-3.5" />
                                Draf
                              </>
                            )}
                          </button>
                        </td>
                      )}
                      {canEdit && (
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openScoring(a)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950"
                            >
                              <ClipboardEdit className="w-3.5 h-3.5" />
                              Input Nilai
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleting(a)}
                              aria-label="Hapus penilaian"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-red-700 hover:bg-red-50"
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
          page={assessmentPagination.page}
          pageSize={assessmentPagination.pageSize}
          totalItems={assessmentPagination.totalItems}
          totalPages={assessmentPagination.totalPages}
          startIndex={assessmentPagination.startIndex}
          endIndex={assessmentPagination.endIndex}
          onPageChange={assessmentPagination.setPage}
          onPageSizeChange={assessmentPagination.setPageSize}
          itemLabel="penilaian"
        />
      </section>

      {/* Modal Buat Ulangan / Ujian */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Buat Ulangan / Ujian Baru"
        size="md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addAssessment(form);
            setCreateOpen(false);
            setForm((prev) => ({ ...prev, judul: '' }));
          }}
          className="space-y-4 text-xs"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Jenis Penilaian
              </label>
              <select
                value={form.tipe}
                onChange={(e) =>
                  setForm({ ...form, tipe: e.target.value as AssessmentType })
                }
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              >
                {(Object.keys(ASSESSMENT_TYPE_LABEL) as AssessmentType[]).map((t) => (
                  <option key={t} value={t}>
                    {ASSESSMENT_TYPE_LABEL[t]} ({data.reportSettings.weights[t]}%)
                  </option>
                ))}
              </select>
            </div>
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
            <div>
              <label className="block font-medium text-slate-700 mb-1">Tanggal</label>
              <input
                type="date"
                required
                value={form.tanggal}
                onChange={(e) => setForm({ ...form, tanggal: e.target.value })}
                className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Judul Ulangan / Ujian
            </label>
            <input
              type="text"
              required
              value={form.judul}
              onChange={(e) => setForm({ ...form, judul: e.target.value })}
              placeholder="Contoh: UH 2 Relasi & Fungsi"
              className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
            />
          </div>

          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={form.published}
              onChange={(e) => setForm({ ...form, published: e.target.checked })}
              className="accent-emerald-800"
            />
            <span className="text-slate-700">Langsung dapat dilihat Wali Murid</span>
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-4 py-2 font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950"
            >
              Simpan
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Input Nilai Massal per Kelas */}
      <Modal
        open={Boolean(scoringAs)}
        onClose={() => setScoringAs(null)}
        title={`Input Nilai: ${scoringAs?.judul ?? ''}`}
        subtitle={
          scoringAs
            ? `${subjectMap.get(scoringAs.subjectId)?.nama ?? '-'} · Kelas ${scoringAs.kelas} · KKM ${subjectMap.get(scoringAs.subjectId)?.kkm ?? data.reportSettings.kkmDefault}`
            : ''
        }
        size="md"
      >
        {scoringAs && (
          <div className="space-y-4 text-xs">
            <div className="border border-slate-200 rounded-lg divide-y divide-slate-100">
              {data.students
                .filter(
                  (s) => s.programs.includes('formal') && s.kelas === scoringAs.kelas,
                )
                .map((st) => {
                  const kkm =
                    subjectMap.get(scoringAs.subjectId)?.kkm ??
                    data.reportSettings.kkmDefault;
                  const raw = scoreDraft[st.id] ?? '';
                  const num = raw === '' ? null : Number(raw);
                  return (
                    <div
                      key={st.id}
                      className="px-4 py-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 truncate">{st.nama}</p>
                        <p className="font-mono text-[10px] text-slate-500">{st.nis}</p>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        {num !== null && (
                          <span
                            className={`text-[11px] font-medium ${
                              num >= kkm ? 'text-emerald-800' : 'text-red-700'
                            }`}
                          >
                            {num >= kkm ? 'Tuntas' : 'Remedial'}
                          </span>
                        )}
                        <input
                          type="number"
                          min={0}
                          max={100}
                          placeholder="0–100"
                          value={raw}
                          onChange={(e) =>
                            setScoreDraft((prev) => ({
                              ...prev,
                              [st.id]: e.target.value,
                            }))
                          }
                          className="w-20 px-2.5 py-1.5 font-mono text-right border border-slate-200 rounded-md focus:outline-none focus:border-emerald-800"
                        />
                      </div>
                    </div>
                  );
                })}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setScoringAs(null)}
                className="px-4 py-2 font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleSaveScores}
                className="px-4 py-2 font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950"
              >
                Simpan Nilai
              </button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && deleteAssessment(deleting.id)}
        title="Hapus Ulangan / Ujian?"
        description={`Data "${deleting?.judul}" beserta seluruh nilai siswa di dalamnya akan dihapus.`}
        confirmLabel="Hapus"
      />
    </div>
  );
};

// ==========================================
// Komponen Laporan / Rapor Nilai Wali Murid
// ==========================================

export const ReportCardTab: React.FC<{
  allowedStudents: { id: string; nis: string; nama: string; kelas: string; waliId: string }[];
  defaultStudentId?: string;
}> = ({ allowedStudents, defaultStudentId }) => {
  const { data, currentUser } = useApp();
  const users = data?.users ?? [];
  const isWali = currentUser?.role === 'wali';

  const [selectedId, setSelectedId] = useState<string>(
    defaultStudentId && allowedStudents.some((s) => s.id === defaultStudentId)
      ? defaultStudentId
      : (allowedStudents[0]?.id ?? ''),
  );

  const activeStudent =
    allowedStudents.find((s) => s.id === selectedId) ?? allowedStudents[0];

  const userMap = useMemo(
    () => new Map(data.users.map((u) => [u.id, u])),
    [data.users],
  );

  const report = useMemo(() => {
    if (!activeStudent) return null;
    return buildStudentReport({
      studentId: activeStudent.id,
      kelas: activeStudent.kelas,
      subjects: data.subjects,
      assessments: data.assessments,
      homeworks: data.homeworks,
      settings: data.reportSettings,
      onlyPublished: isWali,
    });
  }, [activeStudent, data.subjects, data.assessments, data.homeworks, data.reportSettings, isWali]);

  const attendanceSummary = useMemo(() => {
    if (!activeStudent) return { hadir: 0, izin: 0, sakit: 0, alpa: 0 };
    const list = data.attendance.filter(
      (a) => a.studentId === activeStudent.id && a.sesi === 'formal',
    );
    return {
      hadir: list.filter((a) => a.status === 'hadir').length,
      izin: list.filter((a) => a.status === 'izin').length,
      sakit: list.filter((a) => a.status === 'sakit').length,
      alpa: list.filter((a) => a.status === 'alpa').length,
    };
  }, [activeStudent, data.attendance]);

  if (!activeStudent || !report) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl">
        <EmptyState
          title="Belum ada siswa formal yang dipilih"
          description="Pastikan siswa mengikuti program Sekolah Formal untuk melihat laporan rapor."
        />
      </div>
    );
  }

  const s = data.reportSettings;
  const w = s.weights;
  const wali = userMap.get(activeStudent.waliId);

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <label className="text-xs text-slate-500 whitespace-nowrap">
            Pilih Siswa:
          </label>
          <div className="min-w-[240px]">
            <SearchableSelect
              value={activeStudent.id}
              onChange={setSelectedId}
              placeholder="Pilih siswa..."
              searchPlaceholder="Cari nama siswa, NIS, atau kelas..."
              className="py-1.5"
              options={allowedStudents.map((st) => ({
                value: st.id,
                label: st.nama,
                description: `NIS ${st.nis} · Kelas ${st.kelas}`,
                keywords: `${st.nama} ${st.nis} ${st.kelas}`,
              }))}
            />
          </div>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950 whitespace-nowrap self-start sm:self-auto"
        >
          <Printer className="w-3.5 h-3.5" />
          Cetak / Simpan PDF Rapor
        </button>
      </div>

      {/* Dokumen Rapor Siap Cetak */}
      <article className="print-area bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
        <div className="border-b border-slate-200 pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="flex items-center gap-3">
            <img
              src="/logo.png"
              alt="Logo Yayasan Tarbiyatul Quran"
              className="w-14 h-14 rounded-full object-contain shrink-0 drop-shadow-xs"
            />
            <div>
              <p className="text-xs font-semibold text-emerald-800 tracking-wide uppercase">
                Laporan Hasil Belajar Siswa (Rapor)
              </p>
              <h3 className="text-xl font-bold text-slate-900 mt-0.5">
                {s.namaSekolah}
              </h3>
              <p className="text-[11px] text-slate-500">Yayasan Tarbiyatul Quran Kepanjen</p>
            </div>
          </div>
          <div className="text-xs text-slate-600 sm:text-right shrink-0">
            <p>
              Semester <strong className="text-slate-900">{s.semesterAktif}</strong> · Tahun
              Ajaran <span className="font-mono font-semibold">{s.tahunAjaran}</span>
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Bobot: PR {w.pr}% · UH {w.ulangan_harian}% · PTS {w.pts}% · PAS {w.pas}%
              {w.praktik > 0 ? ` · Praktik ${w.praktik}%` : ''}
            </p>
          </div>
        </div>

        {/* Identitas Siswa */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
          <div>
            <p className="text-slate-500">Nama Siswa</p>
            <p className="font-semibold text-slate-900 mt-0.5">{activeStudent.nama}</p>
          </div>
          <div>
            <p className="text-slate-500">NIS</p>
            <p className="font-mono font-semibold text-slate-900 mt-0.5 tabular-nums">
              {activeStudent.nis}
            </p>
          </div>
          <div>
            <p className="text-slate-500">Kelas</p>
            <p className="font-semibold text-slate-900 mt-0.5">{activeStudent.kelas}</p>
          </div>
          <div>
            <p className="text-slate-500">Rata-Rata Nilai Akhir</p>
            <p className="font-mono text-base font-bold text-emerald-900 mt-0.5 tabular-nums">
              {report.rataRata !== null ? report.rataRata.toFixed(1) : '-'}
            </p>
          </div>
        </div>

        {/* Tabel Nilai Rapor */}
        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-medium text-slate-600">
              <tr>
                <th className="py-2.5 px-4">Mata Pelajaran</th>
                <th className="py-2.5 px-2.5 text-right">KKM</th>
                <th className="py-2.5 px-2.5 text-right">PR</th>
                <th className="py-2.5 px-2.5 text-right">UH</th>
                <th className="py-2.5 px-2.5 text-right">PTS</th>
                <th className="py-2.5 px-2.5 text-right">PAS</th>
                {w.praktik > 0 && (
                  <th className="py-2.5 px-2.5 text-right">Praktik</th>
                )}
                <th className="py-2.5 px-3 text-right">Nilai Akhir</th>
                <th className="py-2.5 px-3 text-center">Predikat</th>
                <th className="py-2.5 px-4 text-right">Keterangan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {report.rows.map((row) => (
                <tr key={row.subject.id}>
                  <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                    {row.subject.nama}
                  </td>
                  <td className="py-3 px-2.5 text-right font-mono text-slate-500 tabular-nums">
                    {row.kkm}
                  </td>
                  <td className="py-3 px-2.5 text-right font-mono text-slate-600 tabular-nums">
                    {row.komponen.pr ?? '-'}
                  </td>
                  <td className="py-3 px-2.5 text-right font-mono text-slate-600 tabular-nums">
                    {row.komponen.ulangan_harian ?? '-'}
                  </td>
                  <td className="py-3 px-2.5 text-right font-mono text-slate-600 tabular-nums">
                    {row.komponen.pts ?? '-'}
                  </td>
                  <td className="py-3 px-2.5 text-right font-mono text-slate-600 tabular-nums">
                    {row.komponen.pas ?? '-'}
                  </td>
                  {w.praktik > 0 && (
                    <td className="py-3 px-2.5 text-right font-mono text-slate-600 tabular-nums">
                      {row.komponen.praktik ?? '-'}
                    </td>
                  )}
                  <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 tabular-nums">
                    {row.nilaiAkhir !== null ? row.nilaiAkhir.toFixed(1) : '-'}
                  </td>
                  <td className="py-3 px-3 text-center font-mono font-semibold text-emerald-900">
                    {row.predikatHuruf}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    {row.tuntas === null ? (
                      <span className="text-slate-400">Belum dinilai</span>
                    ) : row.tuntas ? (
                      <span className="inline-flex items-center gap-1 text-emerald-800 font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Tuntas
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-red-700 font-medium">
                        <XCircle className="w-3.5 h-3.5" />
                        Remedial
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Ringkasan Kehadiran Formal */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-2">
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
            <p className="text-slate-500">Hadir (Formal)</p>
            <p className="font-mono text-base font-semibold text-slate-900 mt-0.5 tabular-nums">
              {attendanceSummary.hadir} hari
            </p>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
            <p className="text-slate-500">Izin</p>
            <p className="font-mono text-base font-semibold text-sky-800 mt-0.5 tabular-nums">
              {attendanceSummary.izin} hari
            </p>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
            <p className="text-slate-500">Sakit</p>
            <p className="font-mono text-base font-semibold text-amber-800 mt-0.5 tabular-nums">
              {attendanceSummary.sakit} hari
            </p>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
            <p className="text-slate-500">Alpa</p>
            <p className="font-mono text-base font-semibold text-red-700 mt-0.5 tabular-nums">
              {attendanceSummary.alpa} hari
            </p>
          </div>
        </div>

        {/* Blok Tanda Tangan */}
        <div className="pt-6 grid grid-cols-1 sm:grid-cols-3 gap-8 text-xs text-center">
          <div>
            <p className="text-slate-500">Mengetahui, Orang Tua / Wali</p>
            <div className="h-14" />
            <p className="font-semibold text-slate-900 underline underline-offset-4">
              {wali?.nama ?? '...........................'}
            </p>
          </div>
          <div>
            <p className="text-slate-500">Wali Kelas {activeStudent.kelas}</p>
            <div className="h-14" />
            <p className="font-semibold text-slate-900 underline underline-offset-4">
              Budi Santoso, S.Pd.
            </p>
          </div>
          <div>
            <p className="text-slate-500">
              {s.kotaRapor}, {formatTanggal(getTodayIso())}
            </p>
            <p className="text-slate-500">Kepala Sekolah</p>
            <div className="h-10" />
            <p className="font-semibold text-slate-900 underline underline-offset-4">
              {s.kepalaSekolah}
            </p>
            <p className="font-mono text-[10px] text-slate-500 mt-0.5">
              NIP. {s.nipKepalaSekolah}
            </p>
          </div>
        </div>
      </article>
    </div>
  );
};
