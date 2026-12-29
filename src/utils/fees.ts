import {
  Classroom,
  FeeItem,
  Invoice,
  InvoiceStatus,
  PaymentAllocation,
  PaymentRecord,
  Student,
} from '../types';
import { formatPeriode, getTodayIso } from './format';

export interface FeeBreakdownItem {
  feeId: string;
  label: string;
  nominal: number;
  isTierOverride: boolean;
  tierLabel?: string;
}

export interface StudentMonthlyFeeCalc {
  rincian: FeeBreakdownItem[];
  subtotal: number;
  diskon: number;
  total: number;
  classroom?: Classroom;
}

export function findStudentClassroom(
  kelas: string,
  classrooms: Classroom[],
): Classroom | undefined {
  const key = kelas.trim().toLowerCase();
  if (!key) return undefined;
  return classrooms.find((c) => c.nama.trim().toLowerCase() === key);
}

/**
 * Menghitung nominal pos biaya untuk siswa tertentu.
 * Jika siswa terdaftar di kelas yang cocok dengan `tierOverrides`
 * (jenjang + tingkat), maka tarif tingkat tersebut dipakai otomatis.
 */
export function resolveFeeNominal(
  fee: FeeItem,
  classroom?: Classroom,
): { nominal: number; isTierOverride: boolean; tierLabel?: string } {
  if (classroom && fee.tierOverrides.length > 0) {
    const matched = fee.tierOverrides.find(
      (t) =>
        t.jenjang === classroom.jenjang && Number(t.tingkat) === Number(classroom.tingkat),
    );
    if (matched) {
      return {
        nominal: Math.max(0, Number(matched.nominal) || 0),
        isTierOverride: true,
        tierLabel: `Kelas ${matched.tingkat} ${matched.jenjang}`,
      };
    }
  }
  return {
    nominal: Math.max(0, Number(fee.nominalDefault) || 0),
    isTierOverride: false,
  };
}

/**
 * Menghitung rincian & total biaya bulanan siswa dari master `feeItems` aktif.
 * Saat siswa naik kelas (mis. 7A SMP -> 8A SMP), nominal otomatis mengikuti tier baru.
 */
export function calculateStudentMonthlyFees(
  student: Pick<Student, 'kelas' | 'programs' | 'diskonSpp'>,
  feeItems: FeeItem[],
  classrooms: Classroom[],
): StudentMonthlyFeeCalc {
  const classroom = findStudentClassroom(student.kelas, classrooms);
  const activeMonthlyFees = feeItems.filter(
    (f) => f.aktif && f.kategori === 'bulanan',
  );

  const rincian: FeeBreakdownItem[] = [];
  for (const fee of activeMonthlyFees) {
    const matchesTarget =
      fee.targetMode === 'semua' ||
      (fee.targetProgram ? student.programs.includes(fee.targetProgram) : false);
    if (!matchesTarget) continue;

    const resolved = resolveFeeNominal(fee, classroom);
    if (resolved.nominal <= 0) continue;

    rincian.push({
      feeId: fee.id,
      label: resolved.isTierOverride
        ? `${fee.nama} (${resolved.tierLabel})`
        : fee.nama,
      nominal: resolved.nominal,
      isTierOverride: resolved.isTierOverride,
      tierLabel: resolved.tierLabel,
    });
  }

  const subtotal = rincian.reduce((sum, item) => sum + item.nominal, 0);
  const diskon = Math.max(0, Math.min(student.diskonSpp || 0, subtotal));
  const total = Math.max(0, subtotal - diskon);
  return { rincian, subtotal, diskon, total, classroom };
}

export interface InvoicePaymentSummary {
  total: number;
  verifiedPaid: number;
  pendingPaid: number;
  remaining: number;
  remainingAfterPending: number;
  derivedStatus: InvoiceStatus;
  relatedPayments: PaymentRecord[];
  hasRejected: boolean;
}

/**
 * Menghitung total terverifikasi, antrean verifikasi, sisa tagihan, dan status
 * aktual berdasarkan seluruh `PaymentRecord` yang teralokasi ke tagihan ini.
 */
export function getInvoicePaymentSummary(
  invoice: Invoice,
  payments: PaymentRecord[],
): InvoicePaymentSummary {
  const relatedPayments = payments
    .filter((p) => p.allocations.some((a) => a.invoiceId === invoice.id))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  let verifiedPaid = 0;
  let pendingPaid = 0;
  let hasRejected = false;

  for (const p of relatedPayments) {
    const alloc = p.allocations
      .filter((a) => a.invoiceId === invoice.id)
      .reduce((sum, a) => sum + Math.max(0, a.nominal), 0);
    if (p.status === 'disetujui') verifiedPaid += alloc;
    else if (p.status === 'menunggu_verifikasi') pendingPaid += alloc;
    else if (p.status === 'ditolak') hasRejected = true;
  }

  const cappedVerified = Math.min(invoice.total, verifiedPaid);
  const remaining = Math.max(0, invoice.total - cappedVerified);
  const remainingAfterPending = Math.max(0, invoice.total - cappedVerified - pendingPaid);

  let derivedStatus: InvoiceStatus;
  if (remaining === 0) {
    derivedStatus = 'lunas';
  } else if (pendingPaid > 0) {
    derivedStatus = 'menunggu_verifikasi';
  } else if (cappedVerified > 0) {
    derivedStatus = 'sebagian';
  } else if (hasRejected) {
    derivedStatus = 'ditolak';
  } else {
    derivedStatus = 'belum_bayar';
  }

  return {
    total: invoice.total,
    verifiedPaid: cappedVerified,
    pendingPaid,
    remaining,
    remainingAfterPending,
    derivedStatus,
    relatedPayments,
    hasRejected,
  };
}

/**
 * Membagi nominal pembayaran secara FIFO (tagihan jatuh tempo / periode terlama
 * dilunasi lebih dulu). Kelebihan nominal dikembalikan sebagai `leftover` untuk
 * disimpan ke Saldo Deposit siswa.
 */
export function allocateAmountFifo(
  selectedInvoices: Invoice[],
  payments: PaymentRecord[],
  totalNominal: number,
): { allocations: PaymentAllocation[]; leftover: number } {
  const ordered = [...selectedInvoices].sort((a, b) => {
    const dueCmp = a.jatuhTempo.localeCompare(b.jatuhTempo);
    if (dueCmp !== 0) return dueCmp;
    return a.periode.localeCompare(b.periode);
  });

  let budget = Math.max(0, Math.round(totalNominal));
  const allocations: PaymentAllocation[] = [];

  for (const inv of ordered) {
    if (budget <= 0) break;
    const summary = getInvoicePaymentSummary(inv, payments);
    // Gunakan sisa belum diverifikasi agar tidak mudah dobel dengan cicilan yang sedang antre
    const openNeed = summary.remainingAfterPending > 0 ? summary.remainingAfterPending : summary.remaining;
    if (openNeed <= 0) continue;

    const take = Math.min(budget, openNeed);
    allocations.push({ invoiceId: inv.id, nominal: take });
    budget -= take;
  }

  return { allocations, leftover: Math.max(0, budget) };
}

/**
 * Migrasi satu kali untuk data lama (tanpa `payments`): mengubah status & bukti
 * transfer lama pada tiap `Invoice` menjadi `PaymentRecord` terstruktur.
 */
export function derivePaymentsFromLegacyInvoices(
  invoices: Invoice[],
  students: Student[],
): PaymentRecord[] {
  const studentMap = new Map(students.map((s) => [s.id, s]));
  const result: PaymentRecord[] = [];
  let seq = 1;

  for (const inv of invoices) {
    if (inv.status === 'belum_bayar' || inv.status === 'sebagian') continue;
    const st = studentMap.get(inv.studentId);
    const payDate = inv.tanggalTransfer || inv.tanggalVerifikasi || inv.createdAt.slice(0, 10);
    const status =
      inv.status === 'lunas'
        ? 'disetujui'
        : inv.status === 'menunggu_verifikasi'
          ? 'menunggu_verifikasi'
          : 'ditolak';

    result.push({
      id: `pay-mig-${inv.id}`,
      kode: `BYR/${payDate.replace(/-/g, '').slice(2, 6)}/${String(seq++).padStart(3, '0')}`,
      waliId: st?.waliId,
      metode: 'transfer',
      tanggalBayar: payDate,
      totalNominal: inv.total,
      allocations: [{ invoiceId: inv.id, nominal: inv.total }],
      depositAdded: 0,
      proofs: inv.buktiTransferDataUrl
        ? [
            {
              id: `prf-mig-${inv.id}`,
              nama: inv.buktiTransferNama || 'bukti_transfer.jpg',
              dataUrl: inv.buktiTransferDataUrl,
            },
          ]
        : [],
      catatan: inv.catatanTransfer,
      status,
      catatanVerifikasi: inv.catatanVerifikasi,
      diverifikasiOleh: inv.diverifikasiOleh,
      tanggalVerifikasi: inv.tanggalVerifikasi,
      createdAt: inv.createdAt,
    });
  }

  return result;
}

export interface OverdueInfo {
  isUnpaid: boolean;
  isOverdue: boolean;
  daysLate: number;
  label: string;
}

function parseIsoDay(iso: string): number {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return 0;
  return Date.UTC(y, m - 1, d);
}

/**
 * Mengecek keterlambatan jatuh tempo untuk tagihan yang belum lunas / cicilan sebagian / ditolak.
 */
export function getOverdueInfo(
  invoice: Pick<Invoice, 'status' | 'jatuhTempo'>,
  todayIso: string = getTodayIso(),
  remainingAmount?: number,
): OverdueInfo {
  const isUnpaid =
    remainingAmount !== undefined
      ? remainingAmount > 0 && invoice.status !== 'menunggu_verifikasi'
      : invoice.status === 'belum_bayar' ||
        invoice.status === 'sebagian' ||
        invoice.status === 'ditolak';
  if (!isUnpaid || !invoice.jatuhTempo) {
    return { isUnpaid, isOverdue: false, daysLate: 0, label: '' };
  }
  const diffMs = parseIsoDay(todayIso) - parseIsoDay(invoice.jatuhTempo);
  const days = Math.floor(diffMs / 86_400_000);
  if (days > 0) {
    if (days >= 30) {
      const months = Math.floor(days / 30);
      return {
        isUnpaid: true,
        isOverdue: true,
        daysLate: days,
        label: `Tunggakan · lewat ${days} hari (${months} bln+)`,
      };
    }
    return {
      isUnpaid: true,
      isOverdue: true,
      daysLate: days,
      label: `Tunggakan · lewat ${days} hari`,
    };
  }
  if (days === 0) {
    return {
      isUnpaid: true,
      isOverdue: false,
      daysLate: 0,
      label: 'Jatuh tempo hari ini',
    };
  }
  return {
    isUnpaid: true,
    isOverdue: false,
    daysLate: 0,
    label: `${Math.abs(days)} hari lagi`,
  };
}

export interface ArrearsPeriodGroup {
  periode: string;
  periodeLabel: string;
  total: number;
  count: number;
  isOverdue: boolean;
  maxDaysLate: number;
}

export interface ArrearsSummary {
  totalKewajiban: number;
  totalTunggakan: number;
  totalBerjalan: number;
  unpaidCount: number;
  overdueCount: number;
  periods: ArrearsPeriodGroup[];
}

/**
 * Mengakumulasikan seluruh sisa tagihan belum lunas/cicilan/ditolak dan
 * mengelompokkannya per periode bulan (dari terlama ke terbaru).
 */
export function buildArrearsSummary(
  invoices: Invoice[],
  todayIso: string = getTodayIso(),
  payments?: PaymentRecord[],
): ArrearsSummary {
  let totalTunggakan = 0;
  let totalBerjalan = 0;
  let unpaidCount = 0;
  let overdueCount = 0;

  const byPeriod = new Map<string, ArrearsPeriodGroup>();

  for (const inv of invoices) {
    let sisa = inv.total;
    let statusForCheck = inv.status;

    if (payments) {
      const sum = getInvoicePaymentSummary(inv, payments);
      sisa = sum.remaining;
      statusForCheck = sum.derivedStatus;
      // Hanya akumulasikan yang masih memiliki sisa dan tidak sepenuhnya antre verifikasi
      if (sisa <= 0 || sum.remainingAfterPending <= 0) continue;
      // Kurangi yang sedang antre diverifikasi agar tampilan sisa jujur
      sisa = sum.remainingAfterPending;
    } else {
      if (
        inv.status !== 'belum_bayar' &&
        inv.status !== 'sebagian' &&
        inv.status !== 'ditolak'
      ) {
        continue;
      }
    }

    unpaidCount += 1;
    const info = getOverdueInfo(
      { status: statusForCheck, jatuhTempo: inv.jatuhTempo },
      todayIso,
      sisa,
    );
    if (info.isOverdue) {
      totalTunggakan += sisa;
      overdueCount += 1;
    } else {
      totalBerjalan += sisa;
    }

    const key = inv.periode || inv.jatuhTempo.slice(0, 7) || 'lainnya';
    const existing = byPeriod.get(key);
    if (existing) {
      existing.total += sisa;
      existing.count += 1;
      existing.isOverdue = existing.isOverdue || info.isOverdue;
      existing.maxDaysLate = Math.max(existing.maxDaysLate, info.daysLate);
    } else {
      byPeriod.set(key, {
        periode: key,
        periodeLabel: formatPeriode(key),
        total: sisa,
        count: 1,
        isOverdue: info.isOverdue,
        maxDaysLate: info.daysLate,
      });
    }
  }

  const periods = Array.from(byPeriod.values()).sort((a, b) =>
    a.periode.localeCompare(b.periode),
  );

  return {
    totalKewajiban: totalTunggakan + totalBerjalan,
    totalTunggakan,
    totalBerjalan,
    unpaidCount,
    overdueCount,
    periods,
  };
}
