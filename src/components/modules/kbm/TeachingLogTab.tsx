import React, { useMemo, useState } from 'react';
import {
  FileSpreadsheet,
  Lock,
  Plus,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { JAM_SLOTS, TeachingLog, isAdminRole } from '../../../types';
import {
  exportTeachingReportExcel,
  TeachingSummaryExportRow,
} from '../../../utils/excelTools';
import { formatPeriode, formatTanggal, getTodayIso } from '../../../utils/format';
import { ConfirmDialog, EmptyState, Modal } from '../../ui/Primitives';
import { TablePagination, usePagination } from '../../ui/Pagination';
import SearchableSelect from '../../ui/SearchableSelect';

/** Kembalikan rentang Senin–Sabtu (YYYY-MM-DD) dari tanggal referensi tanpa bias zona waktu */
function getWeekRangeIso(dateIso: string): { start: string; end: string } {
  const [y, m, d] = dateIso.split('-').map(Number);
  if (!y || !m || !d) return { start: dateIso, end: dateIso };
  const dt = new Date(Date.UTC(y, m - 1, d));
  const day = dt.getUTCDay(); // 0=Minggu, 1=Senin ... 6=Sabtu
  const diffToMon = day === 0 ? -6 : 1 - day;
  const mon = new Date(dt);
  mon.setUTCDate(dt.getUTCDate() + diffToMon);
  const sat = new Date(mon);
  sat.setUTCDate(mon.getUTCDate() + 5);
  const fmt = (val: Date) => val.toISOString().slice(0, 10);
  return { start: fmt(mon), end: fmt(sat) };
}

export const TeachingLogTab: React.FC = () => {
  const { data, currentUser, addTeachingLog, deleteTeachingLog, showToast } =
    useApp();
  const users = data?.users ?? [];
  const isAdmin = isAdminRole(currentUser?.role);
  const isGuru = currentUser?.role === 'guru';

  const teachers = useMemo(
    () => data.users.filter((u) => u.role === 'guru'),
    [data.users],
  );
  const teacherMap = useMemo(
    () => new Map(data.users.map((u) => [u.id, u])),
    [data.users],
  );
  const subjectMap = useMemo(
    () => new Map(data.subjects.map((s) => [s.id, s])),
    [data.subjects],
  );
  const syllabusMap = useMemo(
    () => new Map(data.syllabus.map((s) => [s.id, s])),
    [data.syllabus],
  );

  const today = getTodayIso();
  const [tanggalRef, setTanggalRef] = useState<string>(today);
  const [bulanRef, setBulanRef] = useState<string>(today.slice(0, 7));
  const [guruFilter, setGuruFilter] = useState<string>(
    isGuru && currentUser ? currentUser.id : 'all',
  );

  const activeGuruFilter = isGuru && currentUser ? currentUser.id : guruFilter;
  const weekRange = useMemo(() => getWeekRangeIso(tanggalRef), [tanggalRef]);
  const durasiJp = data.reportSettings.durasiJpMenit;

  const [modalOpen, setModalOpen] = useState(false);
  const [deleting, setDeleting] = useState<TeachingLog | null>(null);

  const [formGuruId, setFormGuruId] = useState<string>(
    isGuru && currentUser ? currentUser.id : (teachers[0]?.id ?? ''),
  );
  const [formTanggal, setFormTanggal] = useState<string>(today);
  const [quickSlotKey, setQuickSlotKey] = useState<string>('');
  const [formKelas, setFormKelas] = useState<string>('8A SMP');
  const [formSubjectId, setFormSubjectId] = useState<string>(
    data.subjects[0]?.id ?? '',
  );
  const [formJamKeLabel, setFormJamKeLabel] = useState<string>('Jam 1–2');
  const [formJumlahJp, setFormJumlahJp] = useState<number>(2);
  const [formIsPengganti, setFormIsPengganti] = useState<boolean>(false);
  const [formSubstituteId, setFormSubstituteId] = useState<string>('');
  const [formScheduleId, setFormScheduleId] = useState<string>('');
  const [formMateri, setFormMateri] = useState<string>('');
  const [formSilabusId, setFormSilabusId] = useState<string>('');
  const [formMarkDone, setFormMarkDone] = useState<boolean>(false);
  const [formHadir, setFormHadir] = useState<string>('25');
  const [formTidakHadir, setFormTidakHadir] = useState<string>('0');
  const [formCatatan, setFormCatatan] = useState<string>('');

  // Ringkasan JP per guru (Harian, Mingguan, Bulanan)
  const summaryRows = useMemo<TeachingSummaryExportRow[]>(() => {
    const scopeTeachers =
      activeGuruFilter === 'all'
        ? teachers
        : teachers.filter((t) => t.id === activeGuruFilter);

    return scopeTeachers.map((t) => {
      const myLogs = data.teachingLogs.filter((l) => l.guruId === t.id);
      const jpHarian = myLogs
        .filter((l) => l.tanggal === tanggalRef)
        .reduce((acc, l) => acc + l.jumlahJp, 0);
      const jpMingguan = myLogs
        .filter((l) => l.tanggal >= weekRange.start && l.tanggal <= weekRange.end)
        .reduce((acc, l) => acc + l.jumlahJp, 0);
      const monthlyLogs = myLogs.filter((l) => l.tanggal.startsWith(bulanRef));
      const jpBulanan = monthlyLogs.reduce((acc, l) => acc + l.jumlahJp, 0);
      const jpPenggantiBulanan = monthlyLogs
        .filter((l) => l.isPengganti)
        .reduce((acc, l) => acc + l.jumlahJp, 0);
      const totalMenitBulanan = jpBulanan * durasiJp;
      const totalJamBulanan = `${(totalMenitBulanan / 60).toFixed(1)} jam`;

      return {
        namaGuru: t.nama,
        email: t.email,
        jpHarian,
        jpMingguan,
        jpBulanan,
        jpPenggantiBulanan,
        totalMenitBulanan,
        totalJamBulanan,
      };
    });
  }, [
    teachers,
    activeGuruFilter,
    data.teachingLogs,
    tanggalRef,
    weekRange,
    bulanRef,
    durasiJp,
  ]);

  const totals = useMemo(() => {
    return summaryRows.reduce(
      (acc, r) => ({
        harian: acc.harian + r.jpHarian,
        mingguan: acc.mingguan + r.jpMingguan,
        bulanan: acc.bulanan + r.jpBulanan,
        pengganti: acc.pengganti + r.jpPenggantiBulanan,
      }),
      { harian: 0, mingguan: 0, bulanan: 0, pengganti: 0 },
    );
  }, [summaryRows]);

  // Daftar detail laporan untuk bulan yang dipilih
  const filteredLogs = useMemo(() => {
    return data.teachingLogs
      .filter((l) => {
        if (!l.tanggal.startsWith(bulanRef)) return false;
        if (activeGuruFilter !== 'all' && l.guruId !== activeGuruFilter) return false;
        return true;
      })
      .sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  }, [data.teachingLogs, bulanRef, activeGuruFilter]);

  const logPagination = usePagination(filteredLogs, {
    initialPageSize: 10,
    resetKey: `${bulanRef}|${activeGuruFilter}`,
  });

  // Slot cepat untuk form (jadwal tetap milik guru + tugas pengganti disetujui)
  const formRegularSlots = useMemo(
    () => data.schedules.filter((sc) => sc.guruId === formGuruId),
    [data.schedules, formGuruId],
  );

  const formApprovedSubSlots = useMemo(
    () =>
      data.substitutes.filter(
        (sb) => sb.status === 'disetujui' && sb.guruPenggantiId === formGuruId,
      ),
    [data.substitutes, formGuruId],
  );

  const matchingSyllabus = useMemo(() => {
    const exact = data.syllabus.filter(
      (sy) => sy.subjectId === formSubjectId && sy.kelas === formKelas,
    );
    if (exact.length > 0) return exact;
    return data.syllabus.filter((sy) => sy.subjectId === formSubjectId);
  }, [data.syllabus, formSubjectId, formKelas]);

  const applyQuickSlot = (val: string) => {
    setQuickSlotKey(val);
    if (!val) {
      setFormScheduleId('');
      setFormSubstituteId('');
      setFormIsPengganti(false);
      return;
    }
    if (val.startsWith('sc:')) {
      const id = val.slice(3);
      const sc = data.schedules.find((s) => s.id === id);
      if (sc) {
        setFormScheduleId(sc.id);
        setFormSubstituteId('');
        setFormIsPengganti(false);
        setFormKelas(sc.kelas);
        setFormSubjectId(sc.subjectId);
        setFormJamKeLabel(`Jam ${sc.jamKe}`);
        setFormJumlahJp(1);
        setFormSilabusId('');
      }
    } else if (val.startsWith('sub:')) {
      const id = val.slice(4);
      const sb = data.substitutes.find((s) => s.id === id);
      const sc = sb ? data.schedules.find((s) => s.id === sb.scheduleId) : undefined;
      if (sb && sc) {
        setFormTanggal(sb.tanggal);
        setFormScheduleId(sc.id);
        setFormSubstituteId(sb.id);
        setFormIsPengganti(true);
        setFormKelas(sc.kelas);
        setFormSubjectId(sc.subjectId);
        setFormJamKeLabel(`Jam ${sc.jamKe}`);
        setFormJumlahJp(1);
        if (sb.materiTitipan && !formMateri.trim()) {
          setFormMateri(sb.materiTitipan);
        }
      }
    }
  };

  const openCreateModal = () => {
    const targetGuru = isGuru && currentUser ? currentUser.id : (activeGuruFilter !== 'all' ? activeGuruFilter : (teachers[0]?.id ?? ''));
    setFormGuruId(targetGuru);
    setFormTanggal(tanggalRef);
    setQuickSlotKey('');
    setFormScheduleId('');
    setFormSubstituteId('');
    setFormIsPengganti(false);
    const firstSc = data.schedules.find((sc) => sc.guruId === targetGuru);
    setFormKelas(firstSc?.kelas ?? '8A SMP');
    setFormSubjectId(firstSc?.subjectId ?? data.subjects[0]?.id ?? '');
    setFormJamKeLabel(firstSc ? `Jam ${firstSc.jamKe}` : 'Jam 1–2');
    setFormJumlahJp(1);
    setFormMateri('');
    setFormSilabusId('');
    setFormMarkDone(false);
    setFormHadir('25');
    setFormTidakHadir('0');
    setFormCatatan('');
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formMateri.trim() || !formGuruId || !formSubjectId) return;
    addTeachingLog({
      tanggal: formTanggal,
      scheduleId: formScheduleId || undefined,
      kelas: formKelas.trim(),
      subjectId: formSubjectId,
      guruId: formGuruId,
      isPengganti: formIsPengganti,
      substituteId: formIsPengganti ? formSubstituteId || undefined : undefined,
      jumlahJp: Math.max(1, Number(formJumlahJp) || 1),
      jamKeLabel: formJamKeLabel.trim() || 'Jam 1',
      materiDiajarkan: formMateri.trim(),
      topikSilabusId: formSilabusId || undefined,
      tandaiSilabusSelesai: Boolean(formSilabusId && formMarkDone),
      jumlahHadir: formHadir !== '' ? Number(formHadir) : undefined,
      jumlahTidakHadir: formTidakHadir !== '' ? Number(formTidakHadir) : undefined,
      catatanKelas: formCatatan.trim() || undefined,
    });
    setModalOpen(false);
    setTanggalRef(formTanggal);
    setBulanRef(formTanggal.slice(0, 7));
  };

  const handleExportExcel = () => {
    exportTeachingReportExcel({
      summaryRows,
      logs: filteredLogs,
      subjects: data.subjects,
      users: data.users,
      tanggalRef,
      bulanRef,
      durasiJpMenit: durasiJp,
    });
    showToast(`Laporan mengajar ${formatPeriode(bulanRef)} berhasil diexport (.xlsx).`);
  };

  return (
    <div className="space-y-6">
      {/* Toolbar Filter & Aksi */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          {isGuru && currentUser ? (
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 rounded-lg text-xs text-slate-700">
              <Lock className="w-3.5 h-3.5 text-emerald-800 shrink-0" />
              <span>{currentUser.nama}</span>
            </div>
          ) : (
            <div className="min-w-[190px]">
              <SearchableSelect
                value={guruFilter}
                onChange={setGuruFilter}
                placeholder="Semua Guru"
                searchPlaceholder="Cari nama guru..."
                className="py-1.5"
                options={[
                  { value: 'all', label: 'Semua Guru' },
                  ...teachers.map((t) => ({
                    value: t.id,
                    label: t.nama,
                    description: t.email,
                    keywords: `${t.nama} ${t.email}`,
                  })),
                ]}
              />
            </div>
          )}

          <div className="flex items-center gap-1.5 text-xs text-slate-600">
            <span>Tgl Harian:</span>
            <input
              type="date"
              value={tanggalRef}
              onChange={(e) => {
                setTanggalRef(e.target.value);
                if (e.target.value) setBulanRef(e.target.value.slice(0, 7));
              }}
              className="px-2.5 py-1.5 font-mono text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
            />
          </div>

          <div className="flex items-center gap-1.5 text-xs text-slate-600">
            <span>Bulan:</span>
            <input
              type="month"
              value={bulanRef}
              onChange={(e) => setBulanRef(e.target.value)}
              className="px-2.5 py-1.5 font-mono text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-emerald-900 bg-white border border-emerald-700/40 rounded-lg hover:bg-emerald-50 whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Export Excel (.xlsx)
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950 whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Isi Laporan Mengajar
          </button>
        </div>
      </div>

      {/* Ringkasan JP Harian / Mingguan / Bulanan */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-[11px] font-medium text-slate-500">JP Harian</p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {totals.harian} <span className="text-xs font-normal text-slate-500">JP</span>
          </p>
          <p className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
            {formatTanggal(tanggalRef)} · {((totals.harian * durasiJp) / 60).toFixed(1)} jam
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-[11px] font-medium text-slate-500">JP Mingguan</p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {totals.mingguan} <span className="text-xs font-normal text-slate-500">JP</span>
          </p>
          <p className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
            {weekRange.start.slice(8)}–{weekRange.end.slice(8)} {formatPeriode(weekRange.end.slice(0, 7)).split(' ')[0]} · {((totals.mingguan * durasiJp) / 60).toFixed(1)} jam
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-[11px] font-medium text-slate-500">JP Bulanan</p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-emerald-900">
            {totals.bulanan} <span className="text-xs font-normal text-slate-500">JP</span>
          </p>
          <p className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
            {formatPeriode(bulanRef)} · {((totals.bulanan * durasiJp) / 60).toFixed(1)} jam
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-[11px] font-medium text-slate-500">JP Pengganti (Bulanan)</p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-amber-800">
            {totals.pengganti} <span className="text-xs font-normal text-slate-500">JP</span>
          </p>
          <p className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
            Sesi menggantikan guru lain
          </p>
        </div>
      </div>

      {/* Rekap JP per Guru */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100">
          <h3 className="text-sm font-semibold text-slate-900">
            Rekap Realisasi Jam Mengajar ({formatPeriode(bulanRef)})
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Dihitung otomatis dari laporan mengajar harian yang dikirim setelah kelas selesai (1 JP ={' '}
            <span className="font-mono tabular-nums">{durasiJp}</span> menit).
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500">
                <th className="py-3 px-5">Guru Pengampu</th>
                <th className="py-3 px-4 text-right">Harian</th>
                <th className="py-3 px-4 text-right">Mingguan</th>
                <th className="py-3 px-4 text-right">Bulanan</th>
                <th className="py-3 px-4 text-right">Pengganti</th>
                <th className="py-3 px-5 text-right">Durasi Bulanan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {summaryRows.map((row) => (
                <tr key={row.email} className="hover:bg-slate-50/70">
                  <td className="py-3 px-5 whitespace-nowrap">
                    <p className="font-semibold text-slate-900">{row.namaGuru}</p>
                    <p className="text-[11px] text-slate-500">{row.email}</p>
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-800">
                    {row.jpHarian} JP
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-800">
                    {row.jpMingguan} JP
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-emerald-900">
                    {row.jpBulanan} JP
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-800">
                    {row.jpPenggantiBulanan > 0 ? `${row.jpPenggantiBulanan} JP` : '-'}
                  </td>
                  <td className="py-3 px-5 text-right font-mono tabular-nums text-slate-600">
                    {row.totalJamBulanan}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Detail Laporan Harian */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Riwayat Laporan Mengajar Harian
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Menampilkan {filteredLogs.length} laporan pada bulan {formatPeriode(bulanRef)}.
            </p>
          </div>
        </div>

        {filteredLogs.length === 0 ? (
          <EmptyState
            title="Belum ada laporan mengajar pada bulan ini"
            description="Klik 'Isi Laporan Mengajar' setelah menyelesaikan sesi kelas untuk merekam materi dan jam mengajar."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500">
                  <th className="py-3 px-5">Tanggal & Jam</th>
                  <th className="py-3 px-4">Guru</th>
                  <th className="py-3 px-4">Kelas & Mapel</th>
                  <th className="py-3 px-4 text-right">JP</th>
                  <th className="py-3 px-4">Materi & Catatan</th>
                  <th className="py-3 px-4 text-right">Kehadiran</th>
                  <th className="py-3 px-5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logPagination.paginatedItems.map((log) => {
                  const canDelete =
                    isAdmin || (currentUser && log.guruId === currentUser.id);
                  const syl = log.topikSilabusId
                    ? syllabusMap.get(log.topikSilabusId)
                    : undefined;
                  return (
                    <tr key={log.id} className="hover:bg-slate-50/70 align-top">
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <p className="font-mono font-medium text-slate-900 tabular-nums">
                          {formatTanggal(log.tanggal)}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {log.jamKeLabel}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <p className="font-medium text-slate-900">
                          {teacherMap.get(log.guruId)?.nama.split(',')[0] ?? '-'}
                        </p>
                        <p
                          className={`text-[11px] ${
                            log.isPengganti ? 'text-amber-800 font-medium' : 'text-slate-500'
                          }`}
                        >
                          {log.isPengganti ? 'Guru Pengganti' : 'Guru Tetap'}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <p className="font-semibold text-slate-900">
                          {subjectMap.get(log.subjectId)?.nama ?? '-'}
                        </p>
                        <p className="text-[11px] text-slate-500">Kelas {log.kelas}</p>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums text-emerald-900 whitespace-nowrap">
                        {log.jumlahJp} JP
                      </td>
                      <td className="py-3.5 px-4 min-w-[240px] max-w-md text-slate-700">
                        <p className="leading-relaxed">{log.materiDiajarkan}</p>
                        {syl && (
                          <p className="text-[11px] text-emerald-800 mt-1">
                            Silabus: {syl.judulTopik}
                          </p>
                        )}
                        {log.catatanKelas && (
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            Catatan: {log.catatanKelas}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums whitespace-nowrap text-slate-600">
                        {log.jumlahHadir !== undefined ? (
                          <span>
                            {log.jumlahHadir} H
                            {log.jumlahTidakHadir ? ` · ${log.jumlahTidakHadir} TH` : ''}
                          </span>
                        ) : (
                          '-'
                        )}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => setDeleting(log)}
                            aria-label="Hapus laporan"
                            className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <TablePagination
          page={logPagination.page}
          pageSize={logPagination.pageSize}
          totalItems={logPagination.totalItems}
          totalPages={logPagination.totalPages}
          startIndex={logPagination.startIndex}
          endIndex={logPagination.endIndex}
          onPageChange={logPagination.setPage}
          onPageSizeChange={logPagination.setPageSize}
          itemLabel="laporan"
        />
      </section>

      {/* Modal Isi Laporan Mengajar Harian */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Isi Laporan Mengajar Harian"
        subtitle="Realisasi JP otomatis masuk ke rekap harian, mingguan, dan bulanan."
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Tanggal Mengajar</label>
              <input
                type="date"
                required
                value={formTanggal}
                onChange={(e) => setFormTanggal(e.target.value)}
                className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Guru</label>
              {isAdmin ? (
                <SearchableSelect
                  value={formGuruId}
                  onChange={(val) => {
                    setFormGuruId(val);
                    setQuickSlotKey('');
                    setFormIsPengganti(false);
                  }}
                  placeholder="Pilih guru..."
                  searchPlaceholder="Cari nama guru..."
                  options={teachers.map((t) => ({
                    value: t.id,
                    label: t.nama,
                    description: t.email,
                    keywords: `${t.nama} ${t.email}`,
                  }))}
                />
              ) : (
                <input
                  type="text"
                  disabled
                  value={currentUser?.nama ?? '-'}
                  className="w-full px-3 py-2 bg-slate-100 border border-slate-200 rounded-lg text-slate-600"
                />
              )}
            </div>
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Ambil Cepat dari Jadwal / Tugas Pengganti Disetujui (Opsional)
            </label>
            <SearchableSelect
              value={quickSlotKey}
              onChange={applyQuickSlot}
              allowClear
              clearLabel="— Isi manual —"
              placeholder="— Isi manual —"
              searchPlaceholder="Cari jadwal tetap atau tugas pengganti..."
              options={[
                ...formRegularSlots.map((sc) => {
                  const sb = subjectMap.get(sc.subjectId);
                  const slot = JAM_SLOTS.find((j) => j.jamKe === sc.jamKe);
                  return {
                    value: `sc:${sc.id}`,
                    label: `${sc.hari} ${slot?.label ?? `Jam ${sc.jamKe}`} · Kelas ${sc.kelas} · ${sb?.nama ?? '-'}`,
                    description: 'Jadwal Tetap',
                    keywords: `${sc.hari} ${sc.kelas} ${sb?.nama ?? ''} jadwal tetap`,
                  };
                }),
                ...formApprovedSubSlots.map((sub) => {
                  const sc = data.schedules.find((s) => s.id === sub.scheduleId);
                  const sb = sc ? subjectMap.get(sc.subjectId) : undefined;
                  const asal = teacherMap.get(sub.guruAsliId)?.nama.split(',')[0] ?? '-';
                  return {
                    value: `sub:${sub.id}`,
                    label: `[Pengganti ${formatTanggal(sub.tanggal)}] ${sc?.kelas ?? '-'} · ${sb?.nama ?? '-'}`,
                    description: `Tugas Pengganti (menggantikan ${asal})`,
                    keywords: `pengganti ${sc?.kelas ?? ''} ${sb?.nama ?? ''} ${asal}`,
                  };
                }),
              ]}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Kelas</label>
              <input
                type="text"
                required
                value={formKelas}
                onChange={(e) => setFormKelas(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-medium text-slate-700 mb-1">Mata Pelajaran</label>
              <SearchableSelect
                required
                value={formSubjectId}
                onChange={(val) => {
                  setFormSubjectId(val);
                  setFormSilabusId('');
                }}
                placeholder="Pilih mata pelajaran..."
                searchPlaceholder="Cari mapel atau kode..."
                options={data.subjects.map((sb) => ({
                  value: sb.id,
                  label: sb.nama,
                  description: sb.kode,
                  keywords: `${sb.nama} ${sb.kode}`,
                }))}
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Jumlah JP</label>
              <input
                type="number"
                min={1}
                max={8}
                required
                value={formJumlahJp}
                onChange={(e) => setFormJumlahJp(Number(e.target.value))}
                className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Keterangan Jam</label>
              <input
                type="text"
                required
                value={formJamKeLabel}
                onChange={(e) => setFormJamKeLabel(e.target.value)}
                placeholder="Jam 1–2"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Siswa Hadir</label>
              <input
                type="number"
                min={0}
                value={formHadir}
                onChange={(e) => setFormHadir(e.target.value)}
                className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Tidak Hadir</label>
              <input
                type="number"
                min={0}
                value={formTidakHadir}
                onChange={(e) => setFormTidakHadir(e.target.value)}
                className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={formIsPengganti}
              onChange={(e) => setFormIsPengganti(e.target.checked)}
              className="rounded border-slate-300 text-emerald-900 focus:ring-emerald-800"
            />
            <span>Sesi ini sebagai <strong>Guru Pengganti</strong> (menggantikan guru lain)</span>
          </label>

          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Materi yang Diajarkan
            </label>
            <textarea
              rows={3}
              required
              value={formMateri}
              onChange={(e) => setFormMateri(e.target.value)}
              placeholder="Ringkasan materi yang disampaikan dan latihan yang diberikan..."
              className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Tautkan Topik Silabus (Opsional)
              </label>
              <SearchableSelect
                value={formSilabusId}
                onChange={setFormSilabusId}
                allowClear
                clearLabel="— Tidak ditautkan —"
                placeholder="— Tidak ditautkan —"
                searchPlaceholder="Cari bab atau topik silabus..."
                options={matchingSyllabus.map((sy) => ({
                  value: sy.id,
                  label: `${sy.pertemuanKe}. ${sy.judulTopik}`,
                  description: `Kelas ${sy.kelas} · ${sy.estimasiJp} JP`,
                  keywords: `${sy.pertemuanKe} ${sy.judulTopik} ${sy.kelas}`,
                }))}
              />
              {formSilabusId && (
                <label className="mt-2 inline-flex items-center gap-2 text-emerald-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formMarkDone}
                    onChange={(e) => setFormMarkDone(e.target.checked)}
                    className="rounded border-slate-300 text-emerald-900 focus:ring-emerald-800"
                  />
                  <span>Tandai topik silabus ini Selesai</span>
                </label>
              )}
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Catatan Kondisi Kelas (Opsional)
              </label>
              <input
                type="text"
                value={formCatatan}
                onChange={(e) => setFormCatatan(e.target.value)}
                placeholder="Contoh: Kelas kondusif, PR dikumpulkan."
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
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
              Simpan Laporan
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && deleteTeachingLog(deleting.id)}
        title="Hapus Laporan Mengajar?"
        description="Penghapusan laporan akan mengurangi perhitungan JP harian, mingguan, dan bulanan."
        confirmLabel="Hapus"
      />
    </div>
  );
};
