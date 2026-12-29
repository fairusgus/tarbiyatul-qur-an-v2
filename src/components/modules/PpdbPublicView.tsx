import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CalendarClock,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cloud,
  Copy,
  ExternalLink,
  FileCheck2,
  FileText,
  Globe,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  QrCode,
  Search,
  Smartphone,
  Upload,
  UserPlus,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  EducationLevel,
  PROGRAMS,
  PaymentProofFile,
  PpdbApplicant,
  PpdbDocumentFile,
  PpdbPageConfig,
  PpdbThemeColor,
  ProgramId,
} from '../../types';
import {
  PPDB_STATUS_META,
  getEvaluatedWaves,
  resolveActiveWaveForPage,
} from '../../utils/ppdb';
import {
  readFileAsDataUrl,
  sanitizeFolderSegment,
  uploadFileToAppsScript,
} from '../../utils/appsScriptStorage';
import { formatRupiah, formatTanggal, generateId, getTodayIso } from '../../utils/format';
import { resolveFeeNominal } from '../../utils/fees';
import { PublicPpdbStatusResult, rpcCheckPpdbStatus } from '../../services/supabaseSync';

interface PpdbPublicViewProps {
  slug?: string;
  previewPage?: PpdbPageConfig;
  onBackToPortal?: () => void;
  onSwitchSlug?: (slug: string) => void;
}

const DEFAULT_HERO_IMG = '/src/assets/images/pesantren_campus_hero_1797869811814.jpg';

const THEME_CLASSES: Record<
  PpdbThemeColor,
  {
    heroBg: string;
    primaryBtn: string;
    accentText: string;
    softBox: string;
  }
> = {
  emerald: {
    heroBg: 'from-emerald-950 via-emerald-900 to-slate-900',
    primaryBtn: 'bg-emerald-900 hover:bg-emerald-950 text-white',
    accentText: 'text-emerald-900',
    softBox: 'bg-emerald-50/70 border-emerald-200 text-emerald-950',
  },
  slate: {
    heroBg: 'from-slate-950 via-slate-900 to-emerald-950',
    primaryBtn: 'bg-slate-900 hover:bg-slate-950 text-white',
    accentText: 'text-slate-900',
    softBox: 'bg-slate-100/80 border-slate-200 text-slate-900',
  },
  amber: {
    heroBg: 'from-stone-950 via-amber-950 to-emerald-950',
    primaryBtn: 'bg-amber-800 hover:bg-amber-900 text-white',
    accentText: 'text-amber-900',
    softBox: 'bg-amber-50/80 border-amber-200 text-amber-950',
  },
  sky: {
    heroBg: 'from-slate-950 via-sky-950 to-emerald-950',
    primaryBtn: 'bg-sky-900 hover:bg-sky-950 text-white',
    accentText: 'text-sky-900',
    softBox: 'bg-sky-50/80 border-sky-200 text-sky-950',
  },
};

const TINGKAT_BY_JENJANG: Record<EducationLevel, number[]> = {
  SD: [1, 2, 3, 4, 5, 6],
  MI: [1, 2, 3, 4, 5, 6],
  SMP: [7, 8, 9],
  MTs: [7, 8, 9],
  SMA: [10, 11, 12],
  MA: [10, 11, 12],
};

function toWhatsAppHref(phone: string, text: string): string {
  const digits = phone.replace(/\D/g, '');
  const normalized = digits.startsWith('0')
    ? `62${digits.slice(1)}`
    : digits.startsWith('62')
      ? digits
      : digits
        ? `62${digits}`
        : '';
  if (!normalized) return '#ppdb-footer';
  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}

export const PpdbPublicView: React.FC<PpdbPublicViewProps> = ({
  slug,
  previewPage,
  onBackToPortal,
  onSwitchSlug,
}) => {
  const { data, submitPpdbApplicant, showToast } = useApp();
  const isBuilderPreview = Boolean(previewPage);

  // Jam real-time berbasis Date.now() agar gelombang otomatis berpindah tanpa reload
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const activePages = useMemo(
    () => data.ppdbPages.filter((p) => p.aktif),
    [data.ppdbPages],
  );

  const page: PpdbPageConfig | undefined = useMemo(() => {
    if (previewPage) return previewPage;
    if (slug) {
      const exact = data.ppdbPages.find((p) => p.slug === slug);
      if (exact) return exact;
    }
    return activePages[0] ?? data.ppdbPages[0];
  }, [previewPage, slug, data.ppdbPages, activePages]);

  const evaluatedWaves = useMemo(
    () => getEvaluatedWaves(data.ppdbWaves, data.ppdbApplicants, nowMs),
    [data.ppdbWaves, data.ppdbApplicants, nowMs],
  );

  const waveResolution = useMemo(() => {
    if (!page) return { activeWave: null, displayWave: null, mode: 'none' as const };
    return resolveActiveWaveForPage(page, evaluatedWaves);
  }, [page, evaluatedWaves]);

  const [heroImgError, setHeroImgError] = useState(false);
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [sliderPaused, setSliderPaused] = useState(false);
  const [openFaqId, setOpenFaqId] = useState<string | null>(null);
  const [lookupOpen, setLookupOpen] = useState(false);
  const [lookupKode, setLookupKode] = useState('');
  const [lookupNik, setLookupNik] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupSearched, setLookupSearched] = useState(false);
  const [lookupResult, setLookupResult] = useState<PublicPpdbStatusResult | null>(null);
  const [submittingForm, setSubmittingForm] = useState(false);
  const [submittedApplicant, setSubmittedApplicant] = useState<PpdbApplicant | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Form Biodata Siswa
  const [namaLengkap, setNamaLengkap] = useState('');
  const [nkk, setNkk] = useState('');
  const [nik, setNik] = useState('');
  const [nisn, setNisn] = useState('');
  const [jenisKelamin, setJenisKelamin] = useState<'L' | 'P'>('L');
  const [tempatLahir, setTempatLahir] = useState('');
  const [tanggalLahir, setTanggalLahir] = useState('2014-05-10');
  const [anakKe, setAnakKe] = useState<number>(1);
  const [jumlahSaudara, setJumlahSaudara] = useState<number>(2);
  const [alamatLengkap, setAlamatLengkap] = useState('');
  const [kota, setKota] = useState('');
  const [asalSekolah, setAsalSekolah] = useState('');
  const [jenjangTujuan, setJenjangTujuan] = useState<EducationLevel>(
    page?.targetJenjangList[0] ?? 'SMP',
  );
  const [tingkatTujuan, setTingkatTujuan] = useState<number>(
    TINGKAT_BY_JENJANG[page?.targetJenjangList[0] ?? 'SMP'][0],
  );
  const [programs, setPrograms] = useState<ProgramId[]>(['formal', 'pesantren']);
  const [ukuranSeragam, setUkuranSeragam] = useState<'S' | 'M' | 'L' | 'XL' | 'XXL'>('M');
  const [catatanKesehatan, setCatatanKesehatan] = useState('');

  // Form Orang Tua & Wali
  const [namaAyah, setNamaAyah] = useState('');
  const [pekerjaanAyah, setPekerjaanAyah] = useState('');
  const [namaIbu, setNamaIbu] = useState('');
  const [pekerjaanIbu, setPekerjaanIbu] = useState('');
  const [namaWali, setNamaWali] = useState('');
  const [hubunganWali, setHubunganWali] = useState('Ayah Kandung');
  const [nikWali, setNikWali] = useState('');
  const [penghasilanWali, setPenghasilanWali] = useState('Rp 5.000.000 - Rp 10.000.000');
  const [noWhatsapp, setNoWhatsapp] = useState('');
  const [emailWali, setEmailWali] = useState('');
  const [catatanPendaftar, setCatatanPendaftar] = useState('');

  // Dokumen & Bukti Pembayaran
  const [documents, setDocuments] = useState<Record<string, PpdbDocumentFile>>({});
  const [uploadingReqId, setUploadingReqId] = useState<string | null>(null);

  const activeChannels = useMemo(
    () =>
      data.paymentChannels
        .filter((c) => c.aktif)
        .sort((a, b) => Number(b.isDefault) - Number(a.isDefault)),
    [data.paymentChannels],
  );
  const [selectedChannelId, setSelectedChannelId] = useState<string>(
    activeChannels[0]?.id ?? '',
  );
  const [paymentProof, setPaymentProof] = useState<PaymentProofFile | undefined>(undefined);
  const [uploadingProof, setUploadingProof] = useState(false);

  const selectedChannel = useMemo(
    () => activeChannels.find((c) => c.id === selectedChannelId) ?? activeChannels[0] ?? null,
    [activeChannels, selectedChannelId],
  );

  useEffect(() => {
    if (!page) return;
    if (!page.targetJenjangList.includes(jenjangTujuan)) {
      const nextJenjang = page.targetJenjangList[0] ?? 'SMP';
      setJenjangTujuan(nextJenjang);
      setTingkatTujuan(TINGKAT_BY_JENJANG[nextJenjang][0]);
    }
    setHeroImgError(false);
    setActiveSlideIdx(0);
  }, [page, jenjangTujuan]);

  const slidePhotos = useMemo(() => page?.slidePhotos ?? [], [page]);
  useEffect(() => {
    if (slidePhotos.length <= 1 || sliderPaused) return;
    const timer = window.setInterval(() => {
      setActiveSlideIdx((prev) => (prev + 1) % slidePhotos.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [slidePhotos.length, sliderPaused]);

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey((p) => (p === key ? null : p)), 1800);
  };

  const relevantFeeItems = useMemo(
    () =>
      data.feeItems.filter(
        (f) =>
          f.aktif &&
          (f.targetMode === 'semua' ||
            (f.targetProgram && (page?.allowedPrograms.includes(f.targetProgram) ?? false))),
      ),
    [data.feeItems, page?.allowedPrograms],
  );

  // Tarif per jenjang/tingkat tujuan (menghormati tierOverrides), fallback nominal default
  const feeDisplayRows = useMemo(
    () =>
      relevantFeeItems.map((f) => {
        const nominal = resolveFeeNominal(
          f,
          jenjangTujuan && tingkatTujuan
            ? { jenjang: jenjangTujuan, tingkat: tingkatTujuan }
            : undefined,
        );
        return {
          id: f.id,
          nama: f.nama,
          deskripsi: f.deskripsi,
          kategori: f.kategori,
          nominal,
        };
      }),
    [relevantFeeItems, jenjangTujuan, tingkatTujuan],
  );

  if (!page) {
    return (
      <div className="min-h-screen bg-[#F6F7F6] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-6 text-center space-y-3">
          <Globe className="w-8 h-8 text-slate-400 mx-auto" />
          <h1 className="text-base font-semibold text-slate-900">
            Halaman PPDB Tidak Ditemukan
          </h1>
          <p className="text-xs text-slate-500">
            Slug PPDB yang diminta belum tersedia atau sedang dinonaktifkan oleh panitia.
          </p>
          {onBackToPortal && (
            <button
              type="button"
              onClick={onBackToPortal}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Kembali ke Portal Utama
            </button>
          )}
        </div>
      </div>
    );
  }

  const theme = THEME_CLASSES[page.themeColor] ?? THEME_CLASSES.emerald;
  const activeWave = waveResolution.activeWave;
  const displayWave = waveResolution.displayWave;
  const feeAmount = activeWave?.wave.biayaPendaftaran ?? displayWave?.wave.biayaPendaftaran ?? 0;

  const toggleProgram = (progId: ProgramId) => {
    setPrograms((prev) =>
      prev.includes(progId)
        ? prev.length > 1
          ? prev.filter((p) => p !== progId)
          : prev
        : [...prev, progId],
    );
  };

  const handleUploadDoc = async (reqId: string, reqKode: string, reqNama: string, file: File) => {
    setUploadingReqId(reqId);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const waveTag = displayWave
        ? `${displayWave.wave.tahunAjaran} - ${displayWave.wave.kode}`
        : 'PPDB_Umum';
      const candidateLabel = sanitizeFolderSegment(namaLengkap.trim() || 'Calon_Pendaftar');

      const segments =
        data.appsScriptSettings.ppdbFolderPattern === 'tahun_gelombang_pendaftar'
          ? ['PPDB', waveTag, candidateLabel]
          : data.appsScriptSettings.ppdbFolderPattern === 'slug_pendaftar'
            ? ['PPDB', page.slug, candidateLabel]
            : ['PPDB', candidateLabel];

      const result = await uploadFileToAppsScript({
        settings: data.appsScriptSettings,
        folderSegments: segments,
        fileName: `${reqKode}_${file.name}`,
        mimeType: file.type || 'application/octet-stream',
        dataUrl,
      });

      setDocuments((prev) => ({
        ...prev,
        [reqId]: {
          requirementId: reqId,
          kode: reqKode,
          namaDokumen: reqNama,
          fileName: file.name,
          mimeType: file.type || 'application/octet-stream',
          dataUrl: result.dataUrl,
          driveUrl: result.driveUrl,
          driveFileId: result.driveFileId,
          driveFolderPath: result.driveFolderPath,
          storageMode: result.storageMode,
          uploadedAt: new Date().toISOString(),
          verifikasiStatus: 'menunggu',
        },
      }));

      if (result.errorMessage) {
        showToast(result.errorMessage, 'info');
      } else if (result.storageMode === 'apps_script') {
        showToast(`${reqNama} diarsipkan ke Google Drive.`);
      }
    } catch {
      showToast(`Gagal membaca berkas ${file.name}.`, 'error');
    } finally {
      setUploadingReqId(null);
    }
  };

  const handleUploadPaymentProof = async (file: File) => {
    setUploadingProof(true);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const today = getTodayIso();
      const periode = today.slice(0, 7);
      const candidateLabel = sanitizeFolderSegment(namaLengkap.trim() || 'Calon_Pendaftar');
      const segments =
        data.appsScriptSettings.financeFolderPattern === 'tahun_bulan'
          ? ['Keuangan - Bukti Transfer', periode.slice(0, 4), periode.slice(5, 7)]
          : data.appsScriptSettings.financeFolderPattern === 'siswa_periode'
            ? ['Keuangan - Bukti Transfer', candidateLabel, periode]
            : ['Keuangan - Bukti Transfer', periode, `PPDB - ${candidateLabel} - ${today}`];

      const shouldUploadDrive =
        data.appsScriptSettings.enabled && data.appsScriptSettings.autoArchiveTransferProofs;
      const result = shouldUploadDrive
        ? await uploadFileToAppsScript({
            settings: data.appsScriptSettings,
            folderSegments: segments,
            fileName: `PPDB_BuktiTransfer_${candidateLabel}_${file.name}`,
            mimeType: file.type || 'image/jpeg',
            dataUrl,
          })
        : {
            ok: true,
            storageMode: 'local' as const,
            fileName: file.name,
            mimeType: file.type,
            dataUrl,
            driveUrl: undefined,
            driveFileId: undefined,
            driveFolderPath: segments.join('/'),
          };

      setPaymentProof({
        id: generateId('prf-ppdb'),
        nama: file.name,
        dataUrl: result.dataUrl,
        driveUrl: result.driveUrl,
        driveFileId: result.driveFileId,
        driveFolderPath: result.driveFolderPath,
        storageMode: result.storageMode,
      });
    } finally {
      setUploadingProof(false);
    }
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBuilderPreview) {
      showToast('Ini adalah pratinjau Website Builder. Buka URL slug publik untuk tes pendaftaran penuh.', 'info');
      return;
    }
    if (!activeWave) {
      showToast('Saat ini belum ada gelombang pendaftaran yang sedang dibuka.', 'error');
      return;
    }
    const missingReq = page.documentRequirements.filter(
      (req) => req.wajib && !documents[req.id],
    );
    if (missingReq.length > 0) {
      showToast(
        `Harap unggah dokumen wajib: ${missingReq.map((m) => m.nama).join(', ')}.`,
        'error',
      );
      return;
    }

    setSubmittingForm(true);
    try {
      const created = await submitPpdbApplicant({
        pageId: page.id,
        pageSlug: page.slug,
        waveId: activeWave.wave.id,
        waveNama: activeWave.wave.nama,
        namaLengkap: namaLengkap.trim(),
        nkk: nkk.trim() || undefined,
        nik: nik.trim(),
        nisn: nisn.trim() || undefined,
        jenisKelamin,
        tempatLahir: tempatLahir.trim(),
        tanggalLahir,
        anakKe,
        jumlahSaudara,
        alamatLengkap: alamatLengkap.trim(),
        kota: kota.trim(),
        asalSekolah: asalSekolah.trim(),
        jenjangTujuan,
        tingkatTujuan,
        programs,
        ukuranSeragam,
        catatanKesehatan: catatanKesehatan.trim() || undefined,
        namaAyah: namaAyah.trim(),
        pekerjaanAyah: pekerjaanAyah.trim() || undefined,
        namaIbu: namaIbu.trim(),
        pekerjaanIbu: pekerjaanIbu.trim() || undefined,
        namaWali: namaWali.trim() || namaAyah.trim(),
        hubunganWali,
        nikWali: nikWali.trim() || undefined,
        penghasilanWali,
        noWhatsapp: noWhatsapp.trim(),
        emailWali: emailWali.trim(),
        documents: Object.values(documents),
        biayaPendaftaran: activeWave.wave.biayaPendaftaran,
        paymentChannelId: activeWave.wave.biayaPendaftaran > 0 ? selectedChannel?.id : undefined,
        paymentChannelLabel:
          activeWave.wave.biayaPendaftaran > 0 && selectedChannel
            ? `${selectedChannel.provider}${selectedChannel.nomor ? ` · ${selectedChannel.nomor}` : ''}`
            : undefined,
        paymentProof,
        catatanPendaftar: catatanPendaftar.trim() || undefined,
      });
      if (created) {
        setSubmittedApplicant(created);
      }
    } finally {
      setSubmittingForm(false);
    }
  };

  const handleLookupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanKode = lookupKode.trim();
    const cleanNik = lookupNik.trim();
    if (!cleanKode || !cleanNik) {
      showToast('Masukkan Kode Registrasi dan NIK calon siswa.', 'error');
      return;
    }

    setLookupLoading(true);
    setLookupSearched(true);
    try {
      // Cek cepat di memori sesi saat ini jika tersedia
      const localMatch = data.ppdbApplicants.find(
        (a) =>
          a.kodeRegistrasi.toLowerCase() === cleanKode.toLowerCase() &&
          a.nik.replace(/\D/g, '') === cleanNik.replace(/\D/g, ''),
      );
      if (localMatch) {
        setLookupResult({
          kodeRegistrasi: localMatch.kodeRegistrasi,
          namaLengkap: localMatch.namaLengkap,
          jenjangTujuan: localMatch.jenjangTujuan,
          waveNama: localMatch.waveNama,
          status: localMatch.status,
          paymentVerified: localMatch.paymentVerified,
          jadwalTes: localMatch.jadwalTes,
          catatanPanitia: localMatch.catatanPanitia,
          createdAt: localMatch.createdAt,
        });
        return;
      }

      const remoteMatch = await rpcCheckPpdbStatus(cleanKode, cleanNik);
      setLookupResult(remoteMatch);
    } finally {
      setLookupLoading(false);
    }
  };

  const scrollToForm = () => {
    const el = document.getElementById('ppdb-form-section');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const scrollToContact = () => {
    const el =
      document.getElementById('ppdb-contact-section') ??
      document.getElementById('ppdb-footer');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#F6F7F6] text-slate-900">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/logo.png"
              alt="Logo Yayasan Tarbiyatul Quran"
              className="w-8 h-8 rounded-full object-contain shrink-0 drop-shadow-xs bg-white p-0.5 border border-slate-100"
            />
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                {data.reportSettings.namaSekolah}
              </p>
              <p className="text-[10px] font-mono text-slate-500 truncate">?ppdb={page.slug}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!isBuilderPreview && activePages.length > 1 && onSwitchSlug && (
              <select
                value={page.slug}
                onChange={(e) => onSwitchSlug(e.target.value)}
                aria-label="Pilih jalur PPDB"
                className="hidden sm:block px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              >
                {activePages.map((p) => (
                  <option key={p.id} value={p.slug}>
                    /{p.slug}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={scrollToContact}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              <Phone className="w-3.5 h-3.5 text-emerald-800" />
              <span className="hidden sm:inline">Hubungi Kami</span>
            </button>
            <button
              type="button"
              onClick={() => setLookupOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Cek Status</span>
            </button>
            {onBackToPortal && !isBuilderPreview && (
              <button
                type="button"
                onClick={onBackToPortal}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Portal Login
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Panel Cek Status Pendaftar */}
      {lookupOpen && (
        <section className="bg-white border-b border-slate-200">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 py-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Cek Status Pendaftaran & Jadwal Seleksi
                </h2>
                <p className="text-xs text-slate-500">
                  Masukkan Kode Registrasi dan NIK calon siswa untuk memeriksa status verifikasi di database.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLookupOpen(false)}
                className="text-xs text-slate-500 hover:text-slate-900"
              >
                Tutup
              </button>
            </div>
            <form onSubmit={handleLookupSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <div className="sm:col-span-5">
                <input
                  type="text"
                  required
                  value={lookupKode}
                  onChange={(e) => setLookupKode(e.target.value)}
                  placeholder="Kode Registrasi (mis. PPDB-2027-G1-XXXX)"
                  className="w-full px-3 py-2.5 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-emerald-800"
                />
              </div>
              <div className="sm:col-span-4">
                <input
                  type="text"
                  required
                  value={lookupNik}
                  onChange={(e) => setLookupNik(e.target.value)}
                  placeholder="16 digit NIK Calon Siswa"
                  className="w-full px-3 py-2.5 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-emerald-800"
                />
              </div>
              <div className="sm:col-span-3">
                <button
                  type="submit"
                  disabled={lookupLoading}
                  className={`w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-medium rounded-lg disabled:opacity-60 ${theme.primaryBtn}`}
                >
                  {lookupLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Search className="w-3.5 h-3.5" />
                  )}
                  {lookupLoading ? 'Mencari...' : 'Cek Status'}
                </button>
              </div>
            </form>
            {lookupSearched && !lookupLoading && (
              <div className="space-y-2">
                {!lookupResult ? (
                  <p className="text-xs text-slate-500 py-2">
                    Data pendaftaran tidak ditemukan. Pastikan Kode Registrasi dan NIK calon siswa sesuai.
                  </p>
                ) : (
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <div className="space-y-1">
                      <p className="font-mono font-semibold text-slate-900">
                        {lookupResult.kodeRegistrasi} · {lookupResult.namaLengkap}
                      </p>
                      <p className="text-slate-600">
                        {lookupResult.waveNama} · Tujuan {lookupResult.jenjangTujuan} ·{' '}
                        {lookupResult.paymentVerified
                          ? 'Pembayaran daftar terverifikasi'
                          : 'Menunggu verifikasi pembayaran'}
                      </p>
                      {lookupResult.jadwalTes && (
                        <p className="text-indigo-800 font-medium">
                          Jadwal Tes: {lookupResult.jadwalTes}
                        </p>
                      )}
                      {lookupResult.catatanPanitia && (
                        <p className="text-slate-500">
                          Catatan Panitia: {lookupResult.catatanPanitia}
                        </p>
                      )}
                    </div>
                    <span
                      className={`font-semibold whitespace-nowrap ${
                        PPDB_STATUS_META[lookupResult.status].colorClass
                      }`}
                    >
                      {PPDB_STATUS_META[lookupResult.status].label}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      {!page.aktif && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2.5 text-center text-xs text-amber-900">
          Halaman slug ini berstatus nonaktif di pengaturan panitia (hanya terlihat pada mode pratinjau).
        </div>
      )}

      {/* Modular Website Builder Blocks */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-12">
        {page.blocks
          .filter((b) => b.enabled)
          .map((block) => {
            if (block.type === 'hero') {
              return (
                <section
                  key={block.id}
                  className="relative overflow-hidden rounded-2xl border border-slate-200 bg-emerald-950 text-white"
                >
                  {!heroImgError ? (
                    <img
                      src={page.heroImageUrl || DEFAULT_HERO_IMG}
                      alt={page.judul}
                      onError={() => setHeroImgError(true)}
                      className="absolute inset-0 w-full h-full object-cover opacity-35"
                    />
                  ) : null}
                  <div
                    className={`absolute inset-0 bg-gradient-to-br ${theme.heroBg} opacity-90`}
                    aria-hidden="true"
                  />
                  <div className="relative z-10 p-6 sm:p-10 lg:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                    <div className="lg:col-span-7 space-y-4">
                      <p className="text-xs font-medium text-emerald-200 tracking-wide">
                        {page.badgeTeks}
                      </p>
                      <h1
                        className="text-2xl sm:text-4xl font-semibold tracking-tight leading-tight"
                        style={{ textWrap: 'balance' }}
                      >
                        {page.judul}
                      </h1>
                      <p className="text-sm text-slate-200/90 leading-relaxed max-w-2xl">
                        {page.subjudul}
                      </p>
                      <div className="flex flex-wrap items-center gap-3 pt-2">
                        <button
                          type="button"
                          onClick={scrollToForm}
                          className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-emerald-950 bg-white rounded-lg hover:bg-emerald-50 transition-colors"
                        >
                          <UserPlus className="w-4 h-4" />
                          Daftar Sekarang
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setLookupOpen(true)}
                          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-white border border-white/25 rounded-lg hover:bg-white/10 transition-colors"
                        >
                          <Search className="w-3.5 h-3.5" />
                          Cek Status Pendaftaran
                        </button>
                      </div>
                    </div>

                    {/* Kartu Gelombang Aktif Berbasis Date.now() */}
                    <div className="lg:col-span-5">
                      <div className="bg-white/10 backdrop-blur-xs border border-white/20 rounded-xl p-5 space-y-3.5">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="inline-flex items-center gap-1.5 text-emerald-200 font-medium">
                            <CalendarClock className="w-4 h-4 shrink-0" />
                            Gelombang Otomatis (Real-time)
                          </span>
                          <span className="font-mono text-[11px] text-white/80">
                            {new Date(nowMs).toLocaleDateString('id-ID', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </span>
                        </div>

                        {displayWave ? (
                          <>
                            <div>
                              <p className="text-lg font-semibold text-white">
                                {displayWave.wave.nama}
                              </p>
                              <p className="text-xs text-slate-200 mt-0.5">
                                {formatTanggal(displayWave.wave.tanggalMulai)} –{' '}
                                {formatTanggal(displayWave.wave.tanggalSelesai)}
                              </p>
                            </div>
                            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-white/15 text-xs">
                              <div>
                                <p className="text-white/70 text-[11px]">Status Saat Ini</p>
                                <p className="font-semibold text-emerald-200 mt-0.5">
                                  {displayWave.statusLabel}
                                </p>
                              </div>
                              <div>
                                <p className="text-white/70 text-[11px]">Sisa Kuota</p>
                                <p className="font-mono font-semibold text-white mt-0.5 tabular-nums">
                                  {displayWave.remainingQuota} / {displayWave.wave.kuota} kursi
                                </p>
                              </div>
                            </div>
                            <p className="text-[11px] text-emerald-100/90">
                              {displayWave.timeHint}
                            </p>
                          </>
                        ) : (
                          <p className="text-xs text-slate-200">
                            Belum ada jadwal gelombang yang dikonfigurasi.
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                </section>
              );
            }

            if (block.type === 'photo_slider') {
              if (slidePhotos.length === 0) return null;
              const safeIdx = activeSlideIdx % slidePhotos.length;
              const currentSlide = slidePhotos[safeIdx];
              return (
                <section key={block.id} className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                        <Camera className="w-5 h-5 text-emerald-800 shrink-0" />
                        {block.title}
                      </h2>
                      {block.subtitle && (
                        <p className="text-xs text-slate-600 mt-0.5">{block.subtitle}</p>
                      )}
                    </div>
                    <span className="text-[11px] font-mono text-slate-500">
                      Foto {safeIdx + 1} / {slidePhotos.length}
                    </span>
                  </div>

                  <div
                    className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs"
                    onMouseEnter={() => setSliderPaused(true)}
                    onMouseLeave={() => setSliderPaused(false)}
                  >
                    {/* Main Slide Viewport */}
                    <div className="relative aspect-[16/9] sm:aspect-[21/9] bg-slate-900 overflow-hidden">
                      <img
                        key={currentSlide.id}
                        src={currentSlide.url}
                        alt={currentSlide.judul}
                        className="w-full h-full object-cover transition-opacity duration-500"
                      />
                      <div
                        className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/20 to-transparent"
                        aria-hidden="true"
                      />

                      {/* Caption Overlay */}
                      <div className="absolute bottom-0 inset-x-0 p-4 sm:p-6 text-white flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                        <div className="max-w-2xl space-y-1">
                          <h3 className="text-base sm:text-xl font-semibold tracking-tight">
                            {currentSlide.judul}
                          </h3>
                          {currentSlide.keterangan && (
                            <p className="text-xs sm:text-sm text-slate-200/95 leading-relaxed">
                              {currentSlide.keterangan}
                            </p>
                          )}
                        </div>
                        {slidePhotos.length > 1 && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            {slidePhotos.map((s, idx) => (
                              <button
                                key={s.id}
                                type="button"
                                onClick={() => setActiveSlideIdx(idx)}
                                aria-label={`Lihat slide ${idx + 1}: ${s.judul}`}
                                className={`h-1.5 rounded-full transition-all ${
                                  idx === safeIdx
                                    ? 'w-6 bg-white'
                                    : 'w-2 bg-white/40 hover:bg-white/70'
                                }`}
                              />
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Navigation Arrows */}
                      {slidePhotos.length > 1 && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              setActiveSlideIdx(
                                (prev) => (prev - 1 + slidePhotos.length) % slidePhotos.length,
                              )
                            }
                            aria-label="Foto sebelumnya"
                            className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-slate-950/50 hover:bg-slate-950/80 text-white backdrop-blur-xs flex items-center justify-center border border-white/20 transition-colors"
                          >
                            <ChevronLeft className="w-5 h-5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setActiveSlideIdx((prev) => (prev + 1) % slidePhotos.length)
                            }
                            aria-label="Foto berikutnya"
                            className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-slate-950/50 hover:bg-slate-950/80 text-white backdrop-blur-xs flex items-center justify-center border border-white/20 transition-colors"
                          >
                            <ChevronRight className="w-5 h-5" />
                          </button>
                        </>
                      )}
                    </div>

                    {/* Thumbnail Strip */}
                    {slidePhotos.length > 1 && (
                      <div className="p-2.5 sm:p-3 bg-slate-50 border-t border-slate-200 flex items-center gap-2 overflow-x-auto">
                        {slidePhotos.map((slide, idx) => {
                          const isCurr = idx === safeIdx;
                          return (
                            <button
                              key={slide.id}
                              type="button"
                              onClick={() => setActiveSlideIdx(idx)}
                              className={`relative shrink-0 w-24 sm:w-28 h-14 sm:h-16 rounded-lg overflow-hidden border-2 transition-all text-left ${
                                isCurr
                                  ? 'border-emerald-800 ring-2 ring-emerald-800/20'
                                  : 'border-transparent opacity-70 hover:opacity-100'
                              }`}
                            >
                              <img
                                src={slide.url}
                                alt={slide.judul}
                                className="w-full h-full object-cover"
                              />
                              <div className="absolute inset-x-0 bottom-0 bg-slate-950/65 px-1.5 py-0.5">
                                <p className="text-[10px] font-medium text-white truncate">
                                  {slide.judul}
                                </p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </section>
              );
            }

            if (block.type === 'wave_schedule') {
              return (
                <section key={block.id} className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-semibold text-slate-900">{block.title}</h2>
                      {block.subtitle && (
                        <p className="text-xs text-slate-600 mt-0.5">{block.subtitle}</p>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-emerald-800" />
                      Status berubah otomatis mengikuti tanggal hari ini
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {evaluatedWaves.map((ev) => {
                      const isActive = activeWave?.wave.id === ev.wave.id;
                      return (
                        <div
                          key={ev.wave.id}
                          className={`bg-white rounded-xl p-5 border space-y-3 ${
                            isActive
                              ? 'border-emerald-800 ring-1 ring-emerald-800/20'
                              : 'border-slate-200'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="font-mono text-[11px] text-slate-500">
                                {ev.wave.kode} · TA {ev.wave.tahunAjaran}
                              </p>
                              <h3 className="text-sm font-semibold text-slate-900 mt-0.5">
                                {ev.wave.nama}
                              </h3>
                            </div>
                            <span
                              className={`text-[11px] font-semibold whitespace-nowrap ${
                                ev.status === 'open'
                                  ? 'text-emerald-800'
                                  : ev.status === 'upcoming'
                                    ? 'text-sky-800'
                                    : 'text-slate-500'
                              }`}
                            >
                              {ev.statusLabel}
                            </span>
                          </div>

                          <p className="text-xs font-mono text-slate-700">
                            {formatTanggal(ev.wave.tanggalMulai)} –{' '}
                            {formatTanggal(ev.wave.tanggalSelesai)}
                          </p>
                          {ev.wave.deskripsi && (
                            <p className="text-xs text-slate-600 leading-relaxed">
                              {ev.wave.deskripsi}
                            </p>
                          )}

                          <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                            <span className="text-slate-500">Biaya Daftar</span>
                            <span className="font-mono font-semibold text-slate-900 tabular-nums">
                              {ev.wave.biayaPendaftaran > 0
                                ? formatRupiah(ev.wave.biayaPendaftaran)
                                : 'Gratis'}
                            </span>
                          </div>
                          {ev.wave.potonganEarlyBird > 0 && (
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-slate-500">Potongan Uang Pangkal</span>
                              <span className="font-mono font-semibold text-emerald-800 tabular-nums">
                                -{formatRupiah(ev.wave.potonganEarlyBird)}
                              </span>
                            </div>
                          )}
                          <p className="text-[11px] text-slate-500">{ev.timeHint}</p>
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            }

            if (block.type === 'programs') {
              return (
                <section key={block.id} className="space-y-4">
                  <div>
                    <h2 className="text-lg font-semibold text-slate-900">{block.title}</h2>
                    {block.subtitle && (
                      <p className="text-xs text-slate-600 mt-0.5">{block.subtitle}</p>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {page.allowedPrograms.map((pid) => {
                      const prog = PROGRAMS[pid];
                      return (
                        <div
                          key={pid}
                          className="bg-white border border-slate-200 rounded-xl p-4 space-y-2"
                        >
                          <h3 className="text-sm font-semibold text-slate-900">{prog.nama}</h3>
                          <p className="text-[11px] font-medium text-emerald-800">
                            {prog.jadwal}
                          </p>
                          <p className="text-xs text-slate-600 leading-relaxed">
                            {prog.deskripsi}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            }

            if (block.type === 'fees') {
              return (
                <section key={block.id} className="space-y-4">
                  <div>
                    <h2 className="text-lg font-semibold text-slate-900">{block.title}</h2>
                    {block.subtitle && (
                      <p className="text-xs text-slate-600 mt-0.5">{block.subtitle}</p>
                    )}
                  </div>
                  <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500">
                          <th className="py-3 px-5">Komponen Biaya</th>
                          <th className="py-3 px-4">Kategori</th>
                          <th className="py-3 px-5 text-right">Tarif Dasar</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-xs">
                        {feeDisplayRows.map((row) => (
                          <tr key={row.id}>
                            <td className="py-3 px-5">
                              <p className="font-semibold text-slate-900">{row.nama}</p>
                              {row.deskripsi && (
                                <p className="text-[11px] text-slate-500 mt-0.5">
                                  {row.deskripsi}
                                </p>
                              )}
                            </td>
                            <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                              {row.kategori === 'bulanan' ? 'Bulanan (SPP)' : 'Sekali Bayar'}
                            </td>
                            <td className="py-3 px-5 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                              {formatRupiah(row.nominal.nominal)}
                              {row.nominal.isTierOverride && row.nominal.tierLabel && (
                                <span className="block text-[10px] font-normal text-slate-400">
                                  {row.nominal.tierLabel}
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              );
            }

            if (block.type === 'requirements') {
              return (
                <section key={block.id} className="space-y-4">
                  <div>
                    <h2 className="text-lg font-semibold text-slate-900">{block.title}</h2>
                    {block.subtitle && (
                      <p className="text-xs text-slate-600 mt-0.5">{block.subtitle}</p>
                    )}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                    {page.documentRequirements.map((req) => (
                      <div
                        key={req.id}
                        className="bg-white border border-slate-200 rounded-xl p-4 space-y-1.5 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] text-slate-500">{req.kode}</span>
                          <span
                            className={`text-[11px] font-semibold ${
                              req.wajib ? 'text-emerald-800' : 'text-slate-500'
                            }`}
                          >
                            {req.wajib ? 'Wajib' : 'Opsional'}
                          </span>
                        </div>
                        <p className="font-semibold text-slate-900 text-sm">{req.nama}</p>
                        <p className="text-[11px] text-slate-500">Format: {req.format}</p>
                        {req.keterangan && (
                          <p className="text-slate-600 pt-1">{req.keterangan}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              );
            }

            if (block.type === 'registration_form') {
              return (
                <section id="ppdb-form-section" key={block.id} className="space-y-4">
                  <div>
                    <h2 className="text-lg font-semibold text-slate-900">{block.title}</h2>
                    {block.subtitle && (
                      <p className="text-xs text-slate-600 mt-0.5">{block.subtitle}</p>
                    )}
                  </div>

                  {submittedApplicant ? (
                    <div className="bg-white border border-emerald-300 rounded-2xl p-6 sm:p-8 space-y-5 text-xs">
                      <div className="flex items-start gap-3">
                        <CheckCircle2 className="w-7 h-7 text-emerald-800 shrink-0" />
                        <div className="space-y-1">
                          <h3 className="text-lg font-semibold text-slate-900">
                            Pendaftaran Berhasil Dikirim
                          </h3>
                          <p className="text-slate-600">
                            Simpan Kode Registrasi di bawah ini untuk memantau status verifikasi berkas & jadwal tes.
                          </p>
                        </div>
                      </div>

                      <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <p className="text-[11px] text-emerald-900">Kode Registrasi Anda</p>
                          <p className="font-mono text-xl font-bold text-emerald-950 mt-0.5">
                            {submittedApplicant.kodeRegistrasi}
                          </p>
                          <p className="text-[11px] text-emerald-800 mt-1">
                            {submittedApplicant.namaLengkap} · {submittedApplicant.waveNama} ·{' '}
                            {submittedApplicant.documents.length} berkas tersimpan
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopy('reg-code', submittedApplicant.kodeRegistrasi)
                          }
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 font-medium text-emerald-900 bg-white border border-emerald-300 rounded-lg hover:bg-emerald-100 shrink-0"
                        >
                          {copiedKey === 'reg-code' ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          {copiedKey === 'reg-code' ? 'Kode Tersalin' : 'Salin Kode'}
                        </button>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setLookupKode(submittedApplicant.kodeRegistrasi);
                            setLookupNik(submittedApplicant.nik);
                            setLookupResult({
                              kodeRegistrasi: submittedApplicant.kodeRegistrasi,
                              namaLengkap: submittedApplicant.namaLengkap,
                              jenjangTujuan: submittedApplicant.jenjangTujuan,
                              waveNama: submittedApplicant.waveNama,
                              status: submittedApplicant.status,
                              paymentVerified: submittedApplicant.paymentVerified,
                              jadwalTes: submittedApplicant.jadwalTes,
                              catatanPanitia: submittedApplicant.catatanPanitia,
                              createdAt: submittedApplicant.createdAt,
                            });
                            setLookupSearched(true);
                            setLookupOpen(true);
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                          className={`px-4 py-2 font-medium rounded-lg ${theme.primaryBtn}`}
                        >
                          Cek Status Pendaftaran
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSubmittedApplicant(null);
                            setNamaLengkap('');
                            setNkk('');
                            setNik('');
                            setDocuments({});
                            setPaymentProof(undefined);
                          }}
                          className="px-4 py-2 font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
                        >
                          Daftarkan Calon Siswa Lain
                        </button>
                      </div>
                    </div>
                  ) : (
                    <form
                      onSubmit={handleSubmitForm}
                      className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-7 space-y-8 text-xs"
                    >
                      {/* Banner Gelombang Terpilih Otomatis */}
                      <div className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${theme.softBox}`}>
                        <div>
                          <p className="font-semibold">
                            {activeWave
                              ? `Gelombang Aktif: ${activeWave.wave.nama}`
                              : 'Pendaftaran Gelombang Saat Ini Belum Dibuka'}
                          </p>
                          <p className="text-[11px] opacity-85 mt-0.5">
                            {activeWave
                              ? `${formatTanggal(activeWave.wave.tanggalMulai)} – ${formatTanggal(activeWave.wave.tanggalSelesai)} · ${activeWave.timeHint}`
                              : displayWave
                                ? `${displayWave.wave.nama}: ${displayWave.timeHint}`
                                : 'Hubungi panitia untuk informasi jadwal gelombang.'}
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium shrink-0">
                          <Cloud className="w-3.5 h-3.5" />
                          {data.appsScriptSettings.enabled
                            ? 'Arsip Google Drive Aktif'
                            : 'Arsip Lokal Browser'}
                        </span>
                      </div>

                      {/* 1. Data Lengkap Calon Siswa */}
                      <div className="space-y-4">
                        <div className="pb-2 border-b border-slate-100">
                          <h3 className="text-sm font-semibold text-slate-900">
                            1. Data Lengkap Calon Siswa / Santri
                          </h3>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            Digunakan otomatis saat penerimaan menjadi data induk siswa aktif.
                          </p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                          <div className="sm:col-span-2">
                            <label className="block font-medium text-slate-700 mb-1">
                              Nama Lengkap (Sesuai Akta) *
                            </label>
                            <input
                              type="text"
                              required
                              value={namaLengkap}
                              onChange={(e) => setNamaLengkap(e.target.value)}
                              placeholder="Contoh: Muhammad Alif Pratama"
                              className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                            />
                          </div>
                          <div>
                            <label className="block font-medium text-slate-700 mb-1">
                              No. Kartu Keluarga (NKK) *
                            </label>
                            <input
                              type="text"
                              required
                              value={nkk}
                              onChange={(e) => setNkk(e.target.value)}
                              placeholder="16 digit NKK"
                              className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                            />
                          </div>
                          <div>
                            <label className="block font-medium text-slate-700 mb-1">
                              NIK Calon Siswa *
                            </label>
                            <input
                              type="text"
                              required
                              value={nik}
                              onChange={(e) => setNik(e.target.value)}
                              placeholder="16 digit NIK"
                              className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                            />
                          </div>
                          <div>
                            <label className="block font-medium text-slate-700 mb-1">
                              NISN (Opsional)
                            </label>
                            <input
                              type="text"
                              value={nisn}
                              onChange={(e) => setNisn(e.target.value)}
                              placeholder="10 digit NISN"
                              className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                            />
                          </div>
                          <div>
                            <label className="block font-medium text-slate-700 mb-1">
                              Jenis Kelamin *
                            </label>
                            <select
                              value={jenisKelamin}
                              onChange={(e) => setJenisKelamin(e.target.value as 'L' | 'P')}
                              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                            >
                              <option value="L">Laki-laki (Putra)</option>
                              <option value="P">Perempuan (Putri)</option>
                            </select>
                          </div>

                          <div>
                            <label className="block font-medium text-slate-700 mb-1">
                              Tempat Lahir *
                            </label>
                            <input
                              type="text"
                              required
                              value={tempatLahir}
                              onChange={(e) => setTempatLahir(e.target.value)}
                              placeholder="Bandung"
                              className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                            />
                          </div>
                          <div>
                            <label className="block font-medium text-slate-700 mb-1">
                              Tanggal Lahir *
                            </label>
                            <input
                              type="date"
                              required
                              value={tanggalLahir}
                              onChange={(e) => setTanggalLahir(e.target.value)}
                              className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="block font-medium text-slate-700 mb-1">
                                Anak Ke
                              </label>
                              <input
                                type="number"
                                min={1}
                                value={anakKe}
                                onChange={(e) => setAnakKe(Number(e.target.value))}
                                className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                              />
                            </div>
                            <div>
                              <label className="block font-medium text-slate-700 mb-1">
                                Jml Saudara
                              </label>
                              <input
                                type="number"
                                min={1}
                                value={jumlahSaudara}
                                onChange={(e) => setJumlahSaudara(Number(e.target.value))}
                                className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                              />
                            </div>
                          </div>

                          <div className="sm:col-span-2">
                            <label className="block font-medium text-slate-700 mb-1">
                              Alamat Lengkap Domisili *
                            </label>
                            <input
                              type="text"
                              required
                              value={alamatLengkap}
                              onChange={(e) => setAlamatLengkap(e.target.value)}
                              placeholder="Nama jalan, nomor rumah, RT/RW, kelurahan, kecamatan"
                              className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                            />
                          </div>
                          <div>
                            <label className="block font-medium text-slate-700 mb-1">
                              Kota / Kabupaten *
                            </label>
                            <input
                              type="text"
                              required
                              value={kota}
                              onChange={(e) => setKota(e.target.value)}
                              placeholder="Bandung"
                              className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                            />
                          </div>

                          <div>
                            <label className="block font-medium text-slate-700 mb-1">
                              Sekolah Asal *
                            </label>
                            <input
                              type="text"
                              required
                              value={asalSekolah}
                              onChange={(e) => setAsalSekolah(e.target.value)}
                              placeholder="Contoh: SDIT Al-Hikmah"
                              className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                            />
                          </div>
                          <div>
                            <label className="block font-medium text-slate-700 mb-1">
                              Jenjang Tujuan *
                            </label>
                            <select
                              value={jenjangTujuan}
                              onChange={(e) => {
                                const j = e.target.value as EducationLevel;
                                setJenjangTujuan(j);
                                setTingkatTujuan(TINGKAT_BY_JENJANG[j][0]);
                              }}
                              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                            >
                              {page.targetJenjangList.map((j) => (
                                <option key={j} value={j}>
                                  {j}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block font-medium text-slate-700 mb-1">
                              Tingkat / Kelas Masuk *
                            </label>
                            <select
                              value={tingkatTujuan}
                              onChange={(e) => setTingkatTujuan(Number(e.target.value))}
                              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                            >
                              {TINGKAT_BY_JENJANG[jenjangTujuan].map((t) => (
                                <option key={t} value={t}>
                                  Kelas {t} {jenjangTujuan}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="block font-medium text-slate-700 mb-1">
                              Ukuran Seragam
                            </label>
                            <select
                              value={ukuranSeragam}
                              onChange={(e) =>
                                setUkuranSeragam(
                                  e.target.value as 'S' | 'M' | 'L' | 'XL' | 'XXL',
                                )
                              }
                              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                            >
                              {(['S', 'M', 'L', 'XL', 'XXL'] as const).map((sz) => (
                                <option key={sz} value={sz}>
                                  Ukuran {sz}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="sm:col-span-2">
                            <label className="block font-medium text-slate-700 mb-1">
                              Catatan Kesehatan / Alergi (Opsional)
                            </label>
                            <input
                              type="text"
                              value={catatanKesehatan}
                              onChange={(e) => setCatatanKesehatan(e.target.value)}
                              placeholder="Kosongkan jika tidak ada riwayat alergi atau khusus"
                              className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block font-medium text-slate-700 mb-1.5">
                            Pilihan Program Pendidikan (Bisa Pilih Lebih Dari Satu) *
                          </label>
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                            {page.allowedPrograms.map((pid) => {
                              const active = programs.includes(pid);
                              return (
                                <button
                                  key={pid}
                                  type="button"
                                  onClick={() => toggleProgram(pid)}
                                  className={`p-3 rounded-lg border text-left transition-colors ${
                                    active
                                      ? 'border-emerald-800 bg-emerald-50 text-emerald-950'
                                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                                  }`}
                                >
                                  <p className="font-semibold">{PROGRAMS[pid].nama}</p>
                                  <p className="text-[11px] opacity-80 mt-0.5">
                                    {PROGRAMS[pid].jadwal}
                                  </p>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      {/* 2. Data Lengkap Orang Tua / Wali */}
                      <div className="space-y-4">
                        <div className="pb-2 border-b border-slate-100">
                          <h3 className="text-sm font-semibold text-slate-900">
                            2. Data Orang Tua & Wali Penanggung Jawab
                          </h3>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            Email & WhatsApp akan digunakan untuk notifikasi seleksi dan akun Wali Murid.
                          </p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                          <div>
                            <label className="block font-medium text-slate-700 mb-1">
                              Nama Ayah Kandung *
                            </label>
                            <input
                              type="text"
                              required
                              value={namaAyah}
                              onChange={(e) => {
                                setNamaAyah(e.target.value);
                                if (!namaWali) setNamaWali(e.target.value);
                              }}
                              className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                            />
                          </div>
                          <div>
                            <label className="block font-medium text-slate-700 mb-1">
                              Pekerjaan Ayah
                            </label>
                            <input
                              type="text"
                              value={pekerjaanAyah}
                              onChange={(e) => setPekerjaanAyah(e.target.value)}
                              className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                            />
                          </div>
                          <div>
                            <label className="block font-medium text-slate-700 mb-1">
                              Nama Ibu Kandung *
                            </label>
                            <input
                              type="text"
                              required
                              value={namaIbu}
                              onChange={(e) => setNamaIbu(e.target.value)}
                              className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                            />
                          </div>

                          <div>
                            <label className="block font-medium text-slate-700 mb-1">
                              Pekerjaan Ibu
                            </label>
                            <input
                              type="text"
                              value={pekerjaanIbu}
                              onChange={(e) => setPekerjaanIbu(e.target.value)}
                              className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                            />
                          </div>
                          <div>
                            <label className="block font-medium text-slate-700 mb-1">
                              Nama Wali Utama *
                            </label>
                            <input
                              type="text"
                              required
                              value={namaWali}
                              onChange={(e) => setNamaWali(e.target.value)}
                              className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                            />
                          </div>
                          <div>
                            <label className="block font-medium text-slate-700 mb-1">
                              Hubungan dengan Siswa
                            </label>
                            <select
                              value={hubunganWali}
                              onChange={(e) => setHubunganWali(e.target.value)}
                              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                            >
                              <option value="Ayah Kandung">Ayah Kandung</option>
                              <option value="Ibu Kandung">Ibu Kandung</option>
                              <option value="Kakek / Nenek">Kakek / Nenek</option>
                              <option value="Paman / Bibi">Paman / Bibi</option>
                              <option value="Wali Lainnya">Wali Lainnya</option>
                            </select>
                          </div>

                          <div>
                            <label className="block font-medium text-slate-700 mb-1">
                              NIK Wali (Opsional)
                            </label>
                            <input
                              type="text"
                              value={nikWali}
                              onChange={(e) => setNikWali(e.target.value)}
                              className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                            />
                          </div>
                          <div>
                            <label className="block font-medium text-slate-700 mb-1">
                              Penghasilan Orang Tua / Bulan
                            </label>
                            <select
                              value={penghasilanWali}
                              onChange={(e) => setPenghasilanWali(e.target.value)}
                              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                            >
                              <option value="< Rp 3.000.000">&lt; Rp 3.000.000</option>
                              <option value="Rp 3.000.000 - Rp 5.000.000">
                                Rp 3.000.000 - Rp 5.000.000
                              </option>
                              <option value="Rp 5.000.000 - Rp 10.000.000">
                                Rp 5.000.000 - Rp 10.000.000
                              </option>
                              <option value="Rp 10.000.000 - Rp 20.000.000">
                                Rp 10.000.000 - Rp 20.000.000
                              </option>
                              <option value="> Rp 20.000.000">&gt; Rp 20.000.000</option>
                            </select>
                          </div>

                          <div>
                            <label className="block font-medium text-slate-700 mb-1">
                              No. WhatsApp Aktif *
                            </label>
                            <input
                              type="tel"
                              required
                              value={noWhatsapp}
                              onChange={(e) => setNoWhatsapp(e.target.value)}
                              placeholder="0812-xxxx-xxxx"
                              className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label className="block font-medium text-slate-700 mb-1">
                              Alamat Email Wali (Opsional)
                            </label>
                            <input
                              type="email"
                              value={emailWali}
                              onChange={(e) => setEmailWali(e.target.value)}
                              placeholder="orangtua@email.com"
                              className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                            />
                          </div>
                        </div>
                      </div>

                      {/* 3. Unggah Dokumen Pendukung */}
                      <div className="space-y-4">
                        <div className="pb-2 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h3 className="text-sm font-semibold text-slate-900">
                              3. Unggah Dokumen Pendukung
                            </h3>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              Berkas otomatis diarahkan ke folder arsip PPDB sesuai pengaturan Apps Script sekolah.
                            </p>
                          </div>
                          <span className="text-[11px] text-slate-500">
                            {Object.keys(documents).length} / {page.documentRequirements.length} terunggah
                          </span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {page.documentRequirements.map((req) => {
                            const uploaded = documents[req.id];
                            const isUploading = uploadingReqId === req.id;
                            return (
                              <div
                                key={req.id}
                                className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col justify-between gap-2.5"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div>
                                    <p className="font-semibold text-slate-900">
                                      {req.nama}{' '}
                                      {req.wajib && (
                                        <span className="text-red-600" aria-hidden="true">
                                          *
                                        </span>
                                      )}
                                    </p>
                                    <p className="text-[11px] text-slate-500 mt-0.5">
                                      {req.format}
                                      {req.keterangan ? ` · ${req.keterangan}` : ''}
                                    </p>
                                  </div>
                                  <span className="font-mono text-[10px] text-slate-400">
                                    {req.kode}
                                  </span>
                                </div>

                                {uploaded ? (
                                  <div className="p-2.5 rounded-lg bg-white border border-emerald-200 flex items-center justify-between gap-2">
                                    <div className="min-w-0">
                                      <p className="font-medium text-emerald-900 truncate flex items-center gap-1.5">
                                        <FileCheck2 className="w-3.5 h-3.5 shrink-0" />
                                        {uploaded.fileName}
                                      </p>
                                      <p className="text-[10px] text-slate-500 truncate mt-0.5">
                                        {uploaded.storageMode === 'apps_script'
                                          ? `Drive: ${uploaded.driveFolderPath}`
                                          : `Lokal (${uploaded.driveFolderPath})`}
                                      </p>
                                    </div>
                                    <label className="px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-slate-100 rounded-md hover:bg-slate-200 cursor-pointer shrink-0">
                                      Ganti
                                      <input
                                        type="file"
                                        accept="image/*,.pdf"
                                        className="hidden"
                                        onChange={(e) => {
                                          const f = e.target.files?.[0];
                                          if (f) handleUploadDoc(req.id, req.kode, req.nama, f);
                                          e.target.value = '';
                                        }}
                                      />
                                    </label>
                                  </div>
                                ) : (
                                  <label className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border border-dashed border-slate-300 bg-white hover:bg-slate-50 cursor-pointer text-slate-700 font-medium">
                                    {isUploading ? (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-800" />
                                    ) : (
                                      <Upload className="w-3.5 h-3.5 text-emerald-800" />
                                    )}
                                    <span>
                                      {isUploading ? 'Mengunggah berkas...' : 'Pilih Berkas'}
                                    </span>
                                    <input
                                      type="file"
                                      accept="image/*,.pdf"
                                      className="hidden"
                                      onChange={(e) => {
                                        const f = e.target.files?.[0];
                                        if (f) handleUploadDoc(req.id, req.kode, req.nama, f);
                                        e.target.value = '';
                                      }}
                                    />
                                  </label>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* 4. Biaya Pendaftaran & Bukti Transfer */}
                      {feeAmount > 0 && (
                        <div className="space-y-4">
                          <div className="pb-2 border-b border-slate-100 flex items-center justify-between">
                            <div>
                              <h3 className="text-sm font-semibold text-slate-900">
                                4. Biaya Pendaftaran & Bukti Transfer
                              </h3>
                              <p className="text-[11px] text-slate-500 mt-0.5">
                                Bukti transfer ikut tersimpan ke folder Keuangan global Apps Script.
                              </p>
                            </div>
                            <span className="font-mono text-sm font-bold text-emerald-900">
                              {formatRupiah(feeAmount)}
                            </span>
                          </div>

                          {activeChannels.length > 0 && (
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                              {activeChannels.map((ch) => {
                                const active = selectedChannel?.id === ch.id;
                                return (
                                  <button
                                    key={ch.id}
                                    type="button"
                                    onClick={() => setSelectedChannelId(ch.id)}
                                    className={`text-left p-3 rounded-lg border transition-colors ${
                                      active
                                        ? 'border-emerald-800 bg-emerald-50/70'
                                        : 'border-slate-200 bg-white hover:bg-slate-50'
                                    }`}
                                  >
                                    <p className="font-semibold text-slate-900 flex items-center gap-1.5">
                                      {ch.tipe === 'ewallet' ? (
                                        <Smartphone className="w-3.5 h-3.5 text-emerald-800" />
                                      ) : ch.tipe === 'qris' ? (
                                        <QrCode className="w-3.5 h-3.5 text-emerald-800" />
                                      ) : (
                                        <Building2 className="w-3.5 h-3.5 text-emerald-800" />
                                      )}
                                      <span className="truncate">{ch.provider}</span>
                                    </p>
                                    {ch.nomor && (
                                      <p className="font-mono text-xs text-emerald-950 mt-1">
                                        {ch.nomor}
                                      </p>
                                    )}
                                    <p className="text-[10px] text-slate-500 mt-0.5">
                                      a.n. {ch.atasNama}
                                    </p>
                                  </button>
                                );
                              })}
                            </div>
                          )}

                          <div>
                            <label className="block font-medium text-slate-700 mb-1.5">
                              Unggah Bukti Transfer Pendaftaran (Opsional / Bisa Menyusul)
                            </label>
                            {paymentProof ? (
                              <div className="p-3 rounded-lg bg-slate-50 border border-emerald-200 flex items-center justify-between gap-3">
                                <div className="flex items-center gap-3 min-w-0">
                                  <img
                                    src={paymentProof.dataUrl}
                                    alt={paymentProof.nama}
                                    className="w-12 h-12 object-cover rounded border border-slate-200 bg-white shrink-0"
                                  />
                                  <div className="min-w-0">
                                    <p className="font-medium text-slate-900 truncate">
                                      {paymentProof.nama}
                                    </p>
                                    <p className="text-[11px] text-slate-500 truncate">
                                      {paymentProof.storageMode === 'apps_script'
                                        ? `Tersimpan di Google Drive (${paymentProof.driveFolderPath})`
                                        : 'Tersimpan lokal'}
                                    </p>
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setPaymentProof(undefined)}
                                  className="text-red-700 hover:underline shrink-0"
                                >
                                  Hapus
                                </button>
                              </div>
                            ) : (
                              <label className="flex items-center justify-center gap-2 px-4 py-3 rounded-lg border border-dashed border-slate-300 bg-slate-50/70 hover:bg-slate-100 cursor-pointer text-slate-600 font-medium">
                                {uploadingProof ? (
                                  <Loader2 className="w-4 h-4 animate-spin text-emerald-800" />
                                ) : (
                                  <FileText className="w-4 h-4 text-emerald-800" />
                                )}
                                <span>
                                  {uploadingProof
                                    ? 'Mengirim bukti transfer...'
                                    : 'Pilih Foto Struk Transfer Pendaftaran'}
                                </span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  className="hidden"
                                  onChange={(e) => {
                                    const f = e.target.files?.[0];
                                    if (f) handleUploadPaymentProof(f);
                                    e.target.value = '';
                                  }}
                                />
                              </label>
                            )}
                          </div>
                        </div>
                      )}

                      <div>
                        <label className="block font-medium text-slate-700 mb-1">
                          Catatan Tambahan / Prestasi Siswa (Opsional)
                        </label>
                        <input
                          type="text"
                          value={catatanPendaftar}
                          onChange={(e) => setCatatanPendaftar(e.target.value)}
                          placeholder="Contoh: Hafalan Al-Qur'an, prestasi lomba, atau kebutuhan khusus"
                          className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                        />
                      </div>

                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-100">
                        <p className="text-[11px] text-slate-500">
                          Dengan mengirim formulir, wali menyatakan seluruh data & dokumen di atas benar.
                        </p>
                        <button
                          type="submit"
                          disabled={submittingForm || (!activeWave && !isBuilderPreview)}
                          className={`inline-flex items-center justify-center gap-2 px-6 py-2.5 text-xs font-semibold rounded-lg transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${theme.primaryBtn}`}
                        >
                          {submittingForm ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <UserPlus className="w-4 h-4" />
                          )}
                          {submittingForm ? 'Mengirim Pendaftaran...' : 'Kirim Pendaftaran PPDB'}
                        </button>
                      </div>
                    </form>
                  )}
                </section>
              );
            }

            if (block.type === 'faq') {
              return (
                <section key={block.id} className="space-y-4">
                  <div>
                    <h2 className="text-lg font-semibold text-slate-900">{block.title}</h2>
                    {block.subtitle && (
                      <p className="text-xs text-slate-600 mt-0.5">{block.subtitle}</p>
                    )}
                  </div>
                  <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
                    {page.faqItems.map((faq) => {
                      const isOpen = openFaqId === faq.id;
                      return (
                        <div key={faq.id}>
                          <button
                            type="button"
                            onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                            className="w-full px-5 py-3.5 text-left flex items-center justify-between gap-3 text-xs font-semibold text-slate-900 hover:bg-slate-50"
                          >
                            <span>{faq.pertanyaan}</span>
                            <ChevronDown
                              className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                                isOpen ? 'rotate-180' : ''
                              }`}
                            />
                          </button>
                          {isOpen && (
                            <p className="px-5 pb-4 text-xs text-slate-600 leading-relaxed">
                              {faq.jawaban}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            }

            if (block.type === 'contact') {
              const waHref = toWhatsAppHref(
                page.contactWhatsapp,
                `Assalamu'alaikum Panitia PPDB ${data.reportSettings.namaSekolah}, saya ingin berkonsultasi mengenai pendaftaran (${page.slug}).`,
              );
              const resolvedMapUrl =
                page.mapsUrl?.trim() ||
                (page.alamatKampus.trim()
                  ? `https://maps.google.com/?q=${encodeURIComponent(page.alamatKampus)}`
                  : '');
              return (
                <section id="ppdb-contact-section" key={block.id} className="space-y-4">
                  <div>
                    <h2 className="text-lg font-semibold text-slate-900">{block.title}</h2>
                    {block.subtitle && (
                      <p className="text-xs text-slate-600 mt-0.5">{block.subtitle}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                    {/* Lokasi & Alamat Sekretariat */}
                    <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 space-y-3 text-xs">
                      <div className="flex items-start gap-3">
                        <div className="w-9 h-9 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-center justify-center shrink-0">
                          <MapPin className="w-4 h-4" />
                        </div>
                        <div className="space-y-1 min-w-0">
                          <p className="font-semibold text-sm text-slate-900">
                            Alamat Sekretariat PPDB
                          </p>
                          <p className="text-slate-600 leading-relaxed">
                            {page.alamatKampus || 'Alamat kampus belum diatur panitia.'}
                          </p>
                        </div>
                      </div>

                      {page.jamOperasional && (
                        <div className="pt-3 border-t border-slate-100 flex items-center gap-2 text-slate-600">
                          <Clock className="w-3.5 h-3.5 text-emerald-800 shrink-0" />
                          <span>
                            Jam Layanan:{' '}
                            <strong className="font-medium text-slate-900">
                              {page.jamOperasional}
                            </strong>
                          </span>
                        </div>
                      )}

                      {resolvedMapUrl && (
                        <div className="pt-1">
                          <a
                            href={resolvedMapUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 font-medium text-emerald-900 bg-emerald-50 border border-emerald-700/30 rounded-lg hover:bg-emerald-100 transition-colors"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            Buka Lokasi di Google Maps
                          </a>
                        </div>
                      )}
                    </div>

                    {/* Kontak Langsung / Hubungi Kami */}
                    <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 space-y-4 text-xs">
                      <div>
                        <p className="font-semibold text-sm text-slate-900">
                          Hubungi Panitia PPDB
                        </p>
                        <p className="text-slate-500 mt-0.5">
                          Konsultasi jalur masuk, biaya pendidikan, dan konfirmasi berkas pendaftaran.
                        </p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/80 space-y-1">
                          <p className="text-[11px] text-slate-500 flex items-center gap-1">
                            <Phone className="w-3 h-3 text-emerald-800" />
                            WhatsApp Panitia
                          </p>
                          <p className="font-mono font-semibold text-slate-900">
                            {page.contactWhatsapp}
                          </p>
                        </div>
                        <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/80 space-y-1 min-w-0">
                          <p className="text-[11px] text-slate-500 flex items-center gap-1">
                            <Mail className="w-3 h-3 text-emerald-800" />
                            Email Resmi
                          </p>
                          <p className="font-mono font-semibold text-slate-900 truncate">
                            {page.contactEmail}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <a
                          href={waHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`inline-flex items-center gap-1.5 px-4 py-2 font-semibold rounded-lg transition-colors ${theme.primaryBtn}`}
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          Chat WhatsApp Panitia
                        </a>
                        <a
                          href={`mailto:${page.contactEmail}`}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
                        >
                          <Mail className="w-3.5 h-3.5" />
                          Kirim Email
                        </a>
                        <button
                          type="button"
                          onClick={() => handleCopy('wa-panitia', page.contactWhatsapp)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 font-medium text-slate-600 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors"
                        >
                          {copiedKey === 'wa-panitia' ? (
                            <Check className="w-3.5 h-3.5 text-emerald-800" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          {copiedKey === 'wa-panitia' ? 'Disalin' : 'Salin WA'}
                        </button>
                      </div>
                    </div>
                  </div>
                </section>
              );
            }

            return null;
          })}
      </main>

      {/* Footer Lengkap PPDB (Alamat, Kontak & Tautan Cepat) */}
      <footer id="ppdb-footer" className="bg-white border-t border-slate-200 mt-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 grid grid-cols-1 md:grid-cols-12 gap-6 text-xs text-slate-600">
          <div className="md:col-span-5 space-y-2">
            <div className="flex items-center gap-2.5">
              <img
                src="/logo.png"
                alt="Logo Yayasan Tarbiyatul Quran"
                className="w-7 h-7 rounded-full object-contain shrink-0 drop-shadow-xs bg-white p-0.5 border border-slate-100"
              />
              <p className="font-bold text-sm text-slate-900">
                {data.reportSettings.namaSekolah}
              </p>
            </div>
            <p className="text-slate-600 leading-relaxed">
              {page.footerCatatan ||
                'Sekretariat Panitia Penerimaan Peserta Didik Baru (PPDB) Terpadu.'}
            </p>
            <p className="font-mono text-[11px] text-slate-400">
              Halaman Resmi: ?ppdb={page.slug}
            </p>
          </div>

          <div className="md:col-span-4 space-y-2">
            <p className="font-semibold text-slate-900">Alamat Sekretariat</p>
            <p className="flex items-start gap-2 text-slate-600 leading-relaxed">
              <MapPin className="w-3.5 h-3.5 text-emerald-800 shrink-0 mt-0.5" />
              <span>{page.alamatKampus}</span>
            </p>
            {page.jamOperasional && (
              <p className="flex items-center gap-2 text-slate-500">
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>{page.jamOperasional}</span>
              </p>
            )}
            {(page.mapsUrl?.trim() || page.alamatKampus.trim()) && (
              <a
                href={
                  page.mapsUrl?.trim() ||
                  `https://maps.google.com/?q=${encodeURIComponent(page.alamatKampus)}`
                }
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-emerald-900 font-medium hover:underline"
              >
                <ExternalLink className="w-3 h-3" />
                Lihat Peta Lokasi
              </a>
            )}
          </div>

          <div className="md:col-span-3 space-y-2">
            <p className="font-semibold text-slate-900">Hubungi Kami</p>
            <a
              href={toWhatsAppHref(
                page.contactWhatsapp,
                `Assalamu'alaikum Panitia PPDB ${data.reportSettings.namaSekolah}, saya ingin bertanya tentang pendaftaran (${page.slug}).`,
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 text-slate-700 hover:text-emerald-900"
            >
              <MessageCircle className="w-3.5 h-3.5 text-emerald-800 shrink-0" />
              <span className="font-mono font-medium">{page.contactWhatsapp}</span>
            </a>
            <a
              href={`mailto:${page.contactEmail}`}
              className="flex items-center gap-2 text-slate-700 hover:text-emerald-900"
            >
              <Mail className="w-3.5 h-3.5 text-emerald-800 shrink-0" />
              <span className="font-mono truncate">{page.contactEmail}</span>
            </a>
            <div className="pt-1 flex flex-wrap gap-3 text-[11px] font-medium">
              <button
                type="button"
                onClick={scrollToForm}
                className="text-emerald-900 hover:underline"
              >
                Formulir Daftar
              </button>
              <button
                type="button"
                onClick={() => {
                  setLookupOpen(true);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="text-slate-600 hover:text-slate-900 hover:underline"
              >
                Cek Status Pendaftar
              </button>
            </div>
          </div>
        </div>
        <div className="border-t border-slate-100 bg-slate-50/70">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-slate-500">
            <span>
              © {new Date(nowMs).getFullYear()} {data.reportSettings.namaSekolah}. Hak cipta dilindungi.
            </span>
            <span>Portal PPDB Online Terintegrasi</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
