import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Cloud,
  Code2,
  Copy,
  FolderTree,
  Loader2,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  AppsScriptFinanceFolderPattern,
  AppsScriptPpdbFolderPattern,
} from '../../types';
import {
  APPS_SCRIPT_CODE_TEMPLATE,
  sanitizeFolderSegment,
  testAppsScriptConnection,
} from '../../utils/appsScriptStorage';
import { Modal } from '../ui/Primitives';

export const AppsScriptSettingsPanel: React.FC = () => {
  const { data, updateAppsScriptSettings, showToast } = useApp();
  const current = data.appsScriptSettings;

  const [enabled, setEnabled] = useState(current.enabled);
  const [webAppUrl, setWebAppUrl] = useState(current.webAppUrl);
  const [rootFolderId, setRootFolderId] = useState(current.rootFolderId);
  const [rootFolderName, setRootFolderName] = useState(current.rootFolderName);
  const [secretToken, setSecretToken] = useState(current.secretToken ?? '');
  const [ppdbPattern, setPpdbPattern] = useState<AppsScriptPpdbFolderPattern>(
    current.ppdbFolderPattern,
  );
  const [financePattern, setFinancePattern] = useState<AppsScriptFinanceFolderPattern>(
    current.financeFolderPattern,
  );
  const [autoArchiveTransferProofs, setAutoArchiveTransferProofs] = useState(
    current.autoArchiveTransferProofs,
  );

  const [testing, setTesting] = useState(false);
  const [codeModalOpen, setCodeModalOpen] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const draftSettings = useMemo(
    () => ({
      ...current,
      enabled,
      webAppUrl: webAppUrl.trim(),
      rootFolderId: rootFolderId.trim(),
      rootFolderName: rootFolderName.trim() || 'Arsip_AlMizan_EduSuite',
      secretToken: secretToken.trim(),
      ppdbFolderPattern: ppdbPattern,
      financeFolderPattern: financePattern,
      autoArchiveTransferProofs,
    }),
    [
      current,
      enabled,
      webAppUrl,
      rootFolderId,
      rootFolderName,
      secretToken,
      ppdbPattern,
      financePattern,
      autoArchiveTransferProofs,
    ],
  );

  const folderPreview = useMemo(() => {
    const root = sanitizeFolderSegment(draftSettings.rootFolderName);
    const ppdbSample =
      ppdbPattern === 'tahun_gelombang_pendaftar'
        ? `${root}/PPDB/2027-2028 - G1/PPDB-2027-G1-0001 - Muhammad Alif/`
        : ppdbPattern === 'slug_pendaftar'
          ? `${root}/PPDB/ppdb-reguler-2027/PPDB-2027-G1-0001 - Muhammad Alif/`
          : `${root}/PPDB/PPDB-2027-G1-0001 - Muhammad Alif/`;

    const financeSample =
      financePattern === 'periode_kode_siswa'
        ? `${root}/Keuangan - Bukti Transfer/2026-12/Rafi Ahmad - 2026-12-21/`
        : financePattern === 'tahun_bulan'
          ? `${root}/Keuangan - Bukti Transfer/2026/12/`
          : `${root}/Keuangan - Bukti Transfer/Rafi Ahmad/2026-12/`;

    return { root, ppdbSample, financeSample };
  }, [draftSettings.rootFolderName, ppdbPattern, financePattern]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateAppsScriptSettings(draftSettings);
  };

  const handleTest = async () => {
    setTesting(true);
    updateAppsScriptSettings(draftSettings);
    const res = await testAppsScriptConnection(draftSettings);
    updateAppsScriptSettings({
      ...draftSettings,
      lastTestedAt: new Date().toISOString(),
      lastTestOk: res.ok,
      lastTestMessage: res.message,
    });
    setTesting(false);
    showToast(res.message, res.ok ? 'sukses' : 'error');
  };

  const handleCopyTemplate = async () => {
    try {
      await navigator.clipboard.writeText(APPS_SCRIPT_CODE_TEMPLATE);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = APPS_SCRIPT_CODE_TEMPLATE;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedCode(true);
    showToast('Kode Google Apps Script (Code.gs) berhasil disalin.');
    window.setTimeout(() => setCopiedCode(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Header Explanation */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-900">
            <Cloud className="w-4 h-4 shrink-0" />
            <span>Penyimpanan Global Aplikasi · Google Drive via Apps Script</span>
          </div>
          <h3 className="text-base font-semibold text-slate-900">
            Arsip Terstruktur Dokumen PPDB & Seluruh Bukti Transfer
          </h3>
          <p className="text-xs text-slate-600 max-w-2xl leading-relaxed">
            Satu jembatan Google Apps Script melayani penyimpanan berkas persyaratan PPDB
            sekaligus bukti transfer pembayaran (SPP, Iuran Opsional, Deposit, & Biaya Pendaftaran)
            agar folder arsip di Google Drive tertata rapi otomatis.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setCodeModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
          >
            <Code2 className="w-3.5 h-3.5 text-emerald-800" />
            Salin Kode Code.gs
          </button>
          <button
            type="button"
            onClick={handleTest}
            disabled={testing || !webAppUrl.trim()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-emerald-900 bg-emerald-50 border border-emerald-700/30 rounded-lg hover:bg-emerald-100 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {testing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" />
            )}
            {testing ? 'Menguji...' : 'Uji Koneksi'}
          </button>
        </div>
      </section>

      {current.lastTestedAt && (
        <div
          className={`px-4 py-3 rounded-xl border text-xs flex items-start gap-2.5 ${
            current.lastTestOk
              ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
              : 'bg-red-50/70 border-red-200 text-red-900'
          }`}
        >
          {current.lastTestOk ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-800 shrink-0 mt-0.5" />
          ) : (
            <XCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
          )}
          <div className="min-w-0">
            <p className="font-semibold">{current.lastTestMessage}</p>
            <p className="text-[11px] opacity-80 mt-0.5">
              Terakhir diuji: {new Date(current.lastTestedAt).toLocaleString('id-ID')}
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Form Settings */}
        <form
          onSubmit={handleSave}
          className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-5 text-xs"
        >
          <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <p className="text-sm font-semibold text-slate-900">
                Aktifkan Penyimpanan Google Apps Script
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Saat nonaktif atau URL kosong, lampiran tetap tersimpan aman di penyimpanan lokal browser sebagai cadangan.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                className="w-4 h-4 accent-emerald-800"
              />
              <span className="font-semibold text-slate-800">
                {enabled ? 'Aktif' : 'Nonaktif'}
              </span>
            </label>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                URL Web App Google Apps Script (/exec)
              </label>
              <input
                type="url"
                value={webAppUrl}
                onChange={(e) => setWebAppUrl(e.target.value)}
                placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                className="w-full px-3 py-2 font-mono text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Deploy sebagai Web App dengan akses <span className="font-medium">Anyone / Siapa saja</span>.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Nama Folder Induk Google Drive
                </label>
                <input
                  type="text"
                  value={rootFolderName}
                  onChange={(e) => setRootFolderName(e.target.value)}
                  placeholder="Arsip_AlMizan_EduSuite"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  ID Folder Utama (Opsional)
                </label>
                <input
                  type="text"
                  value={rootFolderId}
                  onChange={(e) => setRootFolderId(e.target.value)}
                  placeholder="Kosongkan untuk buat otomatis"
                  className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                />
              </div>
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Token Keamanan Bersama (Opsional)
              </label>
              <div className="relative">
                <ShieldCheck className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={secretToken}
                  onChange={(e) => setSecretToken(e.target.value)}
                  placeholder="Samakan dengan DEFAULT_SECRET_TOKEN di Code.gs"
                  className="w-full pl-9 pr-3 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Struktur Folder Arsip PPDB
                </label>
                <select
                  value={ppdbPattern}
                  onChange={(e) => setPpdbPattern(e.target.value as AppsScriptPpdbFolderPattern)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                >
                  <option value="tahun_gelombang_pendaftar">
                    Tahun & Gelombang / NoReg - Nama
                  </option>
                  <option value="slug_pendaftar">Slug Website / NoReg - Nama</option>
                  <option value="pendaftar_saja">Langsung NoReg - Nama</option>
                </select>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Struktur Folder Bukti Transfer
                </label>
                <select
                  value={financePattern}
                  onChange={(e) =>
                    setFinancePattern(e.target.value as AppsScriptFinanceFolderPattern)
                  }
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                >
                  <option value="periode_kode_siswa">
                    Periode Bulan / Nama Siswa - Tanggal
                  </option>
                  <option value="tahun_bulan">Tahun / Bulan</option>
                  <option value="siswa_periode">Nama Siswa / Periode Bulan</option>
                </select>
              </div>
            </div>

            <label className="flex items-start gap-2.5 p-3 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={autoArchiveTransferProofs}
                onChange={(e) => setAutoArchiveTransferProofs(e.target.checked)}
                className="mt-0.5 accent-emerald-800"
              />
              <div>
                <p className="font-semibold text-slate-800">
                  Arsipkan otomatis seluruh bukti transfer SPP, Iuran & Deposit
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Jika dicentang, setiap unggahan struk dari Wali Murid maupun Bendahara ikut dikirim ke folder Keuangan di Google Drive.
                </p>
              </div>
            </label>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950 transition-colors"
            >
              Simpan Pengaturan Penyimpanan
            </button>
          </div>
        </form>

        {/* Live Folder Tree Preview */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4 text-xs">
          <div className="flex items-center gap-2 font-semibold text-slate-900">
            <FolderTree className="w-4 h-4 text-emerald-800" />
            <span>Simulasi Struktur Arsip Google Drive</span>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 font-mono text-[11px] text-slate-700 space-y-2 overflow-x-auto">
            <p className="font-semibold text-slate-900">{folderPreview.root}/</p>
            <div className="pl-3 border-l border-slate-300 space-y-1.5">
              <div>
                <p className="text-emerald-900 font-semibold">├── PPDB/</p>
                <p className="pl-4 text-slate-600 break-all">
                  └── {folderPreview.ppdbSample.replace(`${folderPreview.root}/PPDB/`, '')}
                </p>
                <p className="pl-8 text-slate-500">├── KK_kartu_keluarga.jpg</p>
                <p className="pl-8 text-slate-500">├── AKTA_akta_kelahiran.pdf</p>
                <p className="pl-8 text-slate-500">└── FOTO_pas_foto.jpg</p>
              </div>

              <div className="pt-1">
                <p className="text-emerald-900 font-semibold">
                  └── Keuangan - Bukti Transfer/
                </p>
                <p className="pl-4 text-slate-600 break-all">
                  └──{' '}
                  {folderPreview.financeSample.replace(
                    `${folderPreview.root}/Keuangan - Bukti Transfer/`,
                    '',
                  )}
                </p>
                <p className="pl-8 text-slate-500">├── bukti_spp_desember.jpg</p>
                <p className="pl-8 text-slate-500">└── cicilan_ppdb_g1.jpg</p>
              </div>
            </div>
          </div>

          <div className="space-y-1.5 text-[11px] text-slate-600 leading-relaxed">
            <p className="font-semibold text-slate-800">Langkah Cepat Menyiapkan Apps Script:</p>
            <p>1. Klik tombol <span className="font-medium text-slate-900">Salin Kode Code.gs</span> di atas.</p>
            <p>2. Buka <span className="font-mono text-slate-800">script.google.com</span> &rarr; Project Baru &rarr; tempel kode.</p>
            <p>3. Klik <span className="font-medium text-slate-900">Deploy &rarr; New deployment &rarr; Web app</span>.</p>
            <p>4. Pilih <span className="font-medium text-slate-900">Execute as: Me</span> &amp; <span className="font-medium text-slate-900">Who has access: Anyone</span>, lalu tempel URL `/exec` di sebelah kiri.</p>
          </div>
        </div>
      </div>

      {/* Modal Code.gs */}
      <Modal
        open={codeModalOpen}
        onClose={() => setCodeModalOpen(false)}
        title="Template Kode Google Apps Script (Code.gs)"
        subtitle="Salin seluruh kode ini ke project Google Apps Script Anda untuk mengaktifkan arsip Drive global."
        size="lg"
      >
        <div className="space-y-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-600">
              Mendukung endpoint <span className="font-mono">ping</span> dan{' '}
              <span className="font-mono">uploadFile</span> dengan folder bertingkat otomatis.
            </span>
            <button
              type="button"
              onClick={handleCopyTemplate}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950 shrink-0"
            >
              {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedCode ? 'Tersalin' : 'Salin Semua Kode'}
            </button>
          </div>
          <pre className="p-3.5 rounded-lg bg-slate-950 text-slate-100 font-mono text-[11px] overflow-auto max-h-[55vh] leading-relaxed">
            {APPS_SCRIPT_CODE_TEMPLATE}
          </pre>
        </div>
      </Modal>
    </div>
  );
};
