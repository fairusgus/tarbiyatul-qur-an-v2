import React, { useMemo, useState } from 'react';
import {
  Building2,
  Check,
  Copy,
  Download,
  ImagePlus,
  Pencil,
  Plus,
  QrCode,
  Smartphone,
  Star,
  ToggleLeft,
  ToggleRight,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { PaymentChannel, PaymentChannelType } from '../../types';
import { ConfirmDialog, EmptyState, Modal } from '../ui/Primitives';

interface ChannelFormState {
  tipe: PaymentChannelType;
  provider: string;
  nomor: string;
  atasNama: string;
  peruntukan: string;
  instruksi: string;
  qrisDataUrl: string;
  qrisFileName: string;
  isDefault: boolean;
  aktif: boolean;
}

const DEFAULT_FORM: ChannelFormState = {
  tipe: 'bank',
  provider: '',
  nomor: '',
  atasNama: 'Yayasan Pendidikan Al-Mizan',
  peruntukan: 'Umum (SPP & Iuran)',
  instruksi: 'Cantumkan nama lengkap siswa & kelas pada berita transfer.',
  qrisDataUrl: '',
  qrisFileName: '',
  isDefault: false,
  aktif: true,
};

const TYPE_LABEL: Record<PaymentChannelType, string> = {
  bank: 'Transfer Bank',
  ewallet: 'E-Wallet',
  qris: 'QRIS',
};

const TYPE_SUGGESTIONS: Record<PaymentChannelType, string[]> = {
  bank: ['Bank Syariah Indonesia (BSI)', 'BCA Syariah', 'Bank Mandiri', 'BRI', 'BNI', 'Muamalat'],
  ewallet: ['DANA', 'GoPay', 'OVO', 'ShopeePay', 'LinkAja'],
  qris: ['QRIS Yayasan Al-Mizan', 'QRIS SPP Formal', 'QRIS Pesantren'],
};

const ChannelIcon: React.FC<{ tipe: PaymentChannelType; className?: string }> = ({
  tipe,
  className = 'w-4 h-4',
}) => {
  if (tipe === 'ewallet') return <Smartphone className={className} />;
  if (tipe === 'qris') return <QrCode className={className} />;
  return <Building2 className={className} />;
};

export const PaymentChannelsTab: React.FC<{ canEdit: boolean }> = ({ canEdit }) => {
  const {
    data,
    addPaymentChannel,
    updatePaymentChannel,
    deletePaymentChannel,
    setDefaultPaymentChannel,
    showToast,
  } = useApp();

  const [filterType, setFilterType] = useState<'all' | PaymentChannelType>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PaymentChannel | null>(null);
  const [form, setForm] = useState<ChannelFormState>(DEFAULT_FORM);
  const [deleting, setDeleting] = useState<PaymentChannel | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [previewQris, setPreviewQris] = useState<PaymentChannel | null>(null);

  const filtered = useMemo(() => {
    return data.paymentChannels
      .filter((c) => (filterType === 'all' ? true : c.tipe === filterType))
      .sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
  }, [data.paymentChannels, filterType]);

  const openAdd = (presetType: PaymentChannelType = 'bank') => {
    setEditing(null);
    setForm({ ...DEFAULT_FORM, tipe: presetType });
    setModalOpen(true);
  };

  const openEdit = (ch: PaymentChannel) => {
    setEditing(ch);
    setForm({
      tipe: ch.tipe,
      provider: ch.provider,
      nomor: ch.nomor ?? '',
      atasNama: ch.atasNama,
      peruntukan: ch.peruntukan ?? '',
      instruksi: ch.instruksi ?? '',
      qrisDataUrl: ch.qrisDataUrl ?? '',
      qrisFileName: ch.qrisFileName ?? '',
      isDefault: ch.isDefault,
      aktif: ch.aktif,
    });
    setModalOpen(true);
  };

  const handleQrisUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setForm((prev) => ({
          ...prev,
          qrisDataUrl: reader.result as string,
          qrisFileName: file.name,
        }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCopy = async (ch: PaymentChannel) => {
    if (!ch.nomor) return;
    try {
      await navigator.clipboard.writeText(ch.nomor);
      setCopiedId(ch.id);
      showToast(`Nomor ${ch.provider} berhasil disalin.`);
      setTimeout(() => setCopiedId((prev) => (prev === ch.id ? null : prev)), 2000);
    } catch {
      showToast('Tidak dapat menyalin otomatis. Silakan salin manual.', 'info');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.provider.trim() || !form.atasNama.trim()) return;
    const payload: Omit<PaymentChannel, 'id'> = {
      tipe: form.tipe,
      provider: form.provider.trim(),
      nomor: form.nomor.trim() || undefined,
      atasNama: form.atasNama.trim(),
      peruntukan: form.peruntukan.trim() || undefined,
      instruksi: form.instruksi.trim() || undefined,
      qrisDataUrl: form.tipe === 'qris' ? (form.qrisDataUrl || undefined) : undefined,
      qrisFileName: form.tipe === 'qris' ? (form.qrisFileName || undefined) : undefined,
      isDefault: form.isDefault,
      aktif: form.aktif,
    };
    if (editing) {
      updatePaymentChannel(editing.id, payload);
    } else {
      addPaymentChannel(payload);
    }
    setModalOpen(false);
  };

  return (
    <section className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg w-fit overflow-x-auto max-w-full">
          {(
            [
              ['all', `Semua (${data.paymentChannels.length})`],
              ['bank', 'Bank'],
              ['ewallet', 'E-Wallet'],
              ['qris', 'QRIS'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilterType(key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                filterType === key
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
            onClick={() => openAdd(filterType === 'all' ? 'bank' : filterType)}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah Kanal Pembayaran
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl">
          <EmptyState
            title="Belum ada kanal pembayaran pada kategori ini"
            description="Tambahkan rekening bank sekolah, e-wallet, atau gambar QRIS resmi agar muncul otomatis di halaman bayar Wali Murid."
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((ch) => (
            <article
              key={ch.id}
              className={`bg-white border border-slate-200 rounded-xl p-5 flex flex-col gap-3.5 ${
                !ch.aktif ? 'opacity-65' : ''
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-emerald-900 shrink-0">
                    <ChannelIcon tipe={ch.tipe} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h3 className="text-sm font-semibold text-slate-900 truncate">
                        {ch.provider}
                      </h3>
                      {ch.isDefault && (
                        <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-emerald-800">
                          <Star className="w-3 h-3 fill-emerald-700 text-emerald-700" />
                          Utama
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {TYPE_LABEL[ch.tipe]}
                      {ch.peruntukan ? ` · ${ch.peruntukan}` : ''}
                    </p>
                  </div>
                </div>
              </div>

              {ch.tipe === 'qris' && ch.qrisDataUrl ? (
                <div className="flex items-center gap-3 p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setPreviewQris(ch)}
                    className="shrink-0 rounded-md overflow-hidden border border-slate-200 bg-white hover:border-emerald-700 transition-colors"
                  >
                    <img
                      src={ch.qrisDataUrl}
                      alt={`QRIS ${ch.provider}`}
                      className="w-16 h-20 object-contain"
                    />
                  </button>
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-xs font-medium text-slate-900 truncate">{ch.atasNama}</p>
                    {ch.nomor && (
                      <p className="font-mono text-[11px] text-slate-500 truncate">
                        NMID: {ch.nomor}
                      </p>
                    )}
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setPreviewQris(ch)}
                        className="text-[11px] font-medium text-emerald-800 hover:underline"
                      >
                        Perbesar
                      </button>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <a
                        href={ch.qrisDataUrl}
                        download={ch.qrisFileName || `qris_${ch.id}.png`}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-700 hover:underline"
                      >
                        <Download className="w-3 h-3" />
                        Unduh
                      </a>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                  <p className="text-[11px] text-slate-500">{ch.atasNama}</p>
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-mono text-sm font-semibold text-slate-900 tabular-nums truncate">
                      {ch.nomor || (ch.tipe === 'qris' ? 'Belum ada gambar QRIS' : '-')}
                    </p>
                    {ch.nomor && (
                      <button
                        type="button"
                        onClick={() => handleCopy(ch)}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-800 hover:text-emerald-950 shrink-0"
                      >
                        {copiedId === ch.id ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            Disalin
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            Salin
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              )}

              {ch.instruksi && (
                <p className="text-[11px] text-slate-500 leading-relaxed flex-1">
                  {ch.instruksi}
                </p>
              )}

              <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                {canEdit ? (
                  <button
                    type="button"
                    onClick={() => updatePaymentChannel(ch.id, { aktif: !ch.aktif })}
                    className={`inline-flex items-center gap-1.5 text-xs font-medium transition-colors ${
                      ch.aktif ? 'text-emerald-800' : 'text-slate-400 hover:text-slate-700'
                    }`}
                  >
                    {ch.aktif ? (
                      <ToggleRight className="w-5 h-5" />
                    ) : (
                      <ToggleLeft className="w-5 h-5" />
                    )}
                    <span>{ch.aktif ? 'Aktif' : 'Nonaktif'}</span>
                  </button>
                ) : (
                  <span className={`text-xs font-medium ${ch.aktif ? 'text-emerald-800' : 'text-slate-400'}`}>
                    {ch.aktif ? 'Aktif' : 'Nonaktif'}
                  </span>
                )}

                {canEdit && (
                  <div className="inline-flex items-center gap-1">
                    {!ch.isDefault && (
                      <button
                        type="button"
                        onClick={() => setDefaultPaymentChannel(ch.id)}
                        className="px-2 py-1 text-[11px] font-medium text-slate-600 hover:text-emerald-900 hover:bg-emerald-50 rounded-md transition-colors"
                      >
                        Jadikan Utama
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openEdit(ch)}
                      aria-label={`Ubah ${ch.provider}`}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-900 hover:bg-emerald-50 transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleting(ch)}
                      aria-label={`Hapus ${ch.provider}`}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-red-700 hover:bg-red-50 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Modal Tambah / Ubah Kanal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Ubah Kanal Pembayaran' : 'Tambah Kanal Pembayaran'}
        subtitle="Atur rekening bank sekolah, nomor e-wallet, atau unggah gambar QRIS resmi."
        size="md"
      >
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block font-medium text-slate-700 mb-1.5">
              Jenis Kanal Pembayaran
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(['bank', 'ewallet', 'qris'] as PaymentChannelType[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, tipe: t }))}
                  className={`flex items-center justify-center gap-1.5 px-3 py-2 font-medium rounded-lg border transition-colors ${
                    form.tipe === t
                      ? 'border-emerald-800 bg-emerald-50 text-emerald-900'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <ChannelIcon tipe={t} className="w-3.5 h-3.5" />
                  {TYPE_LABEL[t]}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                {form.tipe === 'bank'
                  ? 'Nama Bank'
                  : form.tipe === 'ewallet'
                    ? 'Penyedia E-Wallet'
                    : 'Nama Label QRIS'}
              </label>
              <input
                type="text"
                required
                list="provider-suggestions"
                value={form.provider}
                onChange={(e) => setForm({ ...form, provider: e.target.value })}
                placeholder={TYPE_SUGGESTIONS[form.tipe][0]}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
              <datalist id="provider-suggestions">
                {TYPE_SUGGESTIONS[form.tipe].map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  {form.tipe === 'bank'
                    ? 'Nomor Rekening'
                    : form.tipe === 'ewallet'
                      ? 'Nomor HP / Akun'
                      : 'NMID (Opsional)'}
                </label>
                <input
                  type="text"
                  required={form.tipe !== 'qris'}
                  value={form.nomor}
                  onChange={(e) => setForm({ ...form, nomor: e.target.value })}
                  placeholder={
                    form.tipe === 'bank'
                      ? '7120-8891-4402'
                      : form.tipe === 'ewallet'
                        ? '0812-xxxx-xxxx'
                        : 'ID10261200...'
                  }
                  className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  {form.tipe === 'qris' ? 'Nama Merchant' : 'Atas Nama'}
                </label>
                <input
                  type="text"
                  required
                  value={form.atasNama}
                  onChange={(e) => setForm({ ...form, atasNama: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                />
              </div>
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Peruntukan / Label (Opsional)
              </label>
              <input
                type="text"
                value={form.peruntukan}
                onChange={(e) => setForm({ ...form, peruntukan: e.target.value })}
                placeholder="Contoh: Khusus SPP Formal / Asrama & Makan / Umum"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>

            {form.tipe === 'qris' && (
              <div>
                <label className="block font-medium text-slate-700 mb-1.5">
                  Gambar Kode QRIS Resmi
                </label>
                <label className="flex items-center justify-center gap-2 px-4 py-3 border border-dashed border-slate-300 rounded-lg bg-slate-50/70 hover:bg-slate-100 cursor-pointer transition-colors text-slate-600 font-medium">
                  <ImagePlus className="w-4 h-4 text-emerald-800" />
                  <span>
                    {form.qrisDataUrl
                      ? 'Ganti Gambar QRIS'
                      : 'Unggah Gambar QRIS (PNG/JPG)'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleQrisUpload}
                    className="hidden"
                  />
                </label>
                {form.qrisDataUrl && (
                  <div className="mt-2.5 flex items-center gap-3 p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    <img
                      src={form.qrisDataUrl}
                      alt="Pratinjau QRIS"
                      className="w-20 h-24 object-contain bg-white rounded border border-slate-200"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-slate-800 truncate">
                        {form.qrisFileName || 'gambar_qris.png'}
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            qrisDataUrl: '',
                            qrisFileName: '',
                          }))
                        }
                        className="mt-1 text-[11px] font-medium text-red-700 hover:underline"
                      >
                        Hapus gambar
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Instruksi Singkat untuk Wali Murid (Opsional)
              </label>
              <input
                type="text"
                value={form.instruksi}
                onChange={(e) => setForm({ ...form, instruksi: e.target.value })}
                placeholder="Contoh: Cantumkan nama siswa & kelas di berita transfer"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>

            <div className="flex flex-wrap items-center gap-5 pt-1">
              <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700 font-medium">
                <input
                  type="checkbox"
                  checked={form.aktif}
                  onChange={(e) => setForm({ ...form, aktif: e.target.checked })}
                  className="accent-emerald-800"
                />
                Aktif (tampil ke Wali)
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700 font-medium">
                <input
                  type="checkbox"
                  checked={form.isDefault}
                  onChange={(e) => setForm({ ...form, isDefault: e.target.checked })}
                  className="accent-emerald-800"
                />
                Jadikan kanal utama
              </label>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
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
              {editing ? 'Simpan Perubahan' : 'Simpan Kanal'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Lightbox QRIS */}
      <Modal
        open={Boolean(previewQris)}
        onClose={() => setPreviewQris(null)}
        title={previewQris?.provider ?? 'QRIS'}
        subtitle={previewQris?.atasNama}
        size="sm"
      >
        {previewQris?.qrisDataUrl && (
          <div className="space-y-3 text-center">
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex justify-center">
              <img
                src={previewQris.qrisDataUrl}
                alt={previewQris.provider}
                className="max-h-[60vh] w-auto object-contain rounded"
              />
            </div>
            <a
              href={previewQris.qrisDataUrl}
              download={previewQris.qrisFileName || `qris_${previewQris.id}.png`}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950"
            >
              <Download className="w-3.5 h-3.5" />
              Unduh Gambar QRIS
            </a>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && deletePaymentChannel(deleting.id)}
        title="Hapus Kanal Pembayaran?"
        description={`"${deleting?.provider}" akan dihapus dari daftar tujuan transfer. Riwayat transaksi lama yang pernah menggunakan kanal ini tetap aman.`}
        confirmLabel="Hapus Kanal"
      />
    </section>
  );
};
