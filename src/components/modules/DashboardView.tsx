import React, { useMemo } from 'react';
import {
  ArrowRight,
  BookOpenCheck,
  CalendarCheck2,
  GraduationCap,
  Wallet,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { PROGRAM_LIST, PROGRAMS, ROLE_META } from '../../types';
import {
  formatPeriode,
  formatRupiah,
  formatRupiahSingkat,
  formatTanggal,
} from '../../utils/format';
import {
  buildArrearsSummary,
  calculateStudentMonthlyFees,
  getInvoicePaymentSummary,
  getOverdueInfo,
} from '../../utils/fees';
import { InvoiceStatusText, ProgramListText } from '../ui/Primitives';

const MetricCell: React.FC<{
  label: string;
  value: string;
  note: string;
}> = ({ label, value, note }) => (
  <div className="bg-white p-5">
    <p className="text-xs font-medium text-slate-500">{label}</p>
    <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums tracking-tight">
      {value}
    </p>
    <p className="mt-1 text-xs text-slate-500">{note}</p>
  </div>
);

export const DashboardView: React.FC = () => {
  const {
    data,
    currentUser,
    setActiveMenu,
    waliChildren,
    selectedChildId,
    setSelectedChildId,
  } = useApp();

  if (!currentUser) return null;

  const role = currentUser.role;
  const studentMap = useMemo(() => {
    const map = new Map(data.students.map((s) => [s.id, s]));
    return map;
  }, [data.students]);

  const activeStudents = useMemo(
    () => data.students.filter((s) => s.status === 'aktif'),
    [data.students],
  );

  // Perhitungan ringkas untuk Admin & Keuangan
  const financeStats = useMemo(() => {
    const pendingPayments = data.payments.filter((p) => p.status === 'menunggu_verifikasi');
    const pendingVerify = data.invoices.filter((i) => i.status === 'menunggu_verifikasi');
    const unpaid = data.invoices.filter((i) => {
      const s = getInvoicePaymentSummary(i, data.payments);
      return s.remainingAfterPending > 0;
    });
    const paid = data.invoices.filter((i) => i.status === 'lunas');
    const totalPaid = data.payments
      .filter((p) => p.status === 'disetujui' && p.metode !== 'deposit')
      .reduce((s, p) => s + p.totalNominal, 0);
    const arrears = buildArrearsSummary(data.invoices, undefined, data.payments);
    const estimasiSppBulanan = activeStudents.reduce(
      (s, st) => s + calculateStudentMonthlyFees(st, data.feeItems, data.classrooms).total,
      0,
    );
    return {
      pendingPayments,
      pendingVerify,
      unpaid,
      paid,
      totalPaid,
      totalUnpaid: arrears.totalKewajiban,
      estimasiSppBulanan,
      overdueCount: arrears.overdueCount,
    };
  }, [data.invoices, data.payments, activeStudents, data.feeItems, data.classrooms]);

  // Statistik program — tarif dari master fee_items (fallback tarif default program)
  const programCounts = useMemo(
    () =>
      PROGRAM_LIST.map((p) => {
        const count = activeStudents.filter((s) => s.programs.includes(p.id)).length;
        const pct = activeStudents.length
          ? Math.round((count / activeStudents.length) * 100)
          : 0;
        const masterTarif = data.feeItems
          .filter(
            (f) =>
              f.aktif &&
              f.kategori === 'bulanan' &&
              f.targetMode === 'program' &&
              f.targetProgram === p.id,
          )
          .reduce((sum, f) => sum + f.nominalDefault, 0);
        return { ...p, count, pct, tarif: masterTarif || p.tarif };
      }),
    [activeStudents, data.feeItems],
  );

  // Dashboard khusus Wali Murid
  if (role === 'wali') {
    const targetChildren =
      selectedChildId === 'all'
        ? waliChildren
        : waliChildren.filter((c) => c.id === selectedChildId);
    const targetIds = new Set(targetChildren.map((c) => c.id));

    const myInvoices = data.invoices.filter((i) => targetIds.has(i.studentId));
    const myArrears = buildArrearsSummary(myInvoices, undefined, data.payments);
    const waitingInvoices = myInvoices.filter((i) => {
      const s = getInvoicePaymentSummary(i, data.payments);
      return s.pendingPaid > 0;
    });
    const totalDue = myArrears.totalKewajiban;

    const myHafalan = data.hafalanProgress.filter((h) => targetIds.has(h.studentId));
    const myAkademik = data.academicProgress.filter((a) => targetIds.has(a.studentId));
    const avgNilai =
      myAkademik.length > 0
        ? Math.round(myAkademik.reduce((s, a) => s + a.nilai, 0) / myAkademik.length)
        : 0;

    const myAttendance = data.attendance.filter((at) => targetIds.has(at.studentId));
    const hadirCount = myAttendance.filter((at) => at.status === 'hadir').length;
    const hadirPct =
      myAttendance.length > 0 ? Math.round((hadirCount / myAttendance.length) * 100) : 0;

    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-emerald-800">Ringkasan Wali Murid</p>
            <h2 className="mt-1 text-2xl font-semibold text-slate-900 tracking-tight">
              Assalamu’alaikum, {currentUser.nama}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Menampilkan data terpadu untuk{' '}
              {selectedChildId === 'all'
                ? `${waliChildren.length} putra/putri terdaftar`
                : targetChildren[0]?.nama}
              .
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveMenu('keuangan')}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950 transition-colors whitespace-nowrap shrink-0"
          >
            <Wallet className="w-3.5 h-3.5" />
            Lihat Tagihan & Bayar
          </button>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200 border border-slate-200 rounded-xl overflow-hidden">
          <MetricCell
            label="Tagihan Belum Lunas"
            value={formatRupiahSingkat(totalDue)}
            note={
              myArrears.overdueCount > 0
                ? `${myArrears.overdueCount} menunggak (${formatRupiahSingkat(myArrears.totalTunggakan)}) · ${waitingInvoices.length} diverifikasi`
                : `${myArrears.unpaidCount} perlu bayar · ${waitingInvoices.length} diverifikasi`
            }
          />
          <MetricCell
            label="Rata-Rata Akademik"
            value={myAkademik.length ? `${avgNilai}` : '-'}
            note={`Dari ${myAkademik.length} catatan nilai`}
          />
          <MetricCell
            label="Setoran Hafalan"
            value={`${myHafalan.length}`}
            note="Ziyadah, murojaah & tasmi’ tercatat"
          />
          <MetricCell
            label="Tingkat Kehadiran"
            value={myAttendance.length ? `${hadirPct}%` : '-'}
            note={`${hadirCount} hadir dari ${myAttendance.length} sesi`}
          />
        </div>

        {/* Kartu Daftar Anak */}
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Putra/Putri Terdaftar & Kombinasi Program
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Setiap anak memiliki perhitungan SPP otomatis sesuai program yang diikuti.
              </p>
            </div>
          </div>
          <div className="divide-y divide-slate-100">
            {waliChildren.map((child) => {
              const spp = calculateStudentMonthlyFees(child, data.feeItems, data.classrooms);
              const isFocused = selectedChildId === child.id;
              return (
                <div
                  key={child.id}
                  className={`px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors ${
                    isFocused ? 'bg-emerald-50/40' : 'hover:bg-slate-50/70'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                      <span>{child.nama}</span>
                      <span className="font-mono text-xs font-normal text-slate-400">
                        {child.nis}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                      <span>{child.kelas}</span>
                      {child.asrama && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{child.asrama}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <ProgramListText programs={child.programs} short={false} />
                    </div>
                  </div>
                  <div className="flex items-center justify-between md:justify-end gap-5 shrink-0">
                    <div className="text-left md:text-right">
                      <p className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                        {formatRupiah(spp.total)}
                        <span className="text-[11px] font-normal text-slate-500">/bln</span>
                      </p>
                      {spp.diskon > 0 && (
                        <p className="text-[11px] text-emerald-800">
                          Diskon {formatRupiah(spp.diskon)}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedChildId(isFocused ? 'all' : child.id)
                      }
                      className="px-3 py-1.5 text-xs font-medium text-emerald-900 bg-white border border-slate-200 rounded-lg hover:border-emerald-700 transition-colors whitespace-nowrap"
                    >
                      {isFocused ? 'Tampilkan Semua' : 'Fokus Anak Ini'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Tagihan Terbaru */}
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Tagihan Terkini</h3>
            <button
              type="button"
              onClick={() => setActiveMenu('keuangan')}
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-800 hover:text-emerald-950"
            >
              Semua Tagihan
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500">
                  <th className="py-3 px-5">Tagihan</th>
                  <th className="py-3 px-4">Anak</th>
                  <th className="py-3 px-4">Jatuh Tempo</th>
                  <th className="py-3 px-4 text-right">Nominal</th>
                  <th className="py-3 px-5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {myInvoices.slice(0, 5).map((inv) => {
                  const st = studentMap.get(inv.studentId);
                  const sum = getInvoicePaymentSummary(inv, data.payments);
                  const overdue = getOverdueInfo(
                    { status: sum.derivedStatus, jatuhTempo: inv.jatuhTempo },
                    undefined,
                    sum.remainingAfterPending,
                  );
                  return (
                    <tr key={inv.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-5 font-medium text-slate-900 whitespace-nowrap">
                        {inv.judul}
                      </td>
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                        {st?.nama ?? '-'}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <p className="text-slate-500 font-mono tabular-nums">
                          {formatTanggal(inv.jatuhTempo)}
                        </p>
                        {overdue.isOverdue && (
                          <p className="text-[10px] font-medium text-red-700 mt-0.5">
                            {overdue.label}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <p className="font-mono font-medium text-slate-900 tabular-nums">
                          {formatRupiah(inv.total)}
                        </p>
                        {sum.verifiedPaid > 0 && sum.remaining > 0 && (
                          <p className="text-[10px] font-mono text-sky-800">
                            Sisa {formatRupiahSingkat(sum.remaining)}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-5 text-right">
                        <InvoiceStatusText status={sum.derivedStatus} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    );
  }

  // Dashboard khusus Guru, Ustadz, atau Pelatih
  if (role === 'guru' || role === 'ustadz' || role === 'pelatih') {
    const allowedPrograms =
      role === 'guru'
        ? (['formal'] as const)
        : role === 'ustadz'
          ? (['pesantren', 'tahfidz'] as const)
          : (['sepak_bola'] as const);

    const scopedStudents = activeStudents.filter((s) =>
      s.programs.some((p) => (allowedPrograms as readonly string[]).includes(p)),
    );
    const scopedAttendance = data.attendance.filter((a) =>
      (allowedPrograms as readonly string[]).includes(a.sesi),
    );
    const hadir = scopedAttendance.filter((a) => a.status === 'hadir').length;
    const pct = scopedAttendance.length
      ? Math.round((hadir / scopedAttendance.length) * 100)
      : 0;

    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-emerald-800">{ROLE_META[role].jabatan}</p>
            <h2 className="mt-1 text-2xl font-semibold text-slate-900 tracking-tight">
              Selamat bertugas, {currentUser.nama}
            </h2>
            <p className="mt-1 text-sm text-slate-600">{ROLE_META[role].ringkas}.</p>
          </div>
          <div className="flex items-center gap-2">
            {role !== 'pelatih' && (
              <button
                type="button"
                onClick={() => setActiveMenu('progres')}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                <BookOpenCheck className="w-3.5 h-3.5" />
                Input Progres
              </button>
            )}
            <button
              type="button"
              onClick={() => setActiveMenu('absensi')}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950 transition-colors whitespace-nowrap"
            >
              <CalendarCheck2 className="w-3.5 h-3.5" />
              Isi Absensi
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px bg-slate-200 border border-slate-200 rounded-xl overflow-hidden">
          <MetricCell
            label="Santri/Siswa Binaan"
            value={`${scopedStudents.length}`}
            note={allowedPrograms.map((p) => PROGRAMS[p].nama).join(' & ')}
          />
          <MetricCell
            label="Tingkat Kehadiran Tercatat"
            value={scopedAttendance.length ? `${pct}%` : '-'}
            note={`${hadir} hadir dari ${scopedAttendance.length} catatan`}
          />
          <MetricCell
            label={
              role === 'guru'
                ? 'Total Nilai Akademik'
                : role === 'ustadz'
                  ? 'Setoran Hafalan & Baca'
                  : 'Jadwal Latihan Akademi'
            }
            value={
              role === 'guru'
                ? `${data.academicProgress.length}`
                : role === 'ustadz'
                  ? `${data.hafalanProgress.length + data.bacaProgress.length}`
                  : '3× / Minggu'
            }
            note={
              role === 'pelatih'
                ? 'Selasa, Kamis & Sabtu · 15.45 WIB'
                : 'Tersimpan lokal di perangkat ini'
            }
          />
        </div>

        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100">
            <h3 className="text-sm font-semibold text-slate-900">
              Daftar Santri/Siswa pada Unit Anda
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Hanya menampilkan siswa aktif yang terdaftar di sesi yang menjadi wewenang Anda.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500">
                  <th className="py-3 px-5">NIS</th>
                  <th className="py-3 px-4">Nama Siswa</th>
                  <th className="py-3 px-4">Kelas</th>
                  <th className="py-3 px-5">Program Diikuti</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {scopedStudents.map((st) => (
                  <tr key={st.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-5 font-mono text-slate-500 tabular-nums whitespace-nowrap">
                      {st.nis}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                      {st.nama}
                    </td>
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap">{st.kelas}</td>
                    <td className="py-3 px-5">
                      <ProgramListText programs={st.programs} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    );
  }

  // Dashboard Admin & Keuangan
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-emerald-800">{ROLE_META[role].jabatan}</p>
          <h2 className="mt-1 text-2xl font-semibold text-slate-900 tracking-tight">
            Ringkasan Operasional Lembaga
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Pantau kepesertaan 4 program, arus pembayaran SPP, dan antrean verifikasi transfer.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setActiveMenu('santri')}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <GraduationCap className="w-3.5 h-3.5" />
            Database Siswa
          </button>
          <button
            type="button"
            onClick={() => setActiveMenu('keuangan')}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950 transition-colors whitespace-nowrap"
          >
            <Wallet className="w-3.5 h-3.5" />
            Kelola SPP & Iuran
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200 border border-slate-200 rounded-xl overflow-hidden">
        <MetricCell
          label="Santri & Siswa Aktif"
          value={`${activeStudents.length}`}
          note={`Estimasi SPP ${formatRupiahSingkat(financeStats.estimasiSppBulanan)}/bln`}
        />
        <MetricCell
          label="Pembayaran Lunas"
          value={formatRupiahSingkat(financeStats.totalPaid)}
          note={`${financeStats.paid.length} transaksi terverifikasi`}
        />
        <MetricCell
          label="Menunggu Verifikasi"
          value={`${financeStats.pendingPayments.length}`}
          note="Transaksi / cicilan siap ditinjau"
        />
        <MetricCell
          label="Tunggakan Berjalan"
          value={formatRupiahSingkat(financeStats.totalUnpaid)}
          note={
            financeStats.overdueCount > 0
              ? `${financeStats.unpaid.length} belum lunas · ${financeStats.overdueCount} lewat jatuh tempo`
              : `${financeStats.unpaid.length} tagihan belum lunas`
          }
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Distribusi Peserta per Program */}
        <section className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Sebaran Program</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Basis tarif SPP bulanan per program
              </p>
            </div>
          </div>
          <div className="mt-5 space-y-4 flex-1">
            {programCounts.map((p) => (
              <div key={p.id}>
                <div className="flex items-baseline justify-between text-xs mb-1.5">
                  <span className="font-medium text-slate-800">{p.nama}</span>
                  <span className="font-mono text-slate-500 tabular-nums">
                    {p.count} siswa · {formatRupiahSingkat(p.tarif)}
                  </span>
                </div>
                <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-800 rounded-full transition-[width] duration-300"
                    style={{ width: `${p.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Antrean Verifikasi & Tagihan Terbaru */}
        <section className="lg:col-span-3 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Antrean Verifikasi Pembayaran
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Tinjau bukti transfer dari Wali Murid
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveMenu('keuangan')}
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-800 hover:text-emerald-950 whitespace-nowrap"
            >
              Buka Keuangan
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500">
                  <th className="py-3 px-5">Santri</th>
                  <th className="py-3 px-4">Tagihan</th>
                  <th className="py-3 px-4 text-right">Total</th>
                  <th className="py-3 px-5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {[...financeStats.pendingVerify, ...financeStats.unpaid]
                  .slice(0, 5)
                  .map((inv) => {
                    const st = studentMap.get(inv.studentId);
                    return (
                      <tr key={inv.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-5 font-medium text-slate-900 whitespace-nowrap">
                          {st?.nama ?? '-'}
                        </td>
                        <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                          {inv.tipe === 'spp' ? `SPP ${formatPeriode(inv.periode)}` : inv.judul}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-medium text-slate-900 tabular-nums whitespace-nowrap">
                          {formatRupiah(inv.total)}
                        </td>
                        <td className="py-3 px-5 text-right">
                          <InvoiceStatusText status={inv.status} />
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
};
