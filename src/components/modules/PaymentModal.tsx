import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Check,
  Cloud,
  Copy,
  Download,
  ImagePlus,
  Loader2,
  QrCode,
  Smartphone,
  Trash2,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  Invoice,
  PaymentChannel,
  PaymentChannelType,
  PaymentMethod,
  PaymentProofFile,
  PaymentRecord,
  Student,
} from '../../types';
import { formatPeriode, formatRupiah, generateId, getTodayIso } from '../../utils/format';
import { allocateAmountFifo, getInvoicePaymentSummary } from '../../utils/fees';
import {
  readFileAsDataUrl,
  sanitizeFolderSegment,
  uploadFileToAppsScript,
} from '../../utils/appsScriptStorage';
import { Modal } from '../ui/Primitives';

interface PaymentModalProps {
  open: boolean;
  onClose: () => void;
  /** Daftar tagihan dalam scope (Wali: anak sendiri; Admin/Keuangan: semua) */
  scopedInvoices: Invoice[];
  students: Student[];
  payments: PaymentRecord[];
  paymentChannels: PaymentChannel[];
  /** Tagihan yang otomatis dicentang saat modal dibuka */
  initialInvoiceIds: string[];
  /** Jika true, modal langsung dalam mode Top-Up Saldo Deposit */
  depositOnly?: boolean;
  /** Hanya Admin/Super Admin/Bendahara yang boleh mencatat Tunai / auto-verifikasi */
  canManage: boolean;
  onSubmit: (payload: {
    metode: PaymentMethod;
    paymentChannelId?: string;
    paymentChannelLabel?: string;
    tanggalBayar: string;
    totalNominal: number;
    allocations: { invoiceId: string; nominal: number }[];
    depositAdded: number;
    studentIdForDeposit?: string;
    proofs: PaymentProofFile[];
    catatan?: string;
    autoApprove?: boolean;
  }) => void;
}

const CHANNEL_TYPE_LABEL: Record<PaymentChannelType, string> = {
  bank: 'Bank',
  ewallet: 'E-Wallet',
  qris: 'QRIS',
};

export const PaymentModal: React.FC<PaymentModalProps> = ({
  open,
  onClose,
  scopedInvoices,
  students,
  payments,
  paymentChannels,
  initialInvoiceIds,
  depositOnly = false,
  canManage,
  onSubmit,
}) => {
  const { data, showToast } = useApp();
  const studentMap = useMemo(
    () => new Map(students.map((s) => [s.id, s])),
    [students],
  );

  // Tagihan terbuka yang masih punya sisa (belum lunas & belum seluruhnya antre verifikasi)
  const openInvoices = useMemo(() => {
    return scopedInvoices
      .filter((inv) => {
        const s = getInvoicePaymentSummary(inv, payments);
        return s.remaining > 0 && s.remainingAfterPending > 0;
      })
      .sort((a, b) => {
        const d = a.jatuhTempo.localeCompare(b.jatuhTempo);
        return d !== 0 ? d : a.periode.localeCompare(b.periode);
      });
  }, [scopedInvoices, payments]);

  const activeChannels = useMemo(
    () =>
      paymentChannels
        .filter((c) => c.aktif)
        .sort((a, b) => Number(b.isDefault) - Number(a.isDefault)),
    [paymentChannels],
  );

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [nominal, setNominal] = useState<number>(0);
  const [metode, setMetode] = useState<'transfer' | 'tunai'>('transfer');
  const [selectedChannelId, setSelectedChannelId] = useState<string>('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [zoomQris, setZoomQris] = useState<boolean>(false);
  const [tanggalBayar, setTanggalBayar] = useState<string>(getTodayIso());
  const [catatan, setCatatan] = useState<string>('');
  const [depositStudentId, setDepositStudentId] = useState<string>('');
  const [proofs, setProofs] = useState<PaymentProofFile[]>([]);
  const [uploadingProofs, setUploadingProofs] = useState<boolean>(false);
  const [autoApprove, setAutoApprove] = useState<boolean>(false);

  const selectedChannel = useMemo(
    () =>
      activeChannels.find((c) => c.id === selectedChannelId) ?? activeChannels[0] ?? null,
    [activeChannels, selectedChannelId],
  );

  const handleCopyNumber = async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value.replace(/\s+/g, ''));
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = value.replace(/\s+/g, '');
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
  };

  // Inisialisasi ulang setiap kali modal dibuka
  useEffect(() => {
    if (!open) return;
    const validInit = depositOnly
      ? []
      : initialInvoiceIds.filter((id) => openInvoices.some((inv) => inv.id === id));
    const initSum = validInit.reduce((acc, id) => {
      const inv = openInvoices.find((i) => i.id === id);
      if (!inv) return acc;
      return acc + getInvoicePaymentSummary(inv, payments).remainingAfterPending;
    }, 0);
    setSelectedIds(validInit);
    setNominal(depositOnly ? 500000 : initSum);
    setMetode(canManage ? 'tunai' : 'transfer');
    setSelectedChannelId(activeChannels[0]?.id ?? '');
    setCopiedId(null);
    setZoomQris(false);
    setAutoApprove(canManage);
    setTanggalBayar(getTodayIso());
    setCatatan('');
    setProofs([]);
    const firstInv = validInit.length > 0 ? openInvoices.find((i) => i.id === validInit[0]) : undefined;
    setDepositStudentId(firstInv?.studentId ?? students[0]?.id ?? '');
  }, [open, initialInvoiceIds, depositOnly, canManage, openInvoices, payments, students, activeChannels]);

  const selectedInvoices = useMemo(
    () => openInvoices.filter((inv) => selectedIds.includes(inv.id)),
    [openInvoices, selectedIds],
  );

  const selectedTotalNeed = useMemo(
    () =>
      selectedInvoices.reduce(
        (acc, inv) => acc + getInvoicePaymentSummary(inv, payments).remainingAfterPending,
        0,
      ),
    [selectedInvoices, payments],
  );

  const allocationPreview = useMemo(() => {
    if (depositOnly || selectedInvoices.length === 0) {
      return {
        allocations: [] as { invoiceId: string; nominal: number }[],
        leftover: Math.max(0, Math.round(nominal)),
      };
    }
    return allocateAmountFifo(selectedInvoices, payments, nominal);
  }, [depositOnly, selectedInvoices, payments, nominal]);

  const toggleInvoice = (inv: Invoice) => {
    setSelectedIds((prev) => {
      const exists = prev.includes(inv.id);
      const next = exists ? prev.filter((id) => id !== inv.id) : [...prev, inv.id];
      const nextNeed = next.reduce((acc, id) => {
        const target = openInvoices.find((i) => i.id === id);
        if (!target) return acc;
        return acc + getInvoicePaymentSummary(target, payments).remainingAfterPending;
      }, 0);
      setNominal(nextNeed);
      if (!exists && !depositStudentId) {
        setDepositStudentId(inv.studentId);
      }
      return next;
    });
  };

  const handleFilesChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    e.target.value = '';

    setUploadingProofs(true);
    try {
      const targetStudent =
        studentMap.get(depositStudentId) ??
        (selectedInvoices[0] ? studentMap.get(selectedInvoices[0].studentId) : undefined) ??
        students[0];
      const studentName = sanitizeFolderSegment(targetStudent?.nama ?? 'Umum');
      const periode =
        selectedInvoices[0]?.periode || (tanggalBayar ? tanggalBayar.slice(0, 7) : getTodayIso().slice(0, 7));
      const { appsScriptSettings } = data;
      const folderSegments =
        appsScriptSettings.financeFolderPattern === 'tahun_bulan'
          ? ['Keuangan - Bukti Transfer', periode.slice(0, 4), periode.slice(5, 7)]
          : appsScriptSettings.financeFolderPattern === 'siswa_periode'
            ? ['Keuangan - Bukti Transfer', studentName, periode]
            : ['Keuangan - Bukti Transfer', periode, `${studentName} - ${tanggalBayar}`];

      const shouldUploadDrive =
        appsScriptSettings.enabled && appsScriptSettings.autoArchiveTransferProofs;

      const uploadedList: PaymentProofFile[] = [];
      let driveSavedCount = 0;

      for (const file of files) {
        const dataUrl = await readFileAsDataUrl(file);
        if (shouldUploadDrive) {
          const res = await uploadFileToAppsScript({
            settings: appsScriptSettings,
            folderSegments,
            fileName: `${studentName}_${tanggalBayar}_${file.name}`,
            mimeType: file.type || 'image/jpeg',
            dataUrl,
          });
          if (res.storageMode === 'apps_script') driveSavedCount++;
          uploadedList.push({
            id: generateId('prf'),
            nama: file.name,
            dataUrl: res.dataUrl,
            driveUrl: res.driveUrl,
            driveFileId: res.driveFileId,
            driveFolderPath: res.driveFolderPath,
            storageMode: res.storageMode,
          });
        } else {
          uploadedList.push({
            id: generateId('prf'),
            nama: file.name,
            dataUrl,
            driveFolderPath: folderSegments.join('/'),
            storageMode: 'local',
          });
        }
      }

      setProofs((prev) => [...prev, ...uploadedList]);
      if (shouldUploadDrive && driveSavedCount > 0) {
        showToast(`${driveSavedCount} bukti transfer diarsipkan ke Google Drive.`);
      }
    } catch {
      showToast('Sebagian berkas bukti transfer gagal dibaca.', 'error');
    } finally {
      setUploadingProofs(false);
    }
  };

  const removeProof = (id: string) => {
    setProofs((prev) => prev.filter((p) => p.id !== id));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanNominal = Math.max(0, Math.round(Number(nominal) || 0));
    if (cleanNominal <= 0) return;

    if (metode === 'transfer' && proofs.length === 0) {
      showToast('Harap unggah minimal 1 foto bukti transfer.', 'error');
      return;
    }
    const finalProofs = proofs;

    const chosenDepositStudent =
      depositStudentId || selectedInvoices[0]?.studentId || students[0]?.id;

    const channelLabel =
      metode === 'transfer' && selectedChannel
        ? `${selectedChannel.provider}${selectedChannel.nomor ? ` · ${selectedChannel.nomor}` : ''}`
        : undefined;

    onSubmit({
      metode,
      paymentChannelId: metode === 'transfer' ? selectedChannel?.id : undefined,
      paymentChannelLabel: channelLabel,
      tanggalBayar,
      totalNominal: cleanNominal,
      allocations: allocationPreview.allocations,
      depositAdded: allocationPreview.leftover,
      studentIdForDeposit: allocationPreview.leftover > 0 ? chosenDepositStudent : undefined,
      proofs: metode === 'tunai' ? proofs : finalProofs,
      catatan: catatan.trim() || undefined,
      autoApprove: canManage ? (metode === 'tunai' ? true : autoApprove) : false,
    });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        depositOnly
          ? 'Top-Up Saldo Deposit / Bayar di Muka'
          : canManage
            ? 'Catat Pembayaran / Cicilan'
            : 'Bayar Tagihan / Unggah Cicilan'
      }
      subtitle={
        depositOnly
          ? 'Saldo deposit otomatis memotong tagihan SPP bulanan saat diterbitkan berikutnya.'
          : 'Dukung cicilan sebagian, gabung beberapa bulan/anak, serta unggah beberapa bukti transfer sekaligus.'
      }
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        {/* Metode Pembayaran untuk Admin/Bendahara */}
        {canManage && (
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ['tunai', 'Tunai / Offline (Langsung Sah)'],
                ['transfer', 'Transfer / E-Wallet / QRIS'],
              ] as const
            ).map(([m, label]) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMetode(m);
                  if (m === 'tunai') setAutoApprove(true);
                }}
                className={`px-3 py-2 font-medium rounded-lg border transition-colors ${
                  metode === m
                    ? 'border-emerald-800 bg-emerald-50 text-emerald-900'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {/* Pilih Kanal Tujuan Pembayaran Dinamis (Bank / E-Wallet / QRIS) */}
        {metode === 'transfer' && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label className="font-semibold text-slate-800">
                {canManage ? 'Kanal Penerima Dana' : 'Pilih Tujuan Pembayaran'}
              </label>
              <span className="text-[11px] text-slate-500">
                {activeChannels.length} kanal aktif
              </span>
            </div>

            {activeChannels.length === 0 ? (
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-slate-500">
                Belum ada rekening, e-wallet, atau QRIS aktif. Hubungi bagian keuangan sekolah.
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {activeChannels.map((ch) => {
                    const active = selectedChannel?.id === ch.id;
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => {
                          setSelectedChannelId(ch.id);
                          setZoomQris(false);
                        }}
                        className={`text-left px-3 py-2.5 rounded-lg border transition-colors ${
                          active
                            ? 'border-emerald-800 bg-emerald-50/70 text-emerald-950'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 text-[11px] font-medium">
                          {ch.tipe === 'ewallet' ? (
                            <Smartphone className="w-3.5 h-3.5 text-emerald-800 shrink-0" />
                          ) : ch.tipe === 'qris' ? (
                            <QrCode className="w-3.5 h-3.5 text-emerald-800 shrink-0" />
                          ) : (
                            <Building2 className="w-3.5 h-3.5 text-emerald-800 shrink-0" />
                          )}
                          <span className="truncate">{CHANNEL_TYPE_LABEL[ch.tipe]}</span>
                          {ch.isDefault && (
                            <span className="text-[10px] text-emerald-800 ml-auto shrink-0">
                              Utama
                            </span>
                          )}
                        </div>
                        <p className="mt-1 font-semibold text-slate-900 truncate">
                          {ch.provider}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {selectedChannel && (
                  <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2.5">
                    {selectedChannel.tipe === 'qris' ? (
                      <div className="flex flex-col sm:flex-row sm:items-center gap-3.5">
                        {selectedChannel.qrisDataUrl ? (
                          <button
                            type="button"
                            onClick={() => setZoomQris(true)}
                            className="w-28 h-28 shrink-0 bg-white border border-slate-200 rounded-lg p-1.5 hover:border-emerald-700 transition-colors"
                            title="Klik untuk perbesar QRIS"
                          >
                            <img
                              src={selectedChannel.qrisDataUrl}
                              alt={`QRIS ${selectedChannel.provider}`}
                              className="w-full h-full object-contain"
                            />
                          </button>
                        ) : (
                          <div className="w-28 h-28 shrink-0 bg-white border border-slate-200 rounded-lg flex items-center justify-center text-slate-400">
                            <QrCode className="w-8 h-8" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1 space-y-1">
                          <p className="font-semibold text-slate-900">
                            {selectedChannel.provider}
                          </p>
                          <p className="text-[11px] text-slate-600">
                            Merchant: <span className="font-medium text-slate-800">{selectedChannel.atasNama}</span>
                          </p>
                          {selectedChannel.nomor && (
                            <p className="text-[11px] font-mono text-slate-500">
                              NMID: {selectedChannel.nomor}
                            </p>
                          )}
                          <p className="text-[11px] text-slate-500">{selectedChannel.peruntukan}</p>
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            {selectedChannel.qrisDataUrl && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setZoomQris(true)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-100"
                                >
                                  Perbesar QR
                                </button>
                                <a
                                  href={selectedChannel.qrisDataUrl}
                                  download={
                                    selectedChannel.qrisFileName ||
                                    `${selectedChannel.provider.toLowerCase().replace(/\s+/g, '_')}.svg`
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-emerald-900 bg-white border border-emerald-700/30 rounded-md hover:bg-emerald-50"
                                >
                                  <Download className="w-3 h-3" />
                                  Unduh QRIS
                                </a>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-0 space-y-0.5">
                          <p className="font-semibold text-slate-900">
                            {selectedChannel.provider}
                            <span className="mx-1.5 text-slate-300" aria-hidden="true">
                              ·
                            </span>
                            <span className="font-normal text-slate-600">
                              {selectedChannel.peruntukan}
                            </span>
                          </p>
                          <p className="font-mono text-base font-semibold text-emerald-950 tracking-wide">
                            {selectedChannel.nomor}
                          </p>
                          <p className="text-[11px] text-slate-600">
                            a.n. <span className="font-medium text-slate-800">{selectedChannel.atasNama}</span>
                          </p>
                        </div>
                        {selectedChannel.nomor && (
                          <button
                            type="button"
                            onClick={() =>
                              handleCopyNumber(selectedChannel.id, selectedChannel.nomor ?? '')
                            }
                            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-[11px] font-medium text-emerald-900 bg-white border border-emerald-700/30 rounded-lg hover:bg-emerald-50 shrink-0"
                          >
                            {copiedId === selectedChannel.id ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                Tersalin
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                Salin Nomor
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    )}

                    {selectedChannel.instruksi && (
                      <p className="text-[11px] text-slate-600 pt-2 border-t border-slate-200/80">
                        {selectedChannel.instruksi}
                      </p>
                    )}
                  </div>
                )}

                {zoomQris && selectedChannel?.qrisDataUrl && (
                  <div
                    className="fixed inset-0 z-[70] bg-slate-900/75 flex items-center justify-center p-4"
                    onClick={() => setZoomQris(false)}
                  >
                    <div
                      className="bg-white rounded-xl p-5 max-w-sm w-full space-y-3 text-center"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center justify-between">
                        <p className="font-semibold text-slate-900 text-sm">
                          {selectedChannel.provider}
                        </p>
                        <button
                          type="button"
                          onClick={() => setZoomQris(false)}
                          aria-label="Tutup pratinjau QRIS"
                          className="p-1 text-slate-400 hover:text-slate-700 rounded-md"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      <img
                        src={selectedChannel.qrisDataUrl}
                        alt={`QRIS ${selectedChannel.provider}`}
                        className="w-full max-w-[280px] mx-auto rounded-lg border border-slate-200 bg-white p-2"
                      />
                      <p className="text-xs text-slate-600">
                        a.n. {selectedChannel.atasNama}
                        {selectedChannel.nomor ? ` · NMID ${selectedChannel.nomor}` : ''}
                      </p>
                      <a
                        href={selectedChannel.qrisDataUrl}
                        download={
                          selectedChannel.qrisFileName ||
                          `${selectedChannel.provider.toLowerCase().replace(/\s+/g, '_')}.svg`
                        }
                        className="inline-flex items-center justify-center gap-1.5 w-full px-3.5 py-2 text-xs font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Unduh Gambar QRIS
                      </a>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* Pilih Tagihan (Multi-bulan / Multi-anak) */}
        {!depositOnly && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="font-semibold text-slate-800">
                Pilih Tagihan ({selectedIds.length} dipilih)
              </label>
              {selectedTotalNeed > 0 && (
                <button
                  type="button"
                  onClick={() => setNominal(selectedTotalNeed)}
                  className="text-[11px] font-medium text-emerald-800 hover:underline"
                >
                  Isi pas: {formatRupiah(selectedTotalNeed)}
                </button>
              )}
            </div>

            {openInvoices.length === 0 ? (
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-slate-500">
                Tidak ada tagihan terbuka. Nominal di bawah akan disimpan sebagai Saldo Deposit untuk SPP berikutnya.
              </div>
            ) : (
              <div className="max-h-44 overflow-y-auto border border-slate-200 rounded-lg divide-y divide-slate-100">
                {openInvoices.map((inv) => {
                  const st = studentMap.get(inv.studentId);
                  const sum = getInvoicePaymentSummary(inv, payments);
                  const checked = selectedIds.includes(inv.id);
                  return (
                    <label
                      key={inv.id}
                      className={`flex items-center justify-between gap-3 px-3 py-2.5 cursor-pointer transition-colors ${
                        checked ? 'bg-emerald-50/50' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleInvoice(inv)}
                          className="mt-0.5 accent-emerald-800 shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="font-medium text-slate-900 truncate">
                            {inv.judul}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate">
                            {st?.nama ?? '-'} · {formatPeriode(inv.periode)}
                            {sum.verifiedPaid > 0
                              ? ` · sudah cicil ${formatRupiah(sum.verifiedPaid)}`
                              : ''}
                          </p>
                        </div>
                      </div>
                      <span className="font-mono font-semibold text-slate-900 tabular-nums shrink-0">
                        {formatRupiah(sum.remainingAfterPending)}
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Nominal & Tanggal */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Nominal Dibayar (Rp)
            </label>
            <input
              type="number"
              required
              min={1000}
              step={1000}
              value={nominal || ''}
              onChange={(e) => setNominal(Number(e.target.value))}
              placeholder="Contoh: 300000"
              className="w-full px-3 py-2 font-mono font-semibold border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
            />
            {!depositOnly && selectedTotalNeed > 0 && nominal > 0 && nominal < selectedTotalNeed && (
              <p className="mt-1 text-[11px] text-sky-800">
                Dicatat sebagai <strong>cicilan sebagian</strong>. Sisa tagihan:{' '}
                <span className="font-mono">{formatRupiah(selectedTotalNeed - nominal)}</span>.
              </p>
            )}
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Tanggal {metode === 'tunai' ? 'Terima' : 'Transfer'}
            </label>
            <input
              type="date"
              required
              value={tanggalBayar}
              onChange={(e) => setTanggalBayar(e.target.value)}
              className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
            />
          </div>
        </div>

        {/* Alokasi Otomatis (FIFO) */}
        {(allocationPreview.allocations.length > 0 || allocationPreview.leftover > 0) && (
          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
            <p className="font-semibold text-slate-800">
              Rencana Alokasi Otomatis (Tertua Dulu)
            </p>
            <div className="space-y-1">
              {allocationPreview.allocations.map((a) => {
                const inv = openInvoices.find((i) => i.id === a.invoiceId);
                if (!inv) return null;
                const sum = getInvoicePaymentSummary(inv, payments);
                const need = sum.remainingAfterPending;
                const lunas = a.nominal >= need;
                return (
                  <div
                    key={a.invoiceId}
                    className="flex items-center justify-between gap-2 text-slate-700"
                  >
                    <span className="truncate">
                      {inv.judul} ({studentMap.get(inv.studentId)?.nama.split(' ')[0]})
                    </span>
                    <span className="font-mono tabular-nums shrink-0">
                      {formatRupiah(a.nominal)}{' '}
                      <span
                        className={`font-sans text-[10px] font-medium ${
                          lunas ? 'text-emerald-800' : 'text-sky-800'
                        }`}
                      >
                        {lunas ? '(Lunas)' : '(Cicilan)'}
                      </span>
                    </span>
                  </div>
                );
              })}

              {allocationPreview.leftover > 0 && (
                <div className="pt-1.5 mt-1 border-t border-slate-200 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-emerald-900 font-medium">
                    <span className="inline-flex items-center gap-1.5">
                      <Wallet className="w-3.5 h-3.5" />
                      {depositOnly ? 'Masuk Saldo Deposit' : 'Kelebihan → Saldo Deposit'}
                    </span>
                    <span className="font-mono tabular-nums">
                      {formatRupiah(allocationPreview.leftover)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-slate-500 shrink-0">Untuk siswa:</span>
                    <select
                      value={depositStudentId}
                      onChange={(e) => setDepositStudentId(e.target.value)}
                      className="flex-1 px-2.5 py-1.5 text-[11px] bg-white border border-slate-200 rounded-md focus:outline-none focus:border-emerald-800"
                    >
                      {students.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.nama} ({st.kelas})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Multi-file Proof Upload */}
        <div>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label className="font-medium text-slate-700">
              {metode === 'tunai'
                ? 'Foto Kwitansi / Bukti Terima (Opsional)'
                : 'Bukti Transfer — Bisa Unggah Lebih Dari 1 Foto'}
            </label>
            <span className="inline-flex items-center gap-1 text-[10px] text-slate-500">
              <Cloud className="w-3 h-3 text-emerald-800" />
              {data.appsScriptSettings.enabled &&
              data.appsScriptSettings.autoArchiveTransferProofs
                ? 'Auto-arsip Google Drive'
                : 'Arsip Lokal Browser'}
            </span>
          </div>
          <label className="flex items-center justify-center gap-2 px-4 py-3 border border-dashed border-slate-300 rounded-lg bg-slate-50/70 hover:bg-slate-100 cursor-pointer transition-colors text-slate-600 font-medium">
            {uploadingProofs ? (
              <Loader2 className="w-4 h-4 animate-spin text-emerald-800" />
            ) : (
              <ImagePlus className="w-4 h-4 text-emerald-800" />
            )}
            <span>
              {uploadingProofs
                ? 'Mengunggah & mengarsipkan bukti...'
                : proofs.length > 0
                  ? 'Tambah Foto Bukti Transfer Lainnya'
                  : 'Pilih 1 atau Beberapa Berkas Struk (JPG/PNG)'}
            </span>
            <input
              type="file"
              accept="image/*"
              multiple
              disabled={uploadingProofs}
              onChange={handleFilesChange}
              className="hidden"
            />
          </label>

          {proofs.length > 0 && (
            <div className="mt-2.5 grid grid-cols-2 sm:grid-cols-3 gap-2">
              {proofs.map((pf) => (
                <div
                  key={pf.id}
                  className="relative border border-slate-200 rounded-lg overflow-hidden bg-slate-50 group"
                >
                  <img
                    src={pf.dataUrl}
                    alt={pf.nama}
                    className="w-full h-24 object-cover"
                  />
                  <div className="px-2 py-1 bg-white border-t border-slate-100 flex items-center justify-between gap-1">
                    <div className="min-w-0">
                      <span className="block text-[10px] text-slate-700 truncate">{pf.nama}</span>
                      <span className="block text-[9px] text-emerald-800 truncate">
                        {pf.storageMode === 'apps_script' ? 'Drive Tersimpan' : 'Lokal'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeProof(pf.id)}
                      aria-label={`Hapus ${pf.nama}`}
                      className="text-slate-400 hover:text-red-700 shrink-0"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {metode === 'transfer' && proofs.length === 0 && (
            <p className="mt-1 text-[11px] text-amber-700">
              Wajib mengunggah minimal 1 foto struk/bukti transfer sebelum mengirim.
            </p>
          )}
        </div>

        {/* Catatan */}
        <div>
          <label className="block font-medium text-slate-700 mb-1">
            Catatan Pembayaran (Opsional)
          </label>
          <input
            type="text"
            value={catatan}
            onChange={(e) => setCatatan(e.target.value)}
            placeholder={
              depositOnly
                ? 'Contoh: Titipan SPP 3 bulan ke depan a.n. Hendra Kusuma'
                : 'Contoh: Cicilan ke-1 dari BSI, sisanya menyusul pekan depan'
            }
            className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
          />
        </div>

        {canManage && metode === 'transfer' && (
          <label className="inline-flex items-center gap-2 text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={autoApprove}
              onChange={(e) => setAutoApprove(e.target.checked)}
              className="accent-emerald-800"
            />
            Langsung setujui / tandai terverifikasi sesuai mutasi
          </label>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={nominal <= 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {canManage && (metode === 'tunai' || autoApprove) ? (
              <Check className="w-3.5 h-3.5" />
            ) : (
              <Upload className="w-3.5 h-3.5" />
            )}
            {canManage && (metode === 'tunai' || autoApprove)
              ? 'Simpan Pembayaran'
              : 'Kirim Bukti Pembayaran'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
