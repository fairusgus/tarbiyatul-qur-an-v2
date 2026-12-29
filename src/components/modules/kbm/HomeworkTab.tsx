import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Eye,
  EyeOff,
  Plus,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { Homework, HomeworkSubStatus, HomeworkSubmission, isAdminRole } from '../../../types';
import { formatTanggal, getTodayIso } from '../../../utils/format';
import { ConfirmDialog, EmptyState, Modal } from '../../ui/Primitives';
import SearchableSelect from '../../ui/SearchableSelect';

interface Props {
  targetStudentIds?: Set<string>;
  targetKelasSet?: Set<string>;
}

export const HomeworkTab: React.FC<Props> = ({
  targetStudentIds,
  targetKelasSet,
}) => {
  const {
    data,
    currentUser,
    addHomework,
    updateHomework,
    deleteHomework,
    saveHomeworkSubmissions,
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

  const [createOpen, setCreateOpen] = useState(false);
  const [deleting, setDeleting] = useState<Homework | null>(null);
  const [gradingHw, setGradingHw] = useState<Homework | null>(null);
  const [subDraft, setSubDraft] = useState<HomeworkSubmission[]>([]);

  const [form, setForm] = useState({
    subjectId: data.subjects[0]?.id ?? '',
    kelas: formalClasses[0] ?? '8A SMP',
    judul: '',
    instruksi: '',
    tanggalDiberikan: getTodayIso(),
    tenggat: getTodayIso(),
    published: true,
  });

  const visibleHomeworks = useMemo(() => {
    return data.homeworks
      .filter((hw) => {
        if (isWali && !hw.published) return false;
        if (targetKelasSet && !targetKelasSet.has(hw.kelas)) return false;
        return true;
      })
      .sort((a, b) => b.tenggat.localeCompare(a.tenggat));
  }, [data.homeworks, isWali, targetKelasSet]);

  const openGrading = (hw: Homework) => {
    const classStudents = data.students.filter(
      (s) => s.programs.includes('formal') && s.kelas === hw.kelas,
    );
    const existingMap = new Map(hw.submissions.map((s) => [s.studentId, s]));
    const rows: HomeworkSubmission[] = classStudents.map((st) => {
      const ex = existingMap.get(st.id);
      return (
        ex ?? {
          studentId: st.id,
          status: 'belum',
          catatan: '',
        }
      );
    });
    setSubDraft(rows);
    setGradingHw(hw);
  };

  const handleSaveSubmissions = () => {
    if (!gradingHw) return;
    saveHomeworkSubmissions(gradingHw.id, subDraft);
    setGradingHw(null);
  };

  const studentMap = useMemo(
    () => new Map(data.students.map((s) => [s.id, s])),
    [data.students],
  );

  const subStatusLabel = (status: HomeworkSubStatus) => {
    switch (status) {
      case 'dinilai':
        return <span className="text-emerald-800 font-medium">Dinilai</span>;
      case 'terkumpul':
        return <span className="text-sky-800 font-medium">Terkumpul</span>;
      case 'terlambat':
        return <span className="text-amber-800 font-medium">Terlambat</span>;
      default:
        return <span className="text-slate-500 font-medium">Belum Kumpul</span>;
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-xs text-slate-600">
          {isWali
            ? 'Daftar pekerjaan rumah (PR) beserta tenggat waktu dan status pengumpulan anak Anda.'
            : 'Nilai PR yang sudah diberi status Dinilai otomatis masuk ke komponen PR/Tugas pada laporan rapor.'}
        </p>
        {canEdit && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950 whitespace-nowrap self-start sm:self-auto"
          >
            <Plus className="w-3.5 h-3.5" />
            Buat PR / Tugas
          </button>
        )}
      </div>

      {visibleHomeworks.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl">
          <EmptyState
            title="Belum ada pekerjaan rumah aktif"
            description="PR yang dibuat oleh guru mata pelajaran akan tampil di sini."
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {visibleHomeworks.map((hw) => {
            const subName = subjectMap.get(hw.subjectId)?.nama ?? '-';
            const classCount = data.students.filter(
              (s) => s.programs.includes('formal') && s.kelas === hw.kelas,
            ).length;
            const doneCount = hw.submissions.filter(
              (s) => s.status === 'terkumpul' || s.status === 'dinilai',
            ).length;

            // Jika Wali Murid, tampilkan status anak terkait
            const childSubs = isWali
              ? data.students
                  .filter(
                    (st) =>
                      st.kelas === hw.kelas &&
                      (!targetStudentIds || targetStudentIds.has(st.id)),
                  )
                  .map((st) => ({
                    student: st,
                    sub: hw.submissions.find((x) => x.studentId === st.id),
                  }))
              : [];

            return (
              <div
                key={hw.id}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[11px] text-slate-500">
                        {subName} · Kelas {hw.kelas}
                        {!hw.published && ' · Draf'}
                      </p>
                      <h4 className="mt-1 text-sm font-semibold text-slate-900">
                        {hw.judul}
                      </h4>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] font-mono text-amber-800 whitespace-nowrap shrink-0">
                      <Clock className="w-3.5 h-3.5" />
                      {formatTanggal(hw.tenggat)}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                    {hw.instruksi}
                  </p>
                </div>

                {isWali ? (
                  <div className="pt-3 border-t border-slate-100 space-y-2 text-xs">
                    {childSubs.map(({ student, sub }) => (
                      <div
                        key={student.id}
                        className="flex items-center justify-between gap-2"
                      >
                        <span className="font-medium text-slate-800">
                          {student.nama}
                        </span>
                        <div className="flex items-center gap-2">
                          {subStatusLabel(sub?.status ?? 'belum')}
                          {typeof sub?.nilai === 'number' && (
                            <span className="font-mono font-semibold text-slate-900 tabular-nums">
                              ({sub.nilai})
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 text-slate-600 tabular-nums">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-800" />
                      <span className="font-mono font-medium text-slate-900">
                        {doneCount}/{classCount}
                      </span>{' '}
                      terkumpul
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          updateHomework(hw.id, { published: !hw.published })
                        }
                        title={
                          hw.published
                            ? 'Sembunyikan dari Wali Murid'
                            : 'Publikasikan ke Wali Murid'
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
                      >
                        {hw.published ? (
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
                      <button
                        type="button"
                        onClick={() => openGrading(hw)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950"
                      >
                        <ClipboardCheck className="w-3.5 h-3.5" />
                        Periksa & Nilai
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleting(hw)}
                        aria-label="Hapus PR"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Buat PR */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Buat Pekerjaan Rumah (PR)"
        size="md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addHomework(form);
            setCreateOpen(false);
            setForm((prev) => ({ ...prev, judul: '', instruksi: '' }));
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

          <div>
            <label className="block font-medium text-slate-700 mb-1">Judul PR / Tugas</label>
            <input
              type="text"
              required
              value={form.judul}
              onChange={(e) => setForm({ ...form, judul: e.target.value })}
              placeholder="Contoh: Latihan Persamaan Linear hal. 42"
              className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
            />
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">Instruksi</label>
            <textarea
              rows={3}
              required
              value={form.instruksi}
              onChange={(e) => setForm({ ...form, instruksi: e.target.value })}
              placeholder="Tuliskan petunjuk pengerjaan tugas..."
              className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Tanggal Diberikan
              </label>
              <input
                type="date"
                required
                value={form.tanggalDiberikan}
                onChange={(e) =>
                  setForm({ ...form, tanggalDiberikan: e.target.value })
                }
                className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Tenggat Waktu</label>
              <input
                type="date"
                required
                value={form.tenggat}
                onChange={(e) => setForm({ ...form, tenggat: e.target.value })}
                className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={form.published}
              onChange={(e) => setForm({ ...form, published: e.target.checked })}
              className="accent-emerald-800"
            />
            <span className="text-slate-700">Langsung tampilkan ke Wali Murid</span>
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
              Terbitkan PR
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Periksa & Nilai Pengumpulan PR */}
      <Modal
        open={Boolean(gradingHw)}
        onClose={() => setGradingHw(null)}
        title={`Periksa PR: ${gradingHw?.judul ?? ''}`}
        subtitle={`Kelas ${gradingHw?.kelas ?? '-'} · Nilai otomatis terhubung ke kalkulasi rapor.`}
        size="lg"
      >
        <div className="space-y-4 text-xs">
          {subDraft.length === 0 ? (
            <EmptyState
              title="Belum ada siswa formal di kelas ini"
              description="Tambahkan siswa pada kelas ini melalui menu Database Siswa."
            />
          ) : (
            <div className="border border-slate-200 rounded-lg divide-y divide-slate-100">
              {subDraft.map((row, idx) => {
                const st = studentMap.get(row.studentId);
                return (
                  <div
                    key={row.studentId}
                    className="p-3.5 grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center"
                  >
                    <div className="md:col-span-4 min-w-0">
                      <p className="font-semibold text-slate-900 truncate">
                        {st?.nama ?? '-'}
                      </p>
                      <p className="font-mono text-[10px] text-slate-500">
                        {st?.nis ?? '-'}
                      </p>
                    </div>
                    <div className="md:col-span-3">
                      <select
                        value={row.status}
                        onChange={(e) => {
                          const status = e.target.value as HomeworkSubStatus;
                          setSubDraft((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, status } : item,
                            ),
                          );
                        }}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-md focus:outline-none focus:border-emerald-800"
                      >
                        <option value="belum">Belum</option>
                        <option value="terkumpul">Terkumpul</option>
                        <option value="terlambat">Terlambat</option>
                        <option value="dinilai">Dinilai</option>
                      </select>
                    </div>
                    <div className="md:col-span-2">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        placeholder="Nilai"
                        value={row.nilai ?? ''}
                        onChange={(e) => {
                          const val =
                            e.target.value === '' ? undefined : Number(e.target.value);
                          setSubDraft((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? {
                                    ...item,
                                    nilai: val,
                                    status:
                                      val !== undefined ? 'dinilai' : item.status,
                                  }
                                : item,
                            ),
                          );
                        }}
                        className="w-full px-2.5 py-1.5 font-mono text-right border border-slate-200 rounded-md focus:outline-none focus:border-emerald-800"
                      />
                    </div>
                    <div className="md:col-span-3">
                      <input
                        type="text"
                        placeholder="Catatan guru"
                        value={row.catatan ?? ''}
                        onChange={(e) =>
                          setSubDraft((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, catatan: e.target.value } : item,
                            ),
                          )
                        }
                        className="w-full px-2.5 py-1.5 border border-slate-200 rounded-md focus:outline-none focus:border-emerald-800"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setGradingHw(null)}
              className="px-4 py-2 font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleSaveSubmissions}
              className="px-4 py-2 font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950"
            >
              Simpan Penilaian PR
            </button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && deleteHomework(deleting.id)}
        title="Hapus Pekerjaan Rumah?"
        description={`PR "${deleting?.judul}" beserta seluruh status pengumpulannya akan dihapus.`}
        confirmLabel="Hapus PR"
      />
    </div>
  );
};
