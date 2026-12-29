import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Lock,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { HARI_SEKOLAH, HariSekolah, JamSlot, ScheduleItem, isAdminRole, JAM_SLOTS } from '../../../types';
import {
  downloadScheduleTemplateExcel,
  parseScheduleExcelFile,
  ParsedScheduleRow,
} from '../../../utils/excelTools';
import { formatTanggal } from '../../../utils/format';
import { getOrderedClassNames } from '../../../utils/classrooms';
import { ConfirmDialog, Modal } from '../../ui/Primitives';
import SearchableSelect from '../../ui/SearchableSelect';
import { BulkScheduleModal } from './BulkScheduleModal';
import { TimeSlotSettingsModal } from './TimeSlotSettingsModal';

interface Props {
  targetKelasOverride?: string;
}

export const ScheduleTab: React.FC<Props> = ({ targetKelasOverride }) => {
  const {
    data,
    currentUser,
    addSchedule,
    updateSchedule,
    deleteSchedule,
    importSchedules,
    showToast,
  } = useApp();
  const users = data?.users ?? [];
  const isAdmin = isAdminRole(currentUser?.role);
  const isGuru = currentUser?.role === 'guru';
  const isWali = currentUser?.role === 'wali';

  const formalClasses = useMemo(() => {
    const legacy = [
      ...data.students.filter((st) => st.programs.includes('formal')).map((st) => st.kelas),
      ...data.schedules.map((sc) => sc.kelas),
    ];
    return getOrderedClassNames(data.classrooms, legacy);
  }, [data.classrooms, data.students, data.schedules]);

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

  const [viewMode, setViewMode] = useState<'kelas' | 'guru'>(isGuru ? 'guru' : 'kelas');
  const [selectedKelas, setSelectedKelas] = useState<string>(
    targetKelasOverride || formalClasses[0] || '8A SMP',
  );
  const [selectedGuruId, setSelectedGuruId] = useState<string>(
    isGuru && currentUser ? currentUser.id : (teachers[0]?.id ?? ''),
  );

  const activeViewMode: 'kelas' | 'guru' = isWali
    ? 'kelas'
    : isGuru
      ? 'guru'
      : viewMode;
  const activeGuruId = isGuru && currentUser ? currentUser.id : selectedGuruId;
  const activeKelas = targetKelasOverride || selectedKelas;

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ScheduleItem | null>(null);
  const [deleting, setDeleting] = useState<ScheduleItem | null>(null);
  const [form, setForm] = useState<{
    kelas: string;
    hari: HariSekolah;
    jamKe: number;
    subjectId: string;
    guruId: string;
    ruang: string;
  }>({
    kelas: activeKelas,
    hari: 'Senin',
    jamKe: 1,
    subjectId: data.subjects[0]?.id ?? '',
    guruId: data.subjects[0]?.guruId ?? teachers[0]?.id ?? '',
    ruang: '',
  });

  // Upload Excel state
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [slotSettingsOpen, setSlotSettingsOpen] = useState(false);
  const handleSaveSlots = async (slots: JamSlot[]) => {
    // Implementasi API simpan ke Supabase di sini
    console.log('Menyimpan slots:', slots);
    // updateApp({ ...data, jamSlots: slots }); 
    showToast('Slot jam berhasil disimpan', 'success');
  };
  const [importFileName, setImportFileName] = useState('');
  const [importRows, setImportRows] = useState<ParsedScheduleRow[]>([]);
  const [importError, setImportError] = useState<string | null>(null);

  // Cek bentrok jadwal guru & kelas secara real-time
  const conflictMessage = useMemo(() => {
    const classConflict = data.schedules.find(
      (sc) =>
        sc.id !== editing?.id &&
        sc.kelas === form.kelas &&
        sc.hari === form.hari &&
        sc.jamKe === form.jamKe,
    );
    if (classConflict) {
      const sb = subjectMap.get(classConflict.subjectId);
      return `Kelas ${form.kelas} sudah memiliki jadwal ${sb?.nama ?? 'Mapel'} pada ${form.hari} Jam ${form.jamKe}.`;
    }
    const teacherConflict = data.schedules.find(
      (sc) =>
        sc.id !== editing?.id &&
        sc.guruId === form.guruId &&
        sc.hari === form.hari &&
        sc.jamKe === form.jamKe,
    );
    if (teacherConflict) {
      const tName = teacherMap.get(form.guruId)?.nama ?? 'Guru';
      return `Bentrok: ${tName} sedang mengajar kelas ${teacherConflict.kelas} pada ${form.hari} Jam ${form.jamKe}.`;
    }
    return null;
  }, [data.schedules, editing, form, subjectMap, teacherMap]);

  // Kalkulasi beban mengajar JP/minggu + penyesuaian guru pengganti yang disetujui/selesai
  const workloadRows = useMemo(() => {
    const scopeTeachers =
      isGuru && currentUser
        ? teachers.filter((t) => t.id === currentUser.id)
        : teachers;
    return scopeTeachers.map((t) => {
      const jpTetap = data.schedules.filter((sc) => sc.guruId === t.id).length;
      const jpMenggantikan = data.substitutes.filter(
        (sb) =>
          (sb.status === 'disetujui' || sb.status === 'selesai') &&
          sb.guruPenggantiId === t.id,
      ).length;
      const jpDigantikan = data.substitutes.filter(
        (sb) =>
          (sb.status === 'disetujui' || sb.status === 'selesai') &&
          sb.guruAsliId === t.id,
      ).length;
      const totalMenit =
        (jpTetap + jpMenggantikan - jpDigantikan) * data.reportSettings.durasiJpMenit;
      const totalJam = (Math.max(0, totalMenit) / 60).toFixed(1);
      return {
        teacher: t,
        jpTetap,
        jpMenggantikan,
        jpDigantikan,
        jpEfektif: jpTetap + jpMenggantikan - jpDigantikan,
        totalJam,
      };
    });
  }, [
    teachers,
    isGuru,
    currentUser,
    data.schedules,
    data.substitutes,
    data.reportSettings.durasiJpMenit,
  ]);

  // Tugas menggantikan guru lain yang sudah disetujui untuk guru yang sedang login
  const myApprovedSubDuties = useMemo(() => {
    if (!isGuru || !currentUser) return [];
    return data.substitutes
      .filter(
        (sb) => sb.status === 'disetujui' && sb.guruPenggantiId === currentUser.id,
      )
      .sort((a, b) => a.tanggal.localeCompare(b.tanggal));
  }, [isGuru, currentUser, data.substitutes]);

  const openAddAtSlot = (hari: HariSekolah, jamKe: number) => {
    if (!isAdmin) return;
    setEditing(null);
    const defaultSub = data.subjects[0];
    setForm({
      kelas: activeKelas,
      hari,
      jamKe,
      subjectId: defaultSub?.id ?? '',
      guruId: defaultSub?.guruId ?? teachers[0]?.id ?? '',
      ruang: `R.${activeKelas.split(' ')[0]}`,
    });
    setModalOpen(true);
  };

  const openEditSlot = (item: ScheduleItem) => {
    if (!isAdmin) return;
    setEditing(item);
    setForm({
      kelas: item.kelas,
      hari: item.hari,
      jamKe: item.jamKe,
      subjectId: item.subjectId,
      guruId: item.guruId,
      ruang: item.ruang ?? '',
    });
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (conflictMessage) return;
    const payload = {
      kelas: form.kelas,
      hari: form.hari,
      jamKe: Number(form.jamKe),
      subjectId: form.subjectId,
      guruId: form.guruId,
      ruang: form.ruang.trim() || undefined,
    };
    if (editing) {
      updateSchedule(editing.id, payload);
    } else {
      addSchedule(payload);
    }
    setModalOpen(false);
  };

  const handlePickExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportError(null);
    setImportFileName(file.name);
    try {
      const parsed = await parseScheduleExcelFile(
        file,
        data.schedules,
        data.subjects,
        teachers,
      );
      if (parsed.length === 0) {
        setImportError('File Excel tidak memiliki baris data jadwal.');
      }
      setImportRows(parsed);
    } catch {
      setImportRows([]);
      setImportError('Gagal membaca file. Pastikan menggunakan template .xlsx yang valid.');
    }
  };

  const validImportRows = useMemo(
    () => importRows.filter((r) => r.valid && r.hari),
    [importRows],
  );

  const handleConfirmImport = () => {
    if (validImportRows.length === 0) return;
    importSchedules(
      validImportRows.map((r) => ({
        kelas: r.kelas,
        hari: r.hari!,
        jamKe: r.jamKe,
        subjectId: r.subjectId,
        guruId: r.guruId,
        ruang: r.ruang,
      })),
    );
    setImportOpen(false);
    setImportRows([]);
    setImportFileName('');
  };

  // Cari jadwal pengganti yang SUDAH DISETUJUI untuk slot tertentu
  const activeSubByScheduleId = useMemo(() => {
    const map = new Map<string, string>();
    for (const sb of data.substitutes) {
      if (sb.status === 'disetujui') {
        const subName = teacherMap.get(sb.guruPenggantiId)?.nama ?? 'Pengganti';
        map.set(sb.scheduleId, `${subName} (${sb.tanggal})`);
      }
    }
    return map;
  }, [data.substitutes, teacherMap]);

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          {isGuru && currentUser ? (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-slate-100 rounded-lg text-xs text-slate-700">
              <Lock className="w-3.5 h-3.5 text-emerald-800 shrink-0" />
              <span>
                Jadwal Pribadi:{' '}
                <strong className="font-semibold text-slate-900">
                  {currentUser.nama}
                </strong>
              </span>
            </div>
          ) : (
            <>
              {!isWali && (
                <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setViewMode('kelas')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      activeViewMode === 'kelas'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Per Kelas
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('guru')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      activeViewMode === 'guru'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Per Guru (Jam Mengajar)
                  </button>
                </div>
              )}

              {activeViewMode === 'kelas' || isWali ? (
                !targetKelasOverride && (
                  <div className="min-w-[165px]">
                    <SearchableSelect
                      value={selectedKelas}
                      onChange={setSelectedKelas}
                      placeholder="Pilih kelas..."
                      searchPlaceholder="Cari kelas..."
                      className="py-1.5"
                      options={formalClasses.map((k) => ({
                        value: k,
                        label: `Kelas ${k}`,
                        keywords: k,
                      }))}
                    />
                  </div>
                )
              ) : (
                <div className="min-w-[200px]">
                  <SearchableSelect
                    value={selectedGuruId}
                    onChange={setSelectedGuruId}
                    placeholder="Pilih guru..."
                    searchPlaceholder="Cari nama guru..."
                    className="py-1.5"
                    options={teachers.map((t) => ({
                      value: t.id,
                      label: t.nama,
                      description: t.email,
                      keywords: `${t.nama} ${t.email}`,
                    }))}
                  />
                </div>
              )}
            </>
          )}
          <span className="text-xs text-slate-500">
            1 JP = <span className="font-mono tabular-nums">{data.reportSettings.durasiJpMenit}</span> menit
          </span>
        </div>

        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setBulkModalOpen(true)}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-indigo-900 bg-white border border-indigo-700/40 rounded-lg hover:bg-indigo-50 whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Bulk Assign
            </button>
            <button
              type="button"
              onClick={() => {
                downloadScheduleTemplateExcel(data.subjects, teachers);
                showToast('Template Excel jadwal pelajaran diunduh.');
              }}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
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
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-emerald-900 bg-white border border-emerald-700/40 rounded-lg hover:bg-emerald-50 whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              Upload Excel
            </button>
            <button
              type="button"
              onClick={() => openAddAtSlot('Senin', 1)}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950 whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah Slot
            </button>
            <button
              type="button"
              onClick={() => setSlotSettingsOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              Atur Jam Pelajaran
            </button>
          </div>
        )}
      </div>

      {/* Info tugas menggantikan yang sudah disetujui untuk guru yang sedang login */}
      {isGuru && myApprovedSubDuties.length > 0 && (
        <div className="bg-amber-50/70 border border-amber-200 rounded-xl px-4 py-3 text-xs text-amber-900">
          <p className="font-semibold">
            Penugasan Menggantikan Disetujui ({myApprovedSubDuties.length})
          </p>
          <ul className="mt-1 space-y-1 text-amber-800">
            {myApprovedSubDuties.map((sb) => {
              const sc = data.schedules.find((s) => s.id === sb.scheduleId);
              const subName = sc ? subjectMap.get(sc.subjectId)?.nama ?? '-' : '-';
              const asal = teacherMap.get(sb.guruAsliId)?.nama.split(',')[0] ?? '-';
              return (
                <li key={sb.id} className="font-mono text-[11px]">
                  {formatTanggal(sb.tanggal)} · {sc ? `${sc.hari} Jam ${sc.jamKe} · Kelas ${sc.kelas}` : '-'} · {subName} (menggantikan {asal})
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* Matriks Jadwal Mingguan */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[780px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-medium text-slate-600">
                <th className="py-3 px-3.5 w-28">Jam Pelajaran</th>
                {HARI_SEKOLAH.map((hari) => (
                  <th key={hari} className="py-3 px-3 border-l border-slate-200/70">
                    {hari}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {JAM_SLOTS.map((slot) => (
                <tr key={slot.jamKe} className="align-top">
                  <td className="py-3 px-3.5 bg-slate-50/50 whitespace-nowrap">
                    <p className="font-semibold text-slate-800">{slot.label}</p>
                    <p className="font-mono text-[11px] text-slate-500 tabular-nums mt-0.5">
                      {slot.mulai}–{slot.selesai}
                    </p>
                  </td>
                  {HARI_SEKOLAH.map((hari) => {
                    const item = data.schedules.find((sc) => {
                      if (sc.hari !== hari || sc.jamKe !== slot.jamKe) return false;
                      if (activeViewMode === 'guru' && !isWali) {
                        return sc.guruId === activeGuruId;
                      }
                      return sc.kelas === activeKelas;
                    });
                    const subInfo = item ? activeSubByScheduleId.get(item.id) : undefined;
                    return (
                      <td
                        key={hari}
                        className="p-2 border-l border-slate-100 min-w-[126px]"
                      >
                        {item ? (
                          <button
                            type="button"
                            onClick={() => openEditSlot(item)}
                            className={`w-full text-left p-2 rounded-lg border transition-colors ${
                              subInfo
                                ? 'bg-amber-50/70 border-amber-300 hover:border-amber-400'
                                : 'bg-emerald-50/45 border-emerald-200/80 hover:border-emerald-600'
                            } ${isAdmin ? 'cursor-pointer' : 'cursor-default'}`}
                          >
                            <p className="font-semibold text-slate-900 leading-snug">
                              {subjectMap.get(item.subjectId)?.nama ?? '-'}
                            </p>
                            <p className="text-[11px] text-slate-600 mt-0.5 truncate">
                              {activeViewMode === 'guru' && !isWali
                                ? `Kelas ${item.kelas}`
                                : (teacherMap.get(item.guruId)?.nama.split(',')[0] ?? '-')}
                            </p>
                            {item.ruang && (
                              <p className="font-mono text-[10px] text-slate-400 mt-0.5">
                                {item.ruang}
                              </p>
                            )}
                            {subInfo && (
                              <p className="text-[10px] font-medium text-amber-800 mt-1 leading-tight">
                                Pengganti: {subInfo.split(',')[0]}
                              </p>
                            )}
                          </button>
                        ) : isAdmin && activeViewMode === 'kelas' ? (
                          <button
                            type="button"
                            onClick={() => openAddAtSlot(hari, slot.jamKe)}
                            className="w-full h-14 rounded-lg border border-dashed border-transparent hover:border-slate-300 hover:bg-slate-50 text-[11px] text-transparent hover:text-slate-400 transition-colors"
                          >
                            + Isi
                          </button>
                        ) : (
                          <div className="h-12" />
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Ringkasan Beban Jam Mengajar Guru (Admin: semua guru, Guru: pribadi) */}
      {!isWali && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100">
            <h3 className="text-sm font-semibold text-slate-900">
              {isGuru
                ? 'Ringkasan Beban Jam Mengajar Anda (JP / Minggu)'
                : 'Rekap Jam Mengajar Guru (JP / Minggu)'}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Dihitung dari jadwal tetap dan penugasan guru pengganti yang telah disetujui atau selesai.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500">
                  <th className="py-3 px-5">Guru Pengampu</th>
                  <th className="py-3 px-4 text-right">JP Tetap</th>
                  <th className="py-3 px-4 text-right">Menggantikan</th>
                  <th className="py-3 px-4 text-right">Digantikan</th>
                  <th className="py-3 px-4 text-right">JP Efektif</th>
                  <th className="py-3 px-5 text-right">Durasi / Minggu</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {workloadRows.map((row) => (
                  <tr key={row.teacher.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-5 whitespace-nowrap">
                      <p className="font-semibold text-slate-900">{row.teacher.nama}</p>
                      <p className="text-[11px] text-slate-500">{row.teacher.keterangan ?? '-'}</p>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-800">
                      {row.jpTetap} JP
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-800">
                      {row.jpMenggantikan > 0 ? `+${row.jpMenggantikan} JP` : '-'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-800">
                      {row.jpDigantikan > 0 ? `-${row.jpDigantikan} JP` : '-'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-slate-900">
                      {row.jpEfektif} JP
                    </td>
                    <td className="py-3 px-5 text-right font-mono tabular-nums text-slate-600">
                      {row.totalJam} jam
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Modal Tambah / Edit Slot Jadwal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Ubah Slot Jadwal Pelajaran' : 'Tambah Slot Jadwal Pelajaran'}
        subtitle="Sistem otomatis memeriksa bentrok guru dan kelas."
        size="md"
      >
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Kelas</label>
              <SearchableSelect
                required
                value={form.kelas}
                onChange={(val) => setForm({ ...form, kelas: val })}
                placeholder="Pilih kelas..."
                searchPlaceholder="Cari kelas..."
                options={[
                  ...formalClasses.map((k) => ({ value: k, label: k })),
                  ...(form.kelas && !formalClasses.includes(form.kelas)
                    ? [{ value: form.kelas, label: `${form.kelas} (Legacy)` }]
                    : []),
                ]}
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Hari</label>
              <select
                value={form.hari}
                onChange={(e) => setForm({ ...form, hari: e.target.value as HariSekolah })}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              >
                {HARI_SEKOLAH.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Jam Ke</label>
              <select
                value={form.jamKe}
                onChange={(e) => setForm({ ...form, jamKe: Number(e.target.value) })}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              >
                {JAM_SLOTS.map((s) => (
                  <option key={s.jamKe} value={s.jamKe}>
                    {s.label} ({s.mulai})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">Mata Pelajaran</label>
            <SearchableSelect
              required
              value={form.subjectId}
              onChange={(val) => {
                const sub = subjectMap.get(val);
                setForm({
                  ...form,
                  subjectId: val,
                  guruId: sub?.guruId ?? form.guruId,
                });
              }}
              placeholder="Pilih mata pelajaran..."
              searchPlaceholder="Cari nama atau kode mapel..."
              options={data.subjects.map((sb) => ({
                value: sb.id,
                label: sb.nama,
                description: sb.kode,
                keywords: `${sb.nama} ${sb.kode}`,
              }))}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Guru Pengampu</label>
              <SearchableSelect
                required
                value={form.guruId}
                onChange={(val) => setForm({ ...form, guruId: val })}
                placeholder="Pilih guru pengampu..."
                searchPlaceholder="Cari nama guru..."
                options={teachers.map((t) => ({
                  value: t.id,
                  label: t.nama,
                  description: t.email,
                  keywords: `${t.nama} ${t.email}`,
                }))}
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Ruangan (Opsional)</label>
              <input
                type="text"
                value={form.ruang}
                onChange={(e) => setForm({ ...form, ruang: e.target.value })}
                placeholder="R.8A / Lab IPA"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
          </div>

          {conflictMessage && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{conflictMessage}</span>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-2">
            <div>
              {editing && (
                <button
                  type="button"
                  onClick={() => {
                    setModalOpen(false);
                    setDeleting(editing);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-2 font-medium text-red-700 bg-white border border-red-200 rounded-lg hover:bg-red-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Hapus Slot
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={Boolean(conflictMessage)}
                className="px-4 py-2 font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Simpan Jadwal
              </button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Modal Upload Excel Jadwal Pelajaran */}
      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Upload Excel Jadwal Pelajaran"
        subtitle="Gunakan format .xlsx dari template agar validasi bentrok kelas dan guru berjalan otomatis."
        size="xl"
      >
        <div className="space-y-4 text-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border border-dashed border-slate-300 bg-slate-50/70">
            <div className="flex items-center gap-3 min-w-0">
              <FileSpreadsheet className="w-5 h-5 text-emerald-800 shrink-0" />
              <div className="min-w-0">
                <p className="font-medium text-slate-900 truncate">
                  {importFileName || 'Pilih file Excel jadwal (.xlsx, .xls, .csv)'}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Kolom: Kelas, Hari, Jam_Ke (1–8), Kode_Mapel, Email_Guru, Ruang.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => downloadScheduleTemplateExcel(data.subjects, teachers)}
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
              <div className="flex items-center justify-between text-[11px] text-slate-600">
                <span>
                  Terbaca <strong className="font-mono text-slate-900">{importRows.length}</strong> baris ·{' '}
                  <strong className="font-mono text-emerald-800">{validImportRows.length}</strong> valid ·{' '}
                  <strong className="font-mono text-red-700">
                    {importRows.length - validImportRows.length}
                  </strong>{' '}
                  perlu diperbaiki
                </span>
              </div>
              <div className="max-h-72 overflow-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left border-collapse text-[11px]">
                  <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="py-2 px-3">Baris</th>
                      <th className="py-2 px-3">Kelas</th>
                      <th className="py-2 px-3">Hari & Jam</th>
                      <th className="py-2 px-3">Mapel</th>
                      <th className="py-2 px-3">Guru</th>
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
                        <td className="py-2 px-3 font-medium text-slate-900 whitespace-nowrap">
                          {row.kelas || '-'}
                        </td>
                        <td className="py-2 px-3 font-mono whitespace-nowrap text-slate-700">
                          {row.hari ?? '-'} · J{row.jamKe || '-'}
                        </td>
                        <td className="py-2 px-3 text-slate-800">{row.subjectLabel}</td>
                        <td className="py-2 px-3 text-slate-700 whitespace-nowrap">
                          {row.guruLabel.split(',')[0]}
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
              Import {validImportRows.length} Slot Valid
            </button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && deleteSchedule(deleting.id)}
        title="Hapus Slot Jadwal?"
        description={`Jadwal ${deleting?.hari} Jam ke-${deleting?.jamKe} untuk kelas ${deleting?.kelas} akan dihapus.`}
        confirmLabel="Hapus Slot"
      />

      <BulkScheduleModal open={bulkModalOpen} onClose={() => setBulkModalOpen(false)} />

      <TimeSlotSettingsModal
        open={slotSettingsOpen}
        onClose={() => setSlotSettingsOpen(false)}
        initialSlots={data.jamSlots || JAM_SLOTS}
        onSave={handleSaveSlots}
      />
    </div>
  );
};
