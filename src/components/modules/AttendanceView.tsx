import React, { useEffect, useMemo, useState } from 'react';
import { CheckCheck, Save } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { AttendanceStatus, ProgramId, PROGRAMS } from '../../types';
import { formatTanggal } from '../../utils/format';
import { AttendanceStatusText, EmptyState } from '../ui/Primitives';
import { TablePagination, usePagination } from '../ui/Pagination';

const STATUS_OPTIONS: { id: AttendanceStatus; label: string; activeCls: string }[] = [
  { id: 'hadir', label: 'Hadir', activeCls: 'bg-emerald-900 text-white border-emerald-900' },
  { id: 'izin', label: 'Izin', activeCls: 'bg-sky-800 text-white border-sky-800' },
  { id: 'sakit', label: 'Sakit', activeCls: 'bg-amber-700 text-white border-amber-700' },
  { id: 'alpa', label: 'Alpa', activeCls: 'bg-red-700 text-white border-red-700' },
];

export const AttendanceView: React.FC = () => {
  const {
    data,
    currentUser,
    waliChildren,
    selectedChildId,
    saveAttendanceBatch,
  } = useApp();

  if (!currentUser) return null;
  const role = currentUser.role;
  const isWali = role === 'wali';

  const allowedSessions: ProgramId[] = useMemo(() => {
    if (role === 'guru') return ['formal'];
    if (role === 'ustadz') return ['pesantren', 'tahfidz'];
    if (role === 'pelatih') return ['sepak_bola'];
    return ['formal', 'pesantren', 'tahfidz', 'sepak_bola'];
  }, [role]);

  const [mode, setMode] = useState<'input' | 'rekap'>(isWali ? 'rekap' : 'input');
  const [sesi, setSesi] = useState<ProgramId>(allowedSessions[0]);
  const [tanggal, setTanggal] = useState('2026-12-20');

  useEffect(() => {
    if (isWali) {
      setMode('rekap');
    }
    if (!allowedSessions.includes(sesi)) {
      setSesi(allowedSessions[0]);
    }
  }, [isWali, allowedSessions, sesi]);

  // Daftar siswa yang mengikuti sesi terpilih
  const sessionStudents = useMemo(
    () =>
      data.students.filter(
        (s) => s.status === 'aktif' && s.programs.includes(sesi),
      ),
    [data.students, sesi],
  );

  // Draft input absensi lokal
  const [draft, setDraft] = useState<
    Record<string, { status: AttendanceStatus; catatan: string }>
  >({});

  // Sinkronisasi draft saat tanggal/sesi/data berubah
  useEffect(() => {
    const next: Record<string, { status: AttendanceStatus; catatan: string }> = {};
    const existing = data.attendance.filter(
      (rec) => rec.tanggal === tanggal && rec.sesi === sesi,
    );
    const existingMap = new Map(existing.map((e) => [e.studentId, e]));
    for (const st of sessionStudents) {
      const rec = existingMap.get(st.id);
      next[st.id] = {
        status: rec?.status ?? 'hadir',
        catatan: rec?.catatan ?? '',
      };
    }
    setDraft(next);
  }, [tanggal, sesi, sessionStudents, data.attendance]);

  const handleMarkAllHadir = () => {
    setDraft((prev) => {
      const next = { ...prev };
      for (const st of sessionStudents) {
        next[st.id] = { status: 'hadir', catatan: next[st.id]?.catatan ?? '' };
      }
      return next;
    });
  };

  const handleSave = () => {
    const entries = sessionStudents.map((st) => ({
      studentId: st.id,
      status: draft[st.id]?.status ?? 'hadir',
      catatan: draft[st.id]?.catatan ?? '',
    }));
    saveAttendanceBatch(tanggal, sesi, entries);
  };

  // Rekap absensi (Wali melihat anak sendiri; Staf melihat sesi yang diizinkan)
  const studentMap = useMemo(
    () => new Map(data.students.map((s) => [s.id, s])),
    [data.students],
  );

  const rekapRows = useMemo(() => {
    const allowedSet = new Set(allowedSessions);
    const childSet = isWali
      ? selectedChildId === 'all'
        ? new Set(waliChildren.map((c) => c.id))
        : new Set([selectedChildId])
      : null;

    return data.attendance
      .filter((r) => {
        if (!allowedSet.has(r.sesi)) return false;
        if (childSet && !childSet.has(r.studentId)) return false;
        return true;
      })
      .sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  }, [data.attendance, allowedSessions, isWali, selectedChildId, waliChildren]);

  const rekapPagination = usePagination(rekapRows, {
    initialPageSize: 10,
    resetKey: `${role}|${selectedChildId}|${mode}`,
  });

  const summaryCounts = useMemo(() => {
    const c = { hadir: 0, izin: 0, sakit: 0, alpa: 0 };
    for (const r of rekapRows) c[r.status] += 1;
    const total = rekapRows.length;
    const pct = total > 0 ? Math.round((c.hadir / total) * 100) : 0;
    return { ...c, total, pct };
  }, [rekapRows]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 tracking-tight">
            {isWali
              ? 'Rekap Absensi Anak'
              : role === 'pelatih'
                ? 'Absensi Akademi Sepak Bola'
                : 'Absensi Kegiatan'}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {isWali
              ? 'Pantau kehadiran putra/putri Anda di seluruh program yang diikuti.'
              : `Sesi aktif sesuai peran Anda: ${allowedSessions.map((p) => PROGRAMS[p].nama).join(', ')}.`}
          </p>
        </div>

        {!isWali && (
          <div className="flex items-center gap-1 p-0.5 bg-slate-200/70 rounded-lg self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setMode('input')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'input'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Isi Absensi
            </button>
            <button
              type="button"
              onClick={() => setMode('rekap')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'rekap'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Riwayat & Rekap
            </button>
          </div>
        )}
      </div>

      {/* Mode Input Absensi */}
      {!isWali && mode === 'input' && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              {allowedSessions.length > 1 && (
                <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg overflow-x-auto max-w-full">
                  {allowedSessions.map((sid) => (
                    <button
                      key={sid}
                      type="button"
                      onClick={() => setSesi(sid)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        sesi === sid
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {PROGRAMS[sid].singkat}
                    </button>
                  ))}
                </div>
              )}
              <input
                type="date"
                value={tanggal}
                onChange={(e) => setTanggal(e.target.value)}
                className="px-3 py-1.5 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-emerald-800"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleMarkAllHadir}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                Semua Hadir
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950 whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5" />
                Simpan Absensi
              </button>
            </div>
          </div>

          <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-100 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
            <span>
              Sesi: <strong className="text-slate-900">{PROGRAMS[sesi].nama}</strong> ·{' '}
              {PROGRAMS[sesi].jadwal}
            </span>
            <span className="font-mono tabular-nums">{sessionStudents.length} peserta</span>
          </div>

          {sessionStudents.length === 0 ? (
            <EmptyState
              title="Belum ada peserta pada program ini"
              description="Tambahkan program ini ke data santri melalui menu Santri & Program."
            />
          ) : (
            <div className="divide-y divide-slate-100">
              {sessionStudents.map((st) => {
                const entry = draft[st.id] ?? { status: 'hadir' as AttendanceStatus, catatan: '' };
                return (
                  <div
                    key={st.id}
                    className="px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900">{st.nama}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        <span className="font-mono">{st.nis}</span>
                        <span aria-hidden="true" className="mx-1.5 text-slate-300">
                          ·
                        </span>
                        <span>{st.kelas}</span>
                      </p>
                    </div>
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 shrink-0">
                      <div className="flex items-center gap-1">
                        {STATUS_OPTIONS.map((opt) => {
                          const active = entry.status === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() =>
                                setDraft((prev) => ({
                                  ...prev,
                                  [st.id]: { ...entry, status: opt.id },
                                }))
                              }
                              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                                active
                                  ? opt.activeCls
                                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                      <input
                        type="text"
                        value={entry.catatan}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            [st.id]: { ...entry, catatan: e.target.value },
                          }))
                        }
                        placeholder="Catatan (opsional)"
                        className="w-full sm:w-44 px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Mode Rekap / Riwayat */}
      {(isWali || mode === 'rekap') && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-px bg-slate-200 border border-slate-200 rounded-xl overflow-hidden">
            <div className="bg-white p-4">
              <p className="text-xs text-slate-500">Persentase Hadir</p>
              <p className="mt-1 font-mono text-xl font-semibold text-emerald-900 tabular-nums">
                {summaryCounts.pct}%
              </p>
            </div>
            <div className="bg-white p-4">
              <p className="text-xs text-slate-500">Hadir</p>
              <p className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums">
                {summaryCounts.hadir}
              </p>
            </div>
            <div className="bg-white p-4">
              <p className="text-xs text-slate-500">Izin</p>
              <p className="mt-1 font-mono text-xl font-semibold text-sky-800 tabular-nums">
                {summaryCounts.izin}
              </p>
            </div>
            <div className="bg-white p-4">
              <p className="text-xs text-slate-500">Sakit</p>
              <p className="mt-1 font-mono text-xl font-semibold text-amber-800 tabular-nums">
                {summaryCounts.sakit}
              </p>
            </div>
            <div className="bg-white p-4 col-span-2 sm:col-span-1">
              <p className="text-xs text-slate-500">Alpa</p>
              <p className="mt-1 font-mono text-xl font-semibold text-red-700 tabular-nums">
                {summaryCounts.alpa}
              </p>
            </div>
          </div>

          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100">
              <h3 className="text-sm font-semibold text-slate-900">Riwayat Kehadiran</h3>
            </div>
            {rekapRows.length === 0 ? (
              <EmptyState
                title="Belum ada riwayat absensi"
                description="Catatan kehadiran akan muncul setelah sesi absensi disimpan."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500">
                      <th className="py-3 px-5">Tanggal</th>
                      <th className="py-3 px-4">Sesi Kegiatan</th>
                      <th className="py-3 px-4">Santri / Siswa</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-5">Catatan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {rekapPagination.paginatedItems.map((rec) => (
                      <tr key={rec.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-5 font-mono text-slate-600 tabular-nums whitespace-nowrap">
                          {formatTanggal(rec.tanggal)}
                        </td>
                        <td className="py-3 px-4 text-slate-800 whitespace-nowrap">
                          {PROGRAMS[rec.sesi].nama}
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                          {studentMap.get(rec.studentId)?.nama ?? '-'}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <AttendanceStatusText status={rec.status} />
                        </td>
                        <td className="py-3 px-5 text-slate-500">
                          {rec.catatan || '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <TablePagination
              page={rekapPagination.page}
              pageSize={rekapPagination.pageSize}
              totalItems={rekapPagination.totalItems}
              totalPages={rekapPagination.totalPages}
              startIndex={rekapPagination.startIndex}
              endIndex={rekapPagination.endIndex}
              onPageChange={rekapPagination.setPage}
              onPageSizeChange={rekapPagination.setPageSize}
              itemLabel="catatan"
            />
          </section>
        </div>
      )}
    </div>
  );
};
