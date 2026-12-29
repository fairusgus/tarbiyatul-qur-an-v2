import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Clock,
  Cloud,
  Copy,
  ExternalLink,
  Eye,
  FilePlus2,
  Plus,
  QrCode,
  Receipt,
  Search,
  Smartphone,
  Trash2,
  Upload,
  Wallet,
  XCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  Invoice,
  InvoiceStatus,
  OptionalTargetMode,
  PROGRAM_LIST,
  PaymentProofFile,
  PaymentRecord,
  PaymentStatus,
  ProgramId,
  isAdminRole,
} from '../../types';
import {
  formatPeriode,
  formatRupiah,
  formatRupiahSingkat,
  formatTanggal,
  getTodayIso,
} from '../../utils/format';
import {
  buildArrearsSummary,
  calculateStudentMonthlyFees,
  getInvoicePaymentSummary,
  getOverdueInfo,
} from '../../utils/fees';
import {
  ConfirmDialog,
  EmptyState,
  InvoiceStatusText,
  Modal,
} from '../ui/Primitives';
import { PaymentModal } from './PaymentModal';
import { TablePagination, usePagination } from '../ui/Pagination';

const PaymentStatusText: React.FC<{ status: PaymentStatus }> = ({ status }) => {
  if (status === 'disetujui') {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-800 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        Disetujui
      </span>
    );
  }
  if (status === 'ditolak') {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-red-700 whitespace-nowrap">
        <XCircle className="w-3.5 h-3.5 shrink-0" />
        Ditolak
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-800 whitespace-nowrap">
      <Clock className="w-3.5 h-3.5 shrink-0" />
      Menunggu Verifikasi
    </span>
  );
};

const METHOD_LABEL = {
  transfer: 'Transfer / E-Wallet / QRIS',
  tunai: 'Tunai / Offline',
  deposit: 'Saldo Deposit',
} as const;

export const FinanceView: React.FC = () => {
  const {
    data,
    currentUser,
    waliChildren,
    selectedChildId,
    setActiveMenu,
    getAllowedMenus,
    generateMonthlySpp,
    createOptionalFee,
    submitPayment,
    verifyPaymentRecord,
    applyDepositToInvoice,
    deleteInvoice,
    showToast,
  } = useApp();

  if (!currentUser) return null;
  const isWali = currentUser.role === 'wali';
  const canManage = isAdminRole(currentUser.role) || currentUser.role === 'keuangan';
  const canOpenFeeSettings = getAllowedMenus(currentUser.role).includes('pengaturan_biaya');
  const canOpenPpdbDrive = getAllowedMenus(currentUser.role).includes('ppdb');

  const [tab, setTab] = useState<'tagihan' | 'riwayat'>('tagihan');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | InvoiceStatus>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'spp' | 'opsional'>('all');
  const [payStatusFilter, setPayStatusFilter] = useState<'all' | PaymentStatus>('all');

  // Pilihan multi-tagihan untuk bayar gabungan
  const [checkedInvoiceIds, setCheckedInvoiceIds] = useState<string[]>([]);

  // Modal pembayaran terpadu (cicilan / multi-bulan / multi-bukti / tunai / deposit)
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [payModalInitialIds, setPayModalInitialIds] = useState<string[]>([]);
  const [payModalDepositOnly, setPayModalDepositOnly] = useState(false);

  // Modal lain
  const [sppModalOpen, setSppModalOpen] = useState(false);
  const [sppPeriode, setSppPeriode] = useState('2027-01');
  const [sppDueDate, setSppDueDate] = useState('2027-01-10');

  const [optModalOpen, setOptModalOpen] = useState(false);
  const [optJudul, setOptJudul] = useState('');
  const [optNominal, setOptNominal] = useState(150000);
  const [optDueDate, setOptDueDate] = useState('2027-01-25');
  const [optKeterangan, setOptKeterangan] = useState('');
  const [optTargetMode, setOptTargetMode] = useState<OptionalTargetMode>('semua');
  const [optProgram, setOptProgram] = useState<ProgramId>('pesantren');
  const [optStudentIds, setOptStudentIds] = useState<string[]>([]);

  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [selectedPayment, setSelectedPayment] = useState<PaymentRecord | null>(null);
  const [verifyNote, setVerifyNote] = useState('');
  const [lightboxProof, setLightboxProof] = useState<PaymentProofFile | null>(null);
  const [deletingInv, setDeletingInv] = useState<Invoice | null>(null);

  const studentMap = useMemo(
    () => new Map(data.students.map((s) => [s.id, s])),
    [data.students],
  );
  const invoiceMap = useMemo(
    () => new Map(data.invoices.map((i) => [i.id, i])),
    [data.invoices],
  );
  const activePaymentChannels = useMemo(
    () =>
      data.paymentChannels
        .filter((c) => c.aktif)
        .sort((a, b) => Number(b.isDefault) - Number(a.isDefault)),
    [data.paymentChannels],
  );

  const handleCopyChannel = async (nomor: string, provider: string) => {
    const clean = nomor.replace(/\s+/g, '');
    try {
      await navigator.clipboard.writeText(clean);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = clean;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    showToast(`Nomor ${provider} berhasil disalin.`, 'sukses');
  };

  // Scope tagihan & siswa (Wali hanya melihat anak sendiri)
  const scopedStudents = useMemo(() => {
    if (!isWali) return data.students;
    if (selectedChildId === 'all') return waliChildren;
    return waliChildren.filter((c) => c.id === selectedChildId);
  }, [data.students, isWali, waliChildren, selectedChildId]);

  const scopedStudentIds = useMemo(
    () => new Set(scopedStudents.map((s) => s.id)),
    [scopedStudents],
  );

  const scopedInvoices = useMemo(() => {
    if (!isWali) return data.invoices;
    return data.invoices.filter((inv) => scopedStudentIds.has(inv.studentId));
  }, [data.invoices, isWali, scopedStudentIds]);

  const scopedPayments = useMemo(() => {
    const list = isWali
      ? data.payments.filter(
          (p) =>
            p.waliId === currentUser.id ||
            (p.studentIdForDeposit && scopedStudentIds.has(p.studentIdForDeposit)) ||
            p.allocations.some((a) => {
              const inv = invoiceMap.get(a.invoiceId);
              return inv ? scopedStudentIds.has(inv.studentId) : false;
            }),
        )
      : data.payments;
    return [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [data.payments, isWali, currentUser.id, scopedStudentIds, invoiceMap]);

  // Saldo deposit dalam scope
  const depositEntries = useMemo(() => {
    return scopedStudents
      .map((st) => ({
        student: st,
        saldo: Math.max(0, data.studentDeposits?.[st.id] ?? 0),
      }))
      .filter((e) => e.saldo > 0);
  }, [scopedStudents, data.studentDeposits]);

  const totalDeposit = useMemo(
    () => depositEntries.reduce((sum, e) => sum + e.saldo, 0),
    [depositEntries],
  );

  const invoiceSummaryMap = useMemo(() => {
    const map = new Map<string, ReturnType<typeof getInvoicePaymentSummary>>();
    for (const inv of scopedInvoices) {
      map.set(inv.id, getInvoicePaymentSummary(inv, data.payments));
    }
    return map;
  }, [scopedInvoices, data.payments]);

  const filteredInvoices = useMemo(() => {
    const q = query.trim().toLowerCase();
    return scopedInvoices.filter((inv) => {
      const sum = invoiceSummaryMap.get(inv.id);
      const status = sum?.derivedStatus ?? inv.status;
      if (statusFilter !== 'all' && status !== statusFilter) return false;
      if (typeFilter !== 'all' && inv.tipe !== typeFilter) return false;
      if (!q) return true;
      const st = studentMap.get(inv.studentId);
      return (
        inv.kode.toLowerCase().includes(q) ||
        inv.judul.toLowerCase().includes(q) ||
        (st?.nama ?? '').toLowerCase().includes(q)
      );
    });
  }, [scopedInvoices, invoiceSummaryMap, statusFilter, typeFilter, query, studentMap]);

  const invoicePagination = usePagination(filteredInvoices, {
    initialPageSize: 10,
    resetKey: `${query}|${statusFilter}|${typeFilter}|${selectedChildId}`,
  });

  const filteredPayments = useMemo(() => {
    const q = query.trim().toLowerCase();
    return scopedPayments.filter((p) => {
      if (payStatusFilter !== 'all' && p.status !== payStatusFilter) return false;
      if (!q) return true;
      const matchesCode = p.kode.toLowerCase().includes(q);
      const matchesNote = (p.catatan ?? '').toLowerCase().includes(q);
      const matchesInvoice = p.allocations.some((a) => {
        const inv = invoiceMap.get(a.invoiceId);
        if (!inv) return false;
        const st = studentMap.get(inv.studentId);
        return (
          inv.judul.toLowerCase().includes(q) ||
          (st?.nama ?? '').toLowerCase().includes(q)
        );
      });
      const matchesDepositStudent = p.studentIdForDeposit
        ? (studentMap.get(p.studentIdForDeposit)?.nama ?? '').toLowerCase().includes(q)
        : false;
      return matchesCode || matchesNote || matchesInvoice || matchesDepositStudent;
    });
  }, [scopedPayments, payStatusFilter, query, invoiceMap, studentMap]);

  const paymentPagination = usePagination(filteredPayments, {
    initialPageSize: 10,
    resetKey: `${query}|${payStatusFilter}|${selectedChildId}`,
  });

  const summary = useMemo(() => {
    let paid = 0;
    let pending = 0;
    let unpaid = 0;
    for (const inv of scopedInvoices) {
      const s = invoiceSummaryMap.get(inv.id);
      if (!s) continue;
      paid += s.verifiedPaid;
      pending += s.pendingPaid;
      unpaid += s.remainingAfterPending;
    }
    return { paid, pending, unpaid };
  }, [scopedInvoices, invoiceSummaryMap]);

  const arrears = useMemo(
    () => buildArrearsSummary(scopedInvoices, undefined, data.payments),
    [scopedInvoices, data.payments],
  );

  const pendingPaymentsCount = useMemo(
    () => scopedPayments.filter((p) => p.status === 'menunggu_verifikasi').length,
    [scopedPayments],
  );

  const checkedTotal = useMemo(() => {
    return checkedInvoiceIds.reduce((sum, id) => {
      const s = invoiceSummaryMap.get(id);
      return sum + (s?.remainingAfterPending ?? 0);
    }, 0);
  }, [checkedInvoiceIds, invoiceSummaryMap]);

  // Preview SPP Generate
  const sppPreview = useMemo(() => {
    const activeStudents = data.students.filter((s) => s.status === 'aktif');
    const existingKeys = new Set(
      data.invoices
        .filter((i) => i.tipe === 'spp' && i.periode === sppPeriode)
        .map((i) => i.studentId),
    );
    const toCreate = activeStudents.filter((s) => !existingKeys.has(s.id));
    const totalNominal = toCreate.reduce(
      (s, st) => s + calculateStudentMonthlyFees(st, data.feeItems, data.classrooms).total,
      0,
    );
    const totalDepositAuto = toCreate.reduce((s, st) => {
      const bill = calculateStudentMonthlyFees(st, data.feeItems, data.classrooms).total;
      const dep = Math.max(0, data.studentDeposits?.[st.id] ?? 0);
      return s + Math.min(bill, dep);
    }, 0);
    return {
      totalActive: activeStudents.length,
      alreadyExists: existingKeys.size,
      toCreate,
      totalNominal,
      totalDepositAuto,
    };
  }, [data.students, data.invoices, data.feeItems, data.classrooms, data.studentDeposits, sppPeriode]);

  const openPayModal = (invoiceIds: string[], depositOnly = false) => {
    setPayModalInitialIds(invoiceIds);
    setPayModalDepositOnly(depositOnly);
    setPayModalOpen(true);
  };

  const toggleCheckInvoice = (id: string) => {
    setCheckedInvoiceIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleOptSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!optJudul.trim() || optNominal <= 0) return;
    const count = createOptionalFee({
      judul: optJudul.trim(),
      nominal: Number(optNominal),
      jatuhTempo: optDueDate,
      keterangan: optKeterangan.trim(),
      targetMode: optTargetMode,
      targetProgram: optTargetMode === 'program' ? optProgram : undefined,
      targetStudentIds: optTargetMode === 'perorangan' ? optStudentIds : undefined,
    });
    if (count > 0) {
      setOptModalOpen(false);
      setOptJudul('');
      setOptKeterangan('');
      setOptStudentIds([]);
    }
  };

  const toggleOptStudent = (id: string) => {
    setOptStudentIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const selectedInvoiceSummary = selectedInvoice
    ? getInvoicePaymentSummary(selectedInvoice, data.payments)
    : null;
  const selectedInvoiceDeposit = selectedInvoice
    ? Math.max(0, data.studentDeposits?.[selectedInvoice.studentId] ?? 0)
    : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 tracking-tight">
            {isWali ? 'Tagihan & Pembayaran Anak' : 'SPP & Iuran Opsional'}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {isWali
              ? 'Bayar cicilan sebagian, gabung beberapa bulan/anak sekaligus, dan unggah lebih dari satu bukti transfer.'
              : 'Kelola SPP bulanan, verifikasi cicilan & multi-bukti transfer, catat bayar tunai, serta saldo deposit siswa.'}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => openPayModal([], true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <Wallet className="w-3.5 h-3.5 text-emerald-800" />
            {canManage ? 'Top-Up Deposit' : 'Bayar di Muka'}
          </button>
          {canManage ? (
            <>
              {canOpenFeeSettings && (
                <button
                  type="button"
                  onClick={() => setActiveMenu('pengaturan_biaya')}
                  className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
                >
                  <Receipt className="w-3.5 h-3.5" />
                  Pengaturan Biaya
                </button>
              )}
              {canOpenPpdbDrive && (
                <button
                  type="button"
                  onClick={() => setActiveMenu('ppdb')}
                  className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
                  title="Pengaturan Global Penyimpanan Google Drive via Apps Script"
                >
                  <Cloud className="w-3.5 h-3.5 text-emerald-800" />
                  Arsip Drive
                </button>
              )}
              <button
                type="button"
                onClick={() => openPayModal([], false)}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-emerald-900 bg-white border border-emerald-700/40 rounded-lg hover:bg-emerald-50 transition-colors whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Catat Pembayaran
              </button>
              <button
                type="button"
                onClick={() => setOptModalOpen(true)}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Iuran Opsional
              </button>
              <button
                type="button"
                onClick={() => setSppModalOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950 transition-colors whitespace-nowrap"
              >
                <FilePlus2 className="w-3.5 h-3.5" />
                Generate SPP
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() =>
                openPayModal(
                  checkedInvoiceIds.length > 0
                    ? checkedInvoiceIds
                    : scopedInvoices
                        .filter((inv) => {
                          const s = invoiceSummaryMap.get(inv.id);
                          return s && s.remainingAfterPending > 0;
                        })
                        .map((inv) => inv.id),
                  false,
                )
              }
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950 transition-colors whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              Bayar / Unggah Bukti
            </button>
          )}
        </div>
      </div>

      {/* Rekap Ringkas + Saldo Deposit */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200 border border-slate-200 rounded-xl overflow-hidden">
        <div className="bg-white p-4">
          <p className="text-xs text-slate-500">Terverifikasi (Lunas & Cicilan)</p>
          <p className="mt-1 font-mono text-xl font-semibold text-emerald-900 tabular-nums">
            {formatRupiahSingkat(summary.paid)}
          </p>
        </div>
        <div className="bg-white p-4">
          <p className="text-xs text-slate-500">Menunggu Verifikasi</p>
          <p className="mt-1 font-mono text-xl font-semibold text-amber-800 tabular-nums">
            {formatRupiahSingkat(summary.pending)}
          </p>
          {pendingPaymentsCount > 0 && (
            <p className="mt-0.5 text-[11px] text-amber-800">
              {pendingPaymentsCount} transaksi antre tinjau
            </p>
          )}
        </div>
        <div className="bg-white p-4">
          <p className="text-xs text-slate-500">Sisa Belum Dibayar</p>
          <p className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums">
            {formatRupiahSingkat(summary.unpaid)}
          </p>
          {arrears.overdueCount > 0 && (
            <p className="mt-0.5 text-[11px] font-medium text-red-700">
              {arrears.overdueCount} tunggakan lewat jatuh tempo
            </p>
          )}
        </div>
        <div className="bg-white p-4">
          <p className="text-xs text-slate-500">Saldo Deposit / Titipan</p>
          <p className="mt-1 font-mono text-xl font-semibold text-sky-900 tabular-nums">
            {formatRupiahSingkat(totalDeposit)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 truncate">
            {depositEntries.length > 0
              ? depositEntries
                  .slice(0, 2)
                  .map((d) => `${d.student.nama.split(' ')[0]} ${formatRupiahSingkat(d.saldo)}`)
                  .join(' · ')
              : 'Belum ada saldo tersimpan'}
          </p>
        </div>
      </div>

      {/* Ringkasan Akumulasi Tunggakan */}
      {arrears.unpaidCount > 0 && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <AlertCircle
                className={`w-4 h-4 shrink-0 mt-0.5 ${
                  arrears.overdueCount > 0 ? 'text-red-700' : 'text-amber-700'
                }`}
              />
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Ringkasan Akumulasi Tunggakan (Sisa Tagihan)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Cicilan yang sudah disetujui otomatis mengurangi sisa tunggakan. Tagihan lintas bulan terakumulasi di bawah.
                </p>
              </div>
            </div>
            <div className="text-left sm:text-right shrink-0">
              <p className="text-[11px] text-slate-500">Total Sisa Kewajiban</p>
              <p className="font-mono text-base font-semibold text-slate-900 tabular-nums">
                {formatRupiah(arrears.totalKewajiban)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-px bg-slate-200 border border-slate-200 rounded-lg overflow-hidden text-xs">
            <div className="bg-slate-50 px-3.5 py-2.5">
              <p className="text-[11px] text-slate-500">Tunggakan Lewat Jatuh Tempo</p>
              <p
                className={`mt-0.5 font-mono font-semibold tabular-nums ${
                  arrears.totalTunggakan > 0 ? 'text-red-700' : 'text-slate-700'
                }`}
              >
                {formatRupiah(arrears.totalTunggakan)}
              </p>
            </div>
            <div className="bg-slate-50 px-3.5 py-2.5">
              <p className="text-[11px] text-slate-500">Tagihan Berjalan</p>
              <p className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
                {formatRupiah(arrears.totalBerjalan)}
              </p>
            </div>
            <div className="bg-slate-50 px-3.5 py-2.5">
              <p className="text-[11px] text-slate-500">Jumlah Tagihan Terbuka</p>
              <p className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
                {arrears.unpaidCount} tagihan
                {arrears.overdueCount > 0 ? ` (${arrears.overdueCount} menunggak)` : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600">
            <span className="font-medium text-slate-700">Rincian sisa per bulan:</span>
            {arrears.periods.map((pg, idx) => (
              <React.Fragment key={pg.periode}>
                {idx > 0 && (
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                )}
                <span className="whitespace-nowrap">
                  <span className="font-medium text-slate-800">{pg.periodeLabel}:</span>{' '}
                  <span className="font-mono tabular-nums">{formatRupiah(pg.total)}</span>
                  {pg.isOverdue && (
                    <span className="text-red-700 font-medium"> (Tunggakan)</span>
                  )}
                </span>
              </React.Fragment>
            ))}
          </div>
        </section>
      )}

      {/* Kanal Pembayaran Resmi (untuk Wali Murid) */}
      {isWali && activePaymentChannels.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-semibold text-slate-900">
                Rekening, E-Wallet & QRIS Resmi Sekolah
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Salin nomor tujuan atau buka kode QRIS sebelum mengunggah bukti pembayaran.
              </p>
            </div>
            <span className="text-[11px] text-slate-500">
              {activePaymentChannels.length} kanal aktif
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            {activePaymentChannels.map((ch) => (
              <div
                key={ch.id}
                className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-2.5 text-xs"
              >
                <div className="min-w-0 space-y-0.5">
                  <p className="flex items-center gap-1.5 font-semibold text-slate-900 truncate">
                    {ch.tipe === 'ewallet' ? (
                      <Smartphone className="w-3.5 h-3.5 text-emerald-800 shrink-0" />
                    ) : ch.tipe === 'qris' ? (
                      <QrCode className="w-3.5 h-3.5 text-emerald-800 shrink-0" />
                    ) : (
                      <Building2 className="w-3.5 h-3.5 text-emerald-800 shrink-0" />
                    )}
                    <span className="truncate">{ch.provider}</span>
                  </p>
                  {ch.nomor && (
                    <p className="font-mono text-[11px] font-medium text-emerald-950 truncate">
                      {ch.nomor}
                    </p>
                  )}
                  <p className="text-[10px] text-slate-500 truncate">a.n. {ch.atasNama}</p>
                </div>
                {ch.tipe === 'qris' && ch.qrisDataUrl ? (
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxProof({
                        id: ch.id,
                        nama: `${ch.provider} — a.n. ${ch.atasNama}`,
                        dataUrl: ch.qrisDataUrl!,
                      })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-emerald-900 bg-white border border-emerald-700/30 rounded-md hover:bg-emerald-50 shrink-0"
                  >
                    <QrCode className="w-3 h-3" />
                    QRIS
                  </button>
                ) : ch.nomor ? (
                  <button
                    type="button"
                    onClick={() => handleCopyChannel(ch.nomor ?? '', ch.provider)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-100 shrink-0"
                  >
                    <Copy className="w-3 h-3" />
                    Salin
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Tab Switcher */}
      <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit">
        <button
          type="button"
          onClick={() => setTab('tagihan')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            tab === 'tagihan'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Daftar Tagihan ({scopedInvoices.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('riwayat')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            tab === 'riwayat'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Riwayat Pembayaran & Verifikasi
          {pendingPaymentsCount > 0 ? ` (${pendingPaymentsCount})` : ''}
        </button>
      </div>

      {/* Action bar saat beberapa tagihan dicentang */}
      {tab === 'tagihan' && checkedInvoiceIds.length > 0 && (
        <div className="bg-emerald-900 text-white rounded-xl px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs">
            <span className="font-semibold">{checkedInvoiceIds.length} tagihan dipilih</span>
            <span className="mx-2 text-emerald-300" aria-hidden="true">
              ·
            </span>
            <span>
              Total sisa:{' '}
              <strong className="font-mono">{formatRupiah(checkedTotal)}</strong>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCheckedInvoiceIds([])}
              className="px-3 py-1.5 text-xs font-medium text-emerald-100 hover:text-white"
            >
              Batal Pilih
            </button>
            <button
              type="button"
              onClick={() => openPayModal(checkedInvoiceIds, false)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-emerald-950 bg-white rounded-lg hover:bg-emerald-50"
            >
              <Upload className="w-3.5 h-3.5" />
              {canManage ? 'Catat Bayar Gabungan' : 'Bayar Gabungan / Cicil'}
            </button>
          </div>
        </div>
      )}

      {tab === 'tagihan' ? (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-wrap">
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Cari kode, nama santri, tagihan..."
                  className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-emerald-800"
                />
              </div>

              <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg">
                {(
                  [
                    ['all', 'Semua Jenis'],
                    ['spp', 'SPP'],
                    ['opsional', 'Iuran'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setTypeFilter(key)}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      typeFilter === key
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg overflow-x-auto max-w-full">
              {(
                [
                  ['all', 'Semua Status'],
                  ['menunggu_verifikasi', 'Verifikasi'],
                  ['sebagian', 'Cicilan'],
                  ['belum_bayar', 'Belum Bayar'],
                  ['lunas', 'Lunas'],
                  ['ditolak', 'Ditolak'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStatusFilter(key)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    statusFilter === key
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {filteredInvoices.length === 0 ? (
            <EmptyState
              title="Belum ada tagihan pada filter ini"
              description="Coba ubah filter status atau kata kunci pencarian."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500">
                    <th className="py-3 pl-5 pr-2 w-10">
                      <span className="sr-only">Pilih</span>
                    </th>
                    <th className="py-3 px-3">Kode & Tagihan</th>
                    <th className="py-3 px-4">Santri / Siswa</th>
                    <th className="py-3 px-4">Jatuh Tempo</th>
                    <th className="py-3 px-4 text-right">Total & Sisa</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {invoicePagination.paginatedItems.map((inv) => {
                    const st = studentMap.get(inv.studentId);
                    const sum = invoiceSummaryMap.get(inv.id)!;
                    const overdue = getOverdueInfo(
                      { status: sum.derivedStatus, jatuhTempo: inv.jatuhTempo },
                      undefined,
                      sum.remainingAfterPending,
                    );
                    const canSelect = sum.remainingAfterPending > 0;
                    const isChecked = checkedInvoiceIds.includes(inv.id);

                    return (
                      <tr
                        key={inv.id}
                        className={`hover:bg-slate-50/70 ${isChecked ? 'bg-emerald-50/40' : ''}`}
                      >
                        <td className="py-3.5 pl-5 pr-2">
                          <input
                            type="checkbox"
                            disabled={!canSelect}
                            checked={isChecked}
                            onChange={() => toggleCheckInvoice(inv.id)}
                            aria-label={`Pilih tagihan ${inv.judul}`}
                            className="accent-emerald-800 disabled:opacity-30"
                          />
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <p className="font-semibold text-slate-900">{inv.judul}</p>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            <span className="font-mono">{inv.kode}</span>
                            <span aria-hidden="true" className="mx-1.5 text-slate-300">
                              ·
                            </span>
                            <span>{inv.tipe === 'spp' ? 'SPP Bulanan' : 'Iuran Opsional'}</span>
                            {sum.relatedPayments.length > 0 && (
                              <>
                                <span aria-hidden="true" className="mx-1.5 text-slate-300">
                                  ·
                                </span>
                                <span>{sum.relatedPayments.length} transaksi</span>
                              </>
                            )}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <p className="font-medium text-slate-800">{st?.nama ?? '-'}</p>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {st?.kelas ?? '-'}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <p className="font-mono text-slate-600 tabular-nums">
                            {formatTanggal(inv.jatuhTempo)}
                          </p>
                          {overdue.label && (
                            <p
                              className={`text-[10px] mt-0.5 ${
                                overdue.isOverdue
                                  ? 'font-medium text-red-700'
                                  : 'text-slate-400'
                              }`}
                            >
                              {overdue.label}
                            </p>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <p className="font-mono font-semibold text-slate-900 tabular-nums">
                            {formatRupiah(inv.total)}
                          </p>
                          {sum.verifiedPaid > 0 && sum.remaining > 0 && (
                            <p className="text-[10px] font-mono text-sky-800 mt-0.5">
                              Cicil {formatRupiahSingkat(sum.verifiedPaid)} · Sisa{' '}
                              {formatRupiahSingkat(sum.remaining)}
                            </p>
                          )}
                          {sum.pendingPaid > 0 && (
                            <p className="text-[10px] font-mono text-amber-800 mt-0.5">
                              Antre verifikasi {formatRupiahSingkat(sum.pendingPaid)}
                            </p>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          <InvoiceStatusText status={sum.derivedStatus} />
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {sum.remaining > 0 && sum.remainingAfterPending > 0 && (
                              <button
                                type="button"
                                onClick={() => openPayModal([inv.id], false)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950 transition-colors"
                              >
                                <Upload className="w-3.5 h-3.5" />
                                {sum.verifiedPaid > 0 ? 'Bayar Sisa' : canManage ? 'Catat Bayar' : 'Bayar / Cicil'}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedInvoice(inv);
                                setVerifyNote('');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              Detail
                            </button>
                            {canManage && (
                              <button
                                type="button"
                                onClick={() => setDeletingInv(inv)}
                                aria-label="Hapus tagihan"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-red-700 hover:bg-red-50 transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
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
            page={invoicePagination.page}
            pageSize={invoicePagination.pageSize}
            totalItems={invoicePagination.totalItems}
            totalPages={invoicePagination.totalPages}
            startIndex={invoicePagination.startIndex}
            endIndex={invoicePagination.endIndex}
            onPageChange={invoicePagination.setPage}
            onPageSizeChange={invoicePagination.setPageSize}
            itemLabel="tagihan"
          />
        </section>
      ) : (
        /* Tab Riwayat Pembayaran & Verifikasi Multi-Bukti */
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari kode transaksi, santri, catatan..."
                className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-emerald-800"
              />
            </div>

            <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg w-fit">
              {(
                [
                  ['all', 'Semua'],
                  ['menunggu_verifikasi', 'Menunggu'],
                  ['disetujui', 'Disetujui'],
                  ['ditolak', 'Ditolak'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setPayStatusFilter(key)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    payStatusFilter === key
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {filteredPayments.length === 0 ? (
            <EmptyState
              title="Belum ada transaksi pembayaran"
              description="Setiap cicilan, pelunasan gabungan, pembayaran tunai, atau top-up deposit akan tercatat di sini."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500">
                    <th className="py-3 px-5">Kode & Tanggal</th>
                    <th className="py-3 px-4">Alokasi Tagihan / Deposit</th>
                    <th className="py-3 px-4">Metode & Bukti</th>
                    <th className="py-3 px-4 text-right">Nominal</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {paymentPagination.paginatedItems.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <p className="font-mono font-semibold text-slate-900">{p.kode}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {formatTanggal(p.tanggalBayar)}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 min-w-[220px]">
                        <div className="space-y-0.5">
                          {p.allocations.map((a) => {
                            const inv = invoiceMap.get(a.invoiceId);
                            const st = inv ? studentMap.get(inv.studentId) : undefined;
                            return (
                              <p key={a.invoiceId} className="text-slate-700 truncate">
                                <span className="font-medium text-slate-900">
                                  {inv?.judul ?? 'Tagihan dihapus'}
                                </span>{' '}
                                <span className="text-[11px] text-slate-500">
                                  ({st?.nama.split(' ')[0] ?? '-'} ·{' '}
                                  <span className="font-mono">{formatRupiahSingkat(a.nominal)}</span>)
                                </span>
                              </p>
                            );
                          })}
                          {p.depositAdded > 0 && (
                            <p className="text-[11px] text-sky-800 font-medium">
                              + Saldo Deposit{' '}
                              {p.studentIdForDeposit
                                ? `(${studentMap.get(p.studentIdForDeposit)?.nama.split(' ')[0]})`
                                : ''}
                              : <span className="font-mono">{formatRupiah(p.depositAdded)}</span>
                            </p>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-600">
                        <p className="whitespace-nowrap">{METHOD_LABEL[p.metode]}</p>
                        {p.paymentChannelLabel && (
                          <p className="text-[11px] font-medium text-emerald-900 mt-0.5 truncate max-w-[220px]">
                            {p.paymentChannelLabel}
                          </p>
                        )}
                        <p className="text-[11px] text-slate-400 mt-0.5 whitespace-nowrap">
                          {p.proofs.length > 0
                            ? `${p.proofs.length} berkas bukti`
                            : 'Tanpa lampiran'}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatRupiah(p.totalNominal)}
                      </td>
                      <td className="py-3.5 px-4">
                        <PaymentStatusText status={p.status} />
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedPayment(p);
                            setVerifyNote(p.catatanVerifikasi ?? '');
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          {canManage && p.status === 'menunggu_verifikasi'
                            ? 'Verifikasi'
                            : 'Lihat'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <TablePagination
            page={paymentPagination.page}
            pageSize={paymentPagination.pageSize}
            totalItems={paymentPagination.totalItems}
            totalPages={paymentPagination.totalPages}
            startIndex={paymentPagination.startIndex}
            endIndex={paymentPagination.endIndex}
            onPageChange={paymentPagination.setPage}
            onPageSizeChange={paymentPagination.setPageSize}
            itemLabel="transaksi"
          />
        </section>
      )}

      {/* Modal Pembayaran Terpadu (Cicilan, Multi-Bulan, Multi-Bukti, Deposit, Tunai) */}
      <PaymentModal
        open={payModalOpen}
        onClose={() => {
          setPayModalOpen(false);
          setCheckedInvoiceIds([]);
        }}
        scopedInvoices={scopedInvoices}
        students={scopedStudents}
        payments={data.payments}
        paymentChannels={data.paymentChannels}
        initialInvoiceIds={payModalInitialIds}
        depositOnly={payModalDepositOnly}
        canManage={canManage}
        onSubmit={submitPayment}
      />

      {/* Modal Detail Tagihan + Riwayat Cicilan & Multi-Bukti */}
      <Modal
        open={Boolean(selectedInvoice)}
        onClose={() => setSelectedInvoice(null)}
        title={selectedInvoice?.judul ?? 'Detail Tagihan'}
        subtitle={
          selectedInvoice
            ? `${selectedInvoice.kode} · ${studentMap.get(selectedInvoice.studentId)?.nama ?? '-'}`
            : ''
        }
        size="lg"
      >
        {selectedInvoice && selectedInvoiceSummary && (
          <div className="space-y-5 text-xs">
            <div className="flex items-center justify-between py-2 border-b border-slate-100">
              <span className="text-slate-500">Status Pembayaran</span>
              <InvoiceStatusText status={selectedInvoiceSummary.derivedStatus} />
            </div>

            {getOverdueInfo(
              {
                status: selectedInvoiceSummary.derivedStatus,
                jatuhTempo: selectedInvoice.jatuhTempo,
              },
              undefined,
              selectedInvoiceSummary.remainingAfterPending,
            ).isOverdue && (
              <div className="px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-red-800 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>
                  <span className="font-semibold">
                    {
                      getOverdueInfo(
                        {
                          status: selectedInvoiceSummary.derivedStatus,
                          jatuhTempo: selectedInvoice.jatuhTempo,
                        },
                        undefined,
                        selectedInvoiceSummary.remainingAfterPending,
                      ).label
                    }
                  </span>{' '}
                  — jatuh tempo {formatTanggal(selectedInvoice.jatuhTempo)}.
                </span>
              </div>
            )}

            {/* 4-Angka Transparan Cicilan */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-slate-200 border border-slate-200 rounded-lg overflow-hidden">
              <div className="bg-slate-50 p-3">
                <p className="text-[10px] text-slate-500">Total Tagihan</p>
                <p className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
                  {formatRupiah(selectedInvoiceSummary.total)}
                </p>
              </div>
              <div className="bg-slate-50 p-3">
                <p className="text-[10px] text-slate-500">Terverifikasi</p>
                <p className="mt-0.5 font-mono font-semibold text-emerald-800 tabular-nums">
                  {formatRupiah(selectedInvoiceSummary.verifiedPaid)}
                </p>
              </div>
              <div className="bg-slate-50 p-3">
                <p className="text-[10px] text-slate-500">Antre Verifikasi</p>
                <p className="mt-0.5 font-mono font-semibold text-amber-800 tabular-nums">
                  {formatRupiah(selectedInvoiceSummary.pendingPaid)}
                </p>
              </div>
              <div className="bg-slate-50 p-3">
                <p className="text-[10px] text-slate-500">Sisa Perlu Bayar</p>
                <p className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
                  {formatRupiah(selectedInvoiceSummary.remainingAfterPending)}
                </p>
              </div>
            </div>

            {/* Tombol Pakai Deposit & Tambah Cicilan */}
            {selectedInvoiceSummary.remainingAfterPending > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const id = selectedInvoice.id;
                    setSelectedInvoice(null);
                    openPayModal([id], false);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {selectedInvoiceSummary.verifiedPaid > 0
                    ? 'Unggah Cicilan / Pelunasan'
                    : 'Bayar / Unggah Bukti'}
                </button>
                {selectedInvoiceDeposit > 0 && (
                  <button
                    type="button"
                    onClick={() => applyDepositToInvoice(selectedInvoice.id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-sky-900 bg-sky-50 border border-sky-200 rounded-lg hover:bg-sky-100"
                  >
                    <Wallet className="w-3.5 h-3.5" />
                    Gunakan Saldo Deposit ({formatRupiah(Math.min(selectedInvoiceDeposit, selectedInvoiceSummary.remainingAfterPending))})
                  </button>
                )}
              </div>
            )}

            {/* Rincian Tagihan (Snapshot) */}
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5">
              <p className="font-semibold text-slate-800 mb-2">Rincian Komponen Tagihan</p>
              {selectedInvoice.rincian.map((item) => (
                <div key={item.label} className="flex justify-between text-slate-700">
                  <span>{item.label}</span>
                  <span className="font-mono tabular-nums">{formatRupiah(item.nominal)}</span>
                </div>
              ))}
              {selectedInvoice.diskon > 0 && (
                <div className="flex justify-between text-emerald-800">
                  <span>Potongan Diskon</span>
                  <span className="font-mono tabular-nums">
                    -{formatRupiah(selectedInvoice.diskon)}
                  </span>
                </div>
              )}
              <div className="pt-2 mt-2 border-t border-slate-200 flex justify-between font-semibold text-slate-900">
                <span>Total Tagihan</span>
                <span className="font-mono text-sm tabular-nums">
                  {formatRupiah(selectedInvoice.total)}
                </span>
              </div>
            </div>

            {/* Riwayat Cicilan & Multi-Bukti Transfer */}
            <div className="space-y-2.5">
              <p className="font-semibold text-slate-900">
                Riwayat Cicilan & Bukti Transfer ({selectedInvoiceSummary.relatedPayments.length})
              </p>

              {selectedInvoiceSummary.relatedPayments.length === 0 ? (
                <p className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-500">
                  Belum ada pembayaran atau bukti transfer yang masuk untuk tagihan ini.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {selectedInvoiceSummary.relatedPayments.map((pay) => {
                    const alloc = pay.allocations
                      .filter((a) => a.invoiceId === selectedInvoice.id)
                      .reduce((s, a) => s + a.nominal, 0);
                    return (
                      <div
                        key={pay.id}
                        className="p-3.5 rounded-lg border border-slate-200 bg-white space-y-2.5"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <p className="font-semibold text-slate-900">
                              <span className="font-mono">{pay.kode}</span>
                              <span className="mx-1.5 text-slate-300" aria-hidden="true">
                                ·
                              </span>
                              <span>{METHOD_LABEL[pay.metode]}</span>
                            </p>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              Tanggal: {formatTanggal(pay.tanggalBayar)} · Dialokasikan:{' '}
                              <span className="font-mono font-semibold text-slate-800">
                                {formatRupiah(alloc)}
                              </span>
                            </p>
                            {pay.paymentChannelLabel && (
                              <p className="text-[11px] font-medium text-emerald-900 mt-0.5">
                                Tujuan: {pay.paymentChannelLabel}
                              </p>
                            )}
                          </div>
                          <PaymentStatusText status={pay.status} />
                        </div>

                        {pay.catatan && (
                          <p className="text-[11px] text-slate-600">Catatan: {pay.catatan}</p>
                        )}
                        {pay.catatanVerifikasi && (
                          <p className="text-[11px] text-slate-500 bg-slate-50 px-2.5 py-1.5 rounded border border-slate-100">
                            Verifikasi: {pay.catatanVerifikasi}
                            {pay.diverifikasiOleh ? ` — ${pay.diverifikasiOleh}` : ''}
                          </p>
                        )}

                        {pay.proofs.length > 0 && (
                          <div className="flex flex-wrap gap-2">
                            {pay.proofs.map((pf) => (
                              <button
                                key={pf.id}
                                type="button"
                                onClick={() => setLightboxProof(pf)}
                                className="group border border-slate-200 rounded-lg overflow-hidden bg-slate-50 hover:border-emerald-700 transition-colors"
                              >
                                <img
                                  src={pf.dataUrl}
                                  alt={pf.nama}
                                  className="w-24 h-16 object-cover"
                                />
                                <p className="px-1.5 py-0.5 text-[10px] text-slate-600 max-w-24 truncate">
                                  {pf.nama}
                                </p>
                              </button>
                            ))}
                          </div>
                        )}

                        {canManage && pay.status === 'menunggu_verifikasi' && (
                          <div className="flex items-center justify-end gap-2 pt-1.5 border-t border-slate-100">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedPayment(pay);
                                setVerifyNote('');
                              }}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-medium text-white bg-emerald-900 rounded-md hover:bg-emerald-950"
                            >
                              Tinjau & Verifikasi
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Modal Detail & Verifikasi 1 Transaksi Pembayaran */}
      <Modal
        open={Boolean(selectedPayment)}
        onClose={() => setSelectedPayment(null)}
        title={selectedPayment ? `Transaksi ${selectedPayment.kode}` : 'Detail Transaksi'}
        subtitle={
          selectedPayment
            ? `${METHOD_LABEL[selectedPayment.metode]} · ${formatTanggal(selectedPayment.tanggalBayar)}`
            : ''
        }
        size="lg"
      >
        {selectedPayment && (
          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between py-2 border-b border-slate-100">
              <span className="text-slate-500">Status Transaksi</span>
              <PaymentStatusText status={selectedPayment.status} />
            </div>

            {selectedPayment.paymentChannelLabel && (
              <div className="px-3.5 py-2.5 rounded-lg bg-emerald-50/70 border border-emerald-200/80 flex flex-wrap items-center justify-between gap-2 text-emerald-950">
                <span className="text-[11px] text-emerald-900">Kanal Tujuan Dana (Mutasi)</span>
                <span className="font-mono font-semibold text-xs">
                  {selectedPayment.paymentChannelLabel}
                </span>
              </div>
            )}

            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
              <p className="font-semibold text-slate-900 mb-1">Alokasi Dana</p>
              {selectedPayment.allocations.map((a) => {
                const inv = invoiceMap.get(a.invoiceId);
                const st = inv ? studentMap.get(inv.studentId) : undefined;
                return (
                  <div key={a.invoiceId} className="flex justify-between text-slate-700">
                    <span>
                      {inv?.judul ?? 'Tagihan dihapus'} ({st?.nama ?? '-'})
                    </span>
                    <span className="font-mono tabular-nums">{formatRupiah(a.nominal)}</span>
                  </div>
                );
              })}
              {selectedPayment.depositAdded > 0 && (
                <div className="flex justify-between text-sky-900 font-medium">
                  <span>
                    Masuk Saldo Deposit{' '}
                    {selectedPayment.studentIdForDeposit
                      ? `(${studentMap.get(selectedPayment.studentIdForDeposit)?.nama ?? '-'})`
                      : ''}
                  </span>
                  <span className="font-mono tabular-nums">
                    {formatRupiah(selectedPayment.depositAdded)}
                  </span>
                </div>
              )}
              <div className="pt-2 mt-2 border-t border-slate-200 flex justify-between font-semibold text-slate-900">
                <span>Total Nominal Transaksi</span>
                <span className="font-mono text-sm tabular-nums">
                  {formatRupiah(selectedPayment.totalNominal)}
                </span>
              </div>
            </div>

            {selectedPayment.catatan && (
              <p className="text-slate-600">
                <span className="font-semibold text-slate-900">Catatan:</span>{' '}
                {selectedPayment.catatan}
              </p>
            )}

            {selectedPayment.proofs.length > 0 && (
              <div className="space-y-2">
                <p className="font-semibold text-slate-900">
                  Lampiran Bukti Transfer ({selectedPayment.proofs.length})
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {selectedPayment.proofs.map((pf) => (
                    <div
                      key={pf.id}
                      className="border border-slate-200 rounded-lg overflow-hidden bg-slate-50 flex flex-col"
                    >
                      <button
                        type="button"
                        onClick={() => setLightboxProof(pf)}
                        className="text-left hover:opacity-95 transition-opacity"
                      >
                        <img
                          src={pf.dataUrl}
                          alt={pf.nama}
                          className="w-full h-44 object-contain bg-white"
                        />
                      </button>
                      <div className="px-3 py-2 border-t border-slate-100 bg-white flex items-center justify-between gap-2 text-[11px]">
                        <span className="text-slate-600 truncate">{pf.nama}</span>
                        {pf.driveUrl ? (
                          <a
                            href={pf.driveUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-medium text-emerald-800 hover:underline shrink-0"
                          >
                            <Cloud className="w-3 h-3" />
                            Drive
                          </a>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {selectedPayment.catatanVerifikasi && selectedPayment.status !== 'menunggu_verifikasi' && (
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-slate-700">
                <p className="font-semibold text-slate-900">Catatan Verifikasi</p>
                <p className="mt-1">{selectedPayment.catatanVerifikasi}</p>
                {selectedPayment.diverifikasiOleh && (
                  <p className="mt-1 text-[11px] text-slate-500">
                    Oleh {selectedPayment.diverifikasiOleh}
                    {selectedPayment.tanggalVerifikasi
                      ? ` · ${formatTanggal(selectedPayment.tanggalVerifikasi)}`
                      : ''}
                  </p>
                )}
              </div>
            )}

            {canManage && selectedPayment.status === 'menunggu_verifikasi' && (
              <div className="pt-3 border-t border-slate-100 space-y-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Catatan Verifikasi Bendahara
                  </label>
                  <input
                    type="text"
                    value={verifyNote}
                    onChange={(e) => setVerifyNote(e.target.value)}
                    placeholder="Contoh: Dana masuk sesuai mutasi BSI / Foto struk kurang jelas"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                  />
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      verifyPaymentRecord(selectedPayment.id, 'ditolak', verifyNote);
                      setSelectedPayment(null);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 font-medium text-red-700 bg-white border border-red-200 rounded-lg hover:bg-red-50"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    Tolak Transaksi
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      verifyPaymentRecord(selectedPayment.id, 'disetujui', verifyNote);
                      setSelectedPayment(null);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Setujui Pembayaran
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Lightbox Perbesar Bukti Transfer */}
      <Modal
        open={Boolean(lightboxProof)}
        onClose={() => setLightboxProof(null)}
        title={lightboxProof?.nama ?? 'Bukti Transfer'}
        size="lg"
      >
        {lightboxProof && (
          <div className="space-y-3">
            <div className="flex justify-center bg-slate-50 rounded-lg p-3 border border-slate-200">
              <img
                src={lightboxProof.dataUrl}
                alt={lightboxProof.nama}
                className="max-h-[70vh] w-auto object-contain rounded"
              />
            </div>
            {(lightboxProof.driveFolderPath || lightboxProof.driveUrl) && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 px-1">
                <span className="font-mono text-[11px] truncate">
                  {lightboxProof.driveFolderPath ?? 'Arsip Google Drive'}
                </span>
                {lightboxProof.driveUrl && (
                  <a
                    href={lightboxProof.driveUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 font-medium text-emerald-800 hover:underline shrink-0"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Buka di Google Drive
                  </a>
                )}
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Modal Generate SPP Bulanan */}
      <Modal
        open={sppModalOpen}
        onClose={() => setSppModalOpen(false)}
        title="Generate Tagihan SPP Bulanan"
        subtitle="Sistem menghitung tarif per jenjang/tingkat & otomatis memotong Saldo Deposit bila tersedia."
        size="lg"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Periode Bulan
              </label>
              <input
                type="month"
                value={sppPeriode}
                onChange={(e) => setSppPeriode(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Tanggal Jatuh Tempo
              </label>
              <input
                type="date"
                value={sppDueDate}
                onChange={(e) => setSppDueDate(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
          </div>

          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-2">
            <div className="flex justify-between">
              <span className="text-slate-600">Santri Aktif</span>
              <span className="font-mono font-semibold text-slate-900">
                {sppPreview.totalActive} siswa
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">
                Sudah Memiliki Tagihan {formatPeriode(sppPeriode)}
              </span>
              <span className="font-mono text-slate-600">
                {sppPreview.alreadyExists} siswa (dilewati)
              </span>
            </div>
            {sppPreview.totalDepositAuto > 0 && (
              <div className="flex justify-between text-sky-900">
                <span>Akan Terpotong Otomatis dari Deposit</span>
                <span className="font-mono font-semibold">
                  -{formatRupiah(sppPreview.totalDepositAuto)}
                </span>
              </div>
            )}
            <div className="pt-2 border-t border-slate-200 flex justify-between font-semibold text-slate-900">
              <span>Akan Diterbitkan ({sppPreview.toCreate.length} tagihan)</span>
              <span className="font-mono tabular-nums text-emerald-900">
                {formatRupiah(sppPreview.totalNominal)}
              </span>
            </div>
          </div>

          {sppPreview.toCreate.length > 0 && (
            <div className="max-h-56 overflow-y-auto border border-slate-200 rounded-lg divide-y divide-slate-100 text-xs">
              {sppPreview.toCreate.map((st) => {
                const c = calculateStudentMonthlyFees(st, data.feeItems, data.classrooms);
                const tierNote = c.rincian.find((r) => r.isTierOverride)?.tierLabel;
                const dep = Math.min(c.total, Math.max(0, data.studentDeposits?.[st.id] ?? 0));
                return (
                  <div
                    key={st.id}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900 truncate">{st.nama}</p>
                      <p className="text-[11px] text-slate-500">
                        {c.rincian.length} komponen
                        {tierNote ? ` · tarif ${tierNote}` : ''}
                        {c.diskon > 0 ? ` · diskon ${formatRupiah(c.diskon)}` : ''}
                        {dep > 0 ? ` · potong deposit ${formatRupiah(dep)}` : ''}
                      </p>
                    </div>
                    <span className="font-mono font-medium text-slate-900 tabular-nums shrink-0">
                      {formatRupiah(c.total)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setSppModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={sppPreview.toCreate.length === 0}
              onClick={() => {
                generateMonthlySpp(sppPeriode, sppDueDate);
                setSppModalOpen(false);
              }}
              className="px-4 py-2 text-xs font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Terbitkan {sppPreview.toCreate.length} Tagihan
            </button>
          </div>
        </div>
      </Modal>

      {/* Modal Buat Iuran Opsional */}
      <Modal
        open={optModalOpen}
        onClose={() => setOptModalOpen(false)}
        title="Buat Iuran Opsional Baru"
        subtitle="Targetkan tagihan untuk semua santri, per program, atau santri perorangan."
        size="lg"
      >
        <form onSubmit={handleOptSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nama Iuran
              </label>
              <input
                type="text"
                required
                value={optJudul}
                onChange={(e) => setOptJudul(e.target.value)}
                placeholder="Contoh: Rihlah & Study Tour Semester Genap"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nominal per Santri (Rp)
              </label>
              <input
                type="number"
                required
                min={1000}
                step={5000}
                value={optNominal}
                onChange={(e) => setOptNominal(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Jatuh Tempo
              </label>
              <input
                type="date"
                required
                value={optDueDate}
                onChange={(e) => setOptDueDate(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Keterangan Rincian (Opsional)
              </label>
              <input
                type="text"
                value={optKeterangan}
                onChange={(e) => setOptKeterangan(e.target.value)}
                placeholder="Contoh: Transportasi, konsumsi & dokumentasi"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-2">
              Target Penerima Tagihan
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ['semua', 'Semua Santri'],
                  ['program', 'Per Program'],
                  ['perorangan', 'Perorangan'],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setOptTargetMode(mode)}
                  className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors ${
                    optTargetMode === mode
                      ? 'border-emerald-800 bg-emerald-50 text-emerald-900'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {optTargetMode === 'program' && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Pilih Program Target
              </label>
              <select
                value={optProgram}
                onChange={(e) => setOptProgram(e.target.value as ProgramId)}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              >
                {PROGRAM_LIST.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nama} (
                    {
                      data.students.filter(
                        (s) => s.status === 'aktif' && s.programs.includes(p.id),
                      ).length
                    }{' '}
                    santri)
                  </option>
                ))}
              </select>
            </div>
          )}

          {optTargetMode === 'perorangan' && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Pilih Santri ({optStudentIds.length} dipilih)
              </label>
              <div className="max-h-48 overflow-y-auto border border-slate-200 rounded-lg divide-y divide-slate-100">
                {data.students.map((st) => (
                  <label
                    key={st.id}
                    className="flex items-center gap-2.5 px-3 py-2 text-xs cursor-pointer hover:bg-slate-50"
                  >
                    <input
                      type="checkbox"
                      checked={optStudentIds.includes(st.id)}
                      onChange={() => toggleOptStudent(st.id)}
                      className="accent-emerald-800"
                    />
                    <span className="font-medium text-slate-900">{st.nama}</span>
                    <span className="text-slate-400">·</span>
                    <span className="text-slate-500">{st.kelas}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setOptModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950"
            >
              Terbitkan Iuran
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingInv)}
        onClose={() => setDeletingInv(null)}
        onConfirm={() => deletingInv && deleteInvoice(deletingInv.id)}
        title="Hapus Tagihan Ini?"
        description={`Tagihan ${deletingInv?.kode} (${deletingInv?.judul}) beserta alokasinya akan dihapus permanen.`}
        confirmLabel="Hapus Tagihan"
      />
    </div>
  );
};
