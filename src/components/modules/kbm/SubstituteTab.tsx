import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Hourglass,
  Plus,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import {
  JAM_SLOTS,
  SubstituteReason,
  SubstituteRecord,
  SubstituteStatus,
  isAdminRole,
} from '../../../types';
import { formatTanggal, getTodayIso } from '../../../utils/format';
import { ConfirmDialog, EmptyState, Modal } from '../../ui/Primitives';
import { TablePagination, usePagination } from '../../ui/Pagination';
import SearchableSelect from '../../ui/SearchableSelect';

const REASONS: SubstituteReason[] = [
  'Sakit',
  'Izin',
  'Dinas Luar',
  'Keperluan Keluarga',
  'Lainnya',
];

export const SubstituteTab: React.FC = () => {
  const {
    data,
    currentUser,
    addSubstitute,
    updateSubstitute,
    reviewSubstitute,
    deleteSubstitute,
  } = useApp();
  const users = data?.users ?? [];
  const isAdmin = isAdminRole(currentUser?.role);
  const isGuru = currentUser?.role === 'guru';
  const canCreate = isAdmin || isGuru;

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
  const scheduleMap = useMemo(
    () => new Map(data.schedules.map((s) => [s.id, s])),
    [data.schedules],
  );

  // Guru hanya bisa mengajukan untuk slot jadwal miliknya sendiri
  const selectableSchedules = useMemo(() => {
    if (isGuru && currentUser) {
      return data.schedules.filter((sc) => sc.guruId === currentUser.id);
    }
    return data.schedules;
  }, [isGuru, currentUser, data.schedules]);

  const [modalOpen, setModalOpen] = useState(false);
  const [reviewing, setReviewing] = useState<SubstituteRecord | null>(null);
  const [reviewGuruId, setReviewGuruId] = useState('');
  const [reviewCatatan, setReviewCatatan] = useState('');
  const [deleting, setDeleting] = useState<SubstituteRecord | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | SubstituteStatus>('all');

  const [form, setForm] = useState<{
    tanggal: string;
    scheduleId: string;
    guruPenggantiId: string;
    alasan: SubstituteReason;
    materiTitipan: string;
  }>({
    tanggal: getTodayIso(),
    scheduleId: selectableSchedules[0]?.id ?? '',
    guruPenggantiId: teachers[1]?.id ?? teachers[0]?.id ?? '',
    alasan: 'Sakit',
    materiTitipan: '',
  });

  const selectedSchedule = scheduleMap.get(form.scheduleId);

  const getCandidatesForSchedule = (scheduleId?: string) => {
    const sc = scheduleId ? scheduleMap.get(scheduleId) : undefined;
    if (!sc) return [];
    return teachers
      .filter((t) => t.id !== sc.guruId)
      .map((t) => {
        const busySlot = data.schedules.find(
          (item) =>
            item.guruId === t.id &&
            item.hari === sc.hari &&
            item.jamKe === sc.jamKe,
        );
        return {
          teacher: t,
          busy: busySlot ? `Mengajar ${busySlot.kelas}` : null,
        };
      });
  };

  const candidateTeachers = useMemo(
    () => getCandidatesForSchedule(selectedSchedule?.id),
    [teachers, selectedSchedule, data.schedules],
  );

  const reviewCandidates = useMemo(
    () => getCandidatesForSchedule(reviewing?.scheduleId),
    [teachers, reviewing, data.schedules],
  );

  // Guru hanya melihat pengajuan miliknya atau tugas menggantikan untuk dirinya
  const scopedRecords = useMemo(() => {
    if (isGuru && currentUser) {
      return data.substitutes.filter(
        (s) => s.guruAsliId === currentUser.id || s.guruPenggantiId === currentUser.id,
      );
    }
    return data.substitutes;
  }, [data.substitutes, isGuru, currentUser]);

  const pendingCount = useMemo(
    () => scopedRecords.filter((s) => s.status === 'menunggu').length,
    [scopedRecords],
  );

  const filtered = useMemo(() => {
    return scopedRecords
      .filter((s) => statusFilter === 'all' || s.status === statusFilter)
      .sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  }, [scopedRecords, statusFilter]);

  const subPagination = usePagination(filtered, {
    initialPageSize: 10,
    resetKey: `${statusFilter}`,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSchedule || !form.guruPenggantiId) return;
    addSubstitute({
      tanggal: form.tanggal,
      scheduleId: selectedSchedule.id,
      guruAsliId: selectedSchedule.guruId,
      guruPenggantiId: form.guruPenggantiId,
      alasan: form.alasan,
      materiTitipan: form.materiTitipan.trim() || undefined,
      status: isAdmin ? 'disetujui' : 'menunggu',
    });
    setModalOpen(false);
    setForm((prev) => ({ ...prev, materiTitipan: '' }));
  };

  const openReviewModal = (rec: SubstituteRecord) => {
    setReviewing(rec);
    setReviewGuruId(rec.guruPenggantiId);
    setReviewCatatan(rec.catatanAdmin ?? '');
  };

  const renderStatus = (status: SubstituteStatus) => {
    switch (status) {
      case 'menunggu':
        return (
          <span className="inline-flex items-center gap-1 text-amber-800 font-medium">
            <Hourglass className="w-3.5 h-3.5" />
            Menunggu Persetujuan
          </span>
        );
      case 'disetujui':
        return (
          <span className="inline-flex items-center gap-1 text-emerald-800 font-medium">
            <Clock className="w-3.5 h-3.5" />
            Disetujui
          </span>
        );
      case 'selesai':
        return (
          <span className="inline-flex items-center gap-1 text-emerald-900 font-semibold">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Selesai
          </span>
        );
      case 'ditolak':
        return (
          <span className="inline-flex items-center gap-1 text-red-700 font-medium">
            <XCircle className="w-3.5 h-3.5" />
            Ditolak
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 text-slate-500 font-medium">
            <XCircle className="w-3.5 h-3.5" />
            Dibatalkan
          </span>
        );
    }
  };

  return (
    <div className="space-y-4">
      {pendingCount > 0 && (
        <div className="bg-amber-50/70 border border-amber-200 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-amber-900">
          <div className="flex items-center gap-2">
            <Hourglass className="w-4 h-4 shrink-0 text-amber-700" />
            <span>
              {isAdmin
                ? `Terdapat ${pendingCount} pengajuan guru pengganti menunggu persetujuan Anda.`
                : `Ada ${pendingCount} pengajuan Anda yang sedang menunggu persetujuan Super Admin.`}
            </span>
          </div>
          {statusFilter !== 'menunggu' && (
            <button
              type="button"
              onClick={() => setStatusFilter('menunggu')}
              className="text-[11px] font-semibold text-amber-900 underline self-start sm:self-auto whitespace-nowrap"
            >
              Tampilkan Menunggu
            </button>
          )}
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 p-0.5 bg-slate-100 rounded-lg self-start">
          {(
            [
              ['all', 'Semua'],
              ['menunggu', 'Menunggu'],
              ['disetujui', 'Disetujui'],
              ['selesai', 'Selesai'],
              ['ditolak', 'Ditolak'],
              ['dibatalkan', 'Dibatalkan'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setStatusFilter(key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                statusFilter === key
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {canCreate && (
          <button
            type="button"
            disabled={selectableSchedules.length === 0}
            onClick={() => {
              const firstSc = selectableSchedules[0];
              const freeSub = teachers.find((t) => t.id !== firstSc?.guruId);
              setForm({
                tanggal: getTodayIso(),
                scheduleId: firstSc?.id ?? '',
                guruPenggantiId: freeSub?.id ?? '',
                alasan: 'Sakit',
                materiTitipan: '',
              });
              setModalOpen(true);
            }}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950 disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            {isAdmin ? 'Atur Guru Pengganti' : 'Ajukan Guru Pengganti'}
          </button>
        )}
      </div>

      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState
            title="Belum ada pengajuan guru pengganti"
            description="Saat guru berhalangan hadir, ajukan guru pengganti agar kegiatan belajar kelas tetap berjalan dan disetujui Admin."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500">
                  <th className="py-3 px-5">Tanggal & Slot</th>
                  <th className="py-3 px-4">Kelas & Mapel</th>
                  <th className="py-3 px-4">Guru Berhalangan</th>
                  <th className="py-3 px-4">Guru Pengganti</th>
                  <th className="py-3 px-4">Materi & Catatan</th>
                  <th className="py-3 px-4">Status</th>
                  {canCreate && <th className="py-3 px-5 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {subPagination.paginatedItems.map((rec) => {
                  const sc = scheduleMap.get(rec.scheduleId);
                  const slotInfo = sc
                    ? JAM_SLOTS.find((j) => j.jamKe === sc.jamKe)
                    : undefined;
                  const subName = sc
                    ? subjectMap.get(sc.subjectId)?.nama ?? '-'
                    : '-';
                  const isOwnPending =
                    isGuru &&
                    currentUser &&
                    rec.guruAsliId === currentUser.id &&
                    rec.status === 'menunggu';
                  return (
                    <tr key={rec.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <p className="font-mono font-medium text-slate-900 tabular-nums">
                          {formatTanggal(rec.tanggal)}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {sc ? `${sc.hari} · ${slotInfo?.label ?? ''} (${slotInfo?.mulai ?? ''})` : '-'}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <p className="font-semibold text-slate-900">{subName}</p>
                        <p className="text-[11px] text-slate-500">Kelas {sc?.kelas ?? '-'}</p>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <p className="text-slate-800">
                          {teacherMap.get(rec.guruAsliId)?.nama ?? '-'}
                        </p>
                        <p className="text-[11px] text-amber-800">{rec.alasan}</p>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap font-medium text-emerald-900">
                        {teacherMap.get(rec.guruPenggantiId)?.nama ?? '-'}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 max-w-xs">
                        <p>{rec.materiTitipan || '-'}</p>
                        {rec.catatanAdmin && (
                          <p className="text-[11px] text-slate-500 mt-1">
                            Admin: {rec.catatanAdmin}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {renderStatus(rec.status)}
                        {rec.disetujuiOleh && rec.status !== 'menunggu' && (
                          <p className="text-[10px] text-slate-400 mt-0.5">
                            Oleh {rec.disetujuiOleh.split(',')[0]}
                          </p>
                        )}
                      </td>
                      {canCreate && (
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {isAdmin && rec.status === 'menunggu' && (
                              <button
                                type="button"
                                onClick={() => openReviewModal(rec)}
                                className="px-2.5 py-1 text-[11px] font-medium text-white bg-emerald-900 rounded-md hover:bg-emerald-950"
                              >
                                Tinjau
                              </button>
                            )}
                            {isAdmin && rec.status === 'disetujui' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateSubstitute(rec.id, { status: 'selesai' })
                                  }
                                  className="px-2.5 py-1 text-[11px] font-medium text-emerald-900 bg-white border border-emerald-700/40 rounded-md hover:bg-emerald-50"
                                >
                                  Tandai Selesai
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateSubstitute(rec.id, { status: 'dibatalkan' })
                                  }
                                  className="px-2.5 py-1 text-[11px] font-medium text-slate-600 bg-white border border-slate-200 rounded-md hover:bg-slate-50"
                                >
                                  Batalkan
                                </button>
                              </>
                            )}
                            {isOwnPending && (
                              <button
                                type="button"
                                onClick={() =>
                                  updateSubstitute(rec.id, { status: 'dibatalkan' })
                                }
                                className="px-2.5 py-1 text-[11px] font-medium text-slate-600 bg-white border border-slate-200 rounded-md hover:bg-slate-50"
                              >
                                Batalkan
                              </button>
                            )}
                            {(isAdmin || isOwnPending) && (
                              <button
                                type="button"
                                onClick={() => setDeleting(rec)}
                                aria-label="Hapus catatan"
                                className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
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
          page={subPagination.page}
          pageSize={subPagination.pageSize}
          totalItems={subPagination.totalItems}
          totalPages={subPagination.totalPages}
          startIndex={subPagination.startIndex}
          endIndex={subPagination.endIndex}
          onPageChange={subPagination.setPage}
          onPageSizeChange={subPagination.setPageSize}
          itemLabel="pengajuan"
        />
      </section>

      {/* Modal Tambah / Pengajuan */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={isAdmin ? 'Atur Guru Pengganti' : 'Ajukan Guru Pengganti'}
        subtitle={
          isAdmin
            ? 'Penugasan oleh Super Admin akan langsung berstatus Disetujui.'
            : 'Pengajuan akan masuk ke Super Admin untuk ditinjau dan disetujui terlebih dahulu.'
        }
        size="md"
      >
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Alasan Berhalangan
              </label>
              <select
                value={form.alasan}
                onChange={(e) =>
                  setForm({ ...form, alasan: e.target.value as SubstituteReason })
                }
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              >
                {REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">
              {isGuru ? 'Pilih Jadwal Mengajar Anda' : 'Pilih Sesi Jadwal yang Digantikan'}
            </label>
            <SearchableSelect
              required
              value={form.scheduleId}
              onChange={(val) => {
                const sc = scheduleMap.get(val);
                const firstAvail = teachers.find((t) => t.id !== sc?.guruId);
                setForm({
                  ...form,
                  scheduleId: val,
                  guruPenggantiId: firstAvail?.id ?? '',
                });
              }}
              placeholder="Pilih sesi jadwal..."
              searchPlaceholder="Cari hari, kelas, mapel, atau guru..."
              options={selectableSchedules.map((sc) => {
                const sb = subjectMap.get(sc.subjectId);
                const gr = teacherMap.get(sc.guruId);
                return {
                  value: sc.id,
                  label: `${sc.hari} Jam ${sc.jamKe} · ${sc.kelas} · ${sb?.nama ?? '-'}`,
                  description: `Pengampu: ${gr?.nama ?? '-'}`,
                  keywords: `${sc.hari} jam ${sc.jamKe} ${sc.kelas} ${sb?.nama ?? ''} ${gr?.nama ?? ''}`,
                };
              })}
            />
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Usulan Guru Pengganti
            </label>
            <SearchableSelect
              required
              value={form.guruPenggantiId}
              onChange={(val) => setForm({ ...form, guruPenggantiId: val })}
              placeholder="Pilih guru pengganti..."
              searchPlaceholder="Cari nama guru atau status ketersediaan..."
              options={candidateTeachers.map(({ teacher, busy }) => ({
                value: teacher.id,
                label: teacher.nama,
                description: busy ? `BENTROK (${busy})` : 'Tersedia (Kosong)',
                keywords: `${teacher.nama} ${busy ? 'bentrok' : 'tersedia kosong'}`,
              }))}
            />
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Materi / Tugas Titipan (Opsional)
            </label>
            <textarea
              rows={3}
              value={form.materiTitipan}
              onChange={(e) => setForm({ ...form, materiTitipan: e.target.value })}
              placeholder="Contoh: Kerjakan latihan soal halaman 45 dan kumpulkan di akhir jam..."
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
              {isAdmin ? 'Simpan & Setujui' : 'Kirim Pengajuan'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Tinjau Persetujuan Admin */}
      <Modal
        open={Boolean(reviewing)}
        onClose={() => setReviewing(null)}
        title="Tinjau Pengajuan Guru Pengganti"
        subtitle="Konfirmasi guru pengganti yang ditugaskan sebelum menyetujui."
        size="md"
      >
        {reviewing && (() => {
          const sc = scheduleMap.get(reviewing.scheduleId);
          const sb = sc ? subjectMap.get(sc.subjectId) : undefined;
          return (
            <div className="space-y-4 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                <p className="font-semibold text-slate-900">
                  {sb?.nama ?? '-'} · Kelas {sc?.kelas ?? '-'}
                </p>
                <p className="font-mono text-[11px] text-slate-600">
                  {formatTanggal(reviewing.tanggal)} · {sc ? `${sc.hari} Jam ke-${sc.jamKe}` : '-'}
                </p>
                <p className="text-slate-700">
                  Guru Berhalangan: <strong>{teacherMap.get(reviewing.guruAsliId)?.nama ?? '-'}</strong> ({reviewing.alasan})
                </p>
                {reviewing.materiTitipan && (
                  <p className="text-slate-600">
                    Materi Titipan: {reviewing.materiTitipan}
                  </p>
                )}
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Guru Pengganti (bisa diubah jika bentrok)
                </label>
                <SearchableSelect
                  value={reviewGuruId}
                  onChange={setReviewGuruId}
                  placeholder="Pilih guru pengganti..."
                  searchPlaceholder="Cari nama guru..."
                  options={reviewCandidates.map(({ teacher, busy }) => ({
                    value: teacher.id,
                    label: teacher.nama,
                    description: busy ? `BENTROK (${busy})` : 'Tersedia (Kosong)',
                    keywords: `${teacher.nama} ${busy ? 'bentrok' : 'tersedia kosong'}`,
                  }))}
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Catatan Admin (Opsional)
                </label>
                <textarea
                  rows={2}
                  value={reviewCatatan}
                  onChange={(e) => setReviewCatatan(e.target.value)}
                  placeholder="Contoh: Disetujui, mohon laporan mengajar diisi setelah kelas selesai."
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    reviewSubstitute(reviewing.id, 'ditolak', {
                      guruPenggantiId: reviewGuruId,
                      catatanAdmin: reviewCatatan,
                    });
                    setReviewing(null);
                  }}
                  className="px-4 py-2 font-medium text-red-700 bg-white border border-red-200 rounded-lg hover:bg-red-50"
                >
                  Tolak Pengajuan
                </button>
                <button
                  type="button"
                  onClick={() => {
                    reviewSubstitute(reviewing.id, 'disetujui', {
                      guruPenggantiId: reviewGuruId,
                      catatanAdmin: reviewCatatan,
                    });
                    setReviewing(null);
                  }}
                  className="px-4 py-2 font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950"
                >
                  Setujui Pengajuan
                </button>
              </div>
            </div>
          );
        })()}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && deleteSubstitute(deleting.id)}
        title="Hapus Catatan Guru Pengganti?"
        description="Catatan ini akan dihapus permanen dari riwayat penyesuaian JP."
        confirmLabel="Hapus"
      />
    </div>
  );
};
