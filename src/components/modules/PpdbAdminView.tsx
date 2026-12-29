import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CalendarClock,
  Camera,
  Check,
  CheckCircle2,
  Cloud,
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  FileCheck2,
  FileText,
  FolderPlus,
  Globe,
  Image,
  Laptop,
  LayoutTemplate,
  Plus,
  Search,
  Smartphone,
  Trash2,
  Upload,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  EDUCATION_LEVELS,
  EducationLevel,
  PROGRAMS,
  PROGRAM_LIST,
  PpdbApplicant,
  PpdbApplicantStatus,
  PpdbBuilderBlock,
  PpdbDocumentRequirement,
  PpdbPageConfig,
  PpdbSlidePhoto,
  PpdbThemeColor,
  PpdbWave,
  PpdbWaveManualOverride,
  ProgramId,
} from '../../types';
import {
  PPDB_STATUS_META,
  getEvaluatedWaves,
  getPpdbPublicUrl,
  slugifyPpdb,
} from '../../utils/ppdb';
import { formatRupiah, formatTanggal, generateId } from '../../utils/format';
import { ConfirmDialog, EmptyState, Modal } from '../ui/Primitives';
import { TablePagination, usePagination } from '../ui/Pagination';
import SearchableSelect from '../ui/SearchableSelect';
import { AppsScriptSettingsPanel } from './AppsScriptSettingsPanel';
import { PpdbPublicView } from './PpdbPublicView';
import { findWaliByNkk } from '../../utils/family';

type PpdbTab = 'pendaftar' | 'builder' | 'gelombang' | 'dokumen' | 'apps_script';

interface PpdbAdminViewProps {
  onOpenPublicSlug?: (slug: string) => void;
  initialTab?: PpdbTab;
}

export const PpdbAdminView: React.FC<PpdbAdminViewProps> = ({
  onOpenPublicSlug,
  initialTab = 'pendaftar',
}) => {
  const {
    data,
    addPpdbWave,
    updatePpdbWave,
    deletePpdbWave,
    addPpdbPage,
    updatePpdbPage,
    deletePpdbPage,
    updatePpdbApplicant,
    deletePpdbApplicant,
    convertPpdbApplicantToStudent,
    showToast,
  } = useApp();

  const [tab, setTab] = useState<PpdbTab>(initialTab);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(t);
  }, []);

  const evaluatedWaves = useMemo(
    () => getEvaluatedWaves(data.ppdbWaves, data.ppdbApplicants, nowMs),
    [data.ppdbWaves, data.ppdbApplicants, nowMs],
  );

  // ==========================================
  // TAB 1: PENDAFTAR & SELEKSI
  // ==========================================
  const [appQuery, setAppQuery] = useState('');
  const [appWaveFilter, setAppWaveFilter] = useState<string>('all');
  const [appStatusFilter, setAppStatusFilter] = useState<'all' | PpdbApplicantStatus>('all');
  const [selectedApplicantId, setSelectedApplicantId] = useState<string | null>(null);
  const [deletingApplicant, setDeletingApplicant] = useState<PpdbApplicant | null>(null);
  const [convertClassName, setConvertClassName] = useState<string>('');

  const selectedApplicant = useMemo(
    () => data.ppdbApplicants.find((a) => a.id === selectedApplicantId) ?? null,
    [data.ppdbApplicants, selectedApplicantId],
  );

  useEffect(() => {
    if (!selectedApplicant) return;
    const matchClass =
      data.classrooms.find(
        (c) =>
          c.aktif &&
          c.jenjang === selectedApplicant.jenjangTujuan &&
          c.tingkat === selectedApplicant.tingkatTujuan,
      )?.nama ?? `${selectedApplicant.tingkatTujuan}A ${selectedApplicant.jenjangTujuan}`;
    setConvertClassName(matchClass);
  }, [selectedApplicant, data.classrooms]);

  const filteredApplicants = useMemo(() => {
    const q = appQuery.trim().toLowerCase();
    return data.ppdbApplicants.filter((a) => {
      if (appWaveFilter !== 'all' && a.waveId !== appWaveFilter) return false;
      if (appStatusFilter !== 'all' && a.status !== appStatusFilter) return false;
      if (!q) return true;
      return (
        a.kodeRegistrasi.toLowerCase().includes(q) ||
        a.namaLengkap.toLowerCase().includes(q) ||
        a.nik.toLowerCase().includes(q) ||
        (a.nkk ?? '').toLowerCase().includes(q) ||
        a.asalSekolah.toLowerCase().includes(q) ||
        a.noWhatsapp.toLowerCase().includes(q)
      );
    });
  }, [data.ppdbApplicants, appQuery, appWaveFilter, appStatusFilter]);

  const applicantPagination = usePagination(filteredApplicants, {
    initialPageSize: 10,
    resetKey: `${appQuery}|${appWaveFilter}|${appStatusFilter}`,
  });

  const kpiStats = useMemo(() => {
    const total = data.ppdbApplicants.length;
    const verify = data.ppdbApplicants.filter(
      (a) => a.status === 'baru' || a.status === 'verifikasi_berkas',
    ).length;
    const tes = data.ppdbApplicants.filter((a) => a.status === 'jadwal_tes').length;
    const accepted = data.ppdbApplicants.filter((a) => a.status === 'diterima').length;
    const converted = data.ppdbApplicants.filter((a) => Boolean(a.convertedStudentId)).length;
    return { total, verify, tes, accepted, converted };
  }, [data.ppdbApplicants]);

  // ==========================================
  // TAB 2: WEBSITE BUILDER & SLUG
  // ==========================================
  const [selectedPageId, setSelectedPageId] = useState<string>(
    data.ppdbPages[0]?.id ?? '',
  );
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [newPageModalOpen, setNewPageModalOpen] = useState(false);
  const [newPageTitle, setNewPageTitle] = useState('');
  const [newPageSlug, setNewPageSlug] = useState('');
  const [deletingPage, setDeletingPage] = useState<PpdbPageConfig | null>(null);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  const selectedPage = useMemo(
    () =>
      data.ppdbPages.find((p) => p.id === selectedPageId) ??
      data.ppdbPages[0] ??
      null,
    [data.ppdbPages, selectedPageId],
  );

  // Draft untuk live preview sebelum klik Simpan
  const [pageDraft, setPageDraft] = useState<PpdbPageConfig | null>(selectedPage);
  useEffect(() => {
    setPageDraft(selectedPage);
  }, [selectedPage]);

  const handleCopySlugUrl = async (slugValue: string) => {
    const url = getPpdbPublicUrl(slugValue);
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = url;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedSlug(slugValue);
    showToast(`Link PPDB ?ppdb=${slugValue} disalin.`);
    window.setTimeout(() => setCopiedSlug(null), 1800);
  };

  const handleMoveBlock = (index: number, dir: -1 | 1) => {
    if (!pageDraft) return;
    const nextIdx = index + dir;
    if (nextIdx < 0 || nextIdx >= pageDraft.blocks.length) return;
    const copy = [...pageDraft.blocks];
    const [moved] = copy.splice(index, 1);
    copy.splice(nextIdx, 0, moved);
    setPageDraft({ ...pageDraft, blocks: copy });
  };

  // State & Handler Kelola Slide Foto Sekolah
  const [slideModalOpen, setSlideModalOpen] = useState(false);
  const [editingSlideId, setEditingSlideId] = useState<string | null>(null);
  const [slideJudul, setSlideJudul] = useState('');
  const [slideKeterangan, setSlideKeterangan] = useState('');
  const [slideUrl, setSlideUrl] = useState('');

  const handleOpenAddSlide = () => {
    setEditingSlideId(null);
    setSlideJudul('');
    setSlideKeterangan('');
    setSlideUrl('');
    setSlideModalOpen(true);
  };

  const handleOpenEditSlide = (slide: PpdbSlidePhoto) => {
    setEditingSlideId(slide.id);
    setSlideJudul(slide.judul);
    setSlideKeterangan(slide.keterangan ?? '');
    setSlideUrl(slide.url);
    setSlideModalOpen(true);
  };

  const handleSlideImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Pilih berkas gambar (JPG, PNG, atau WebP)', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const rawDataUrl = ev.target?.result as string;
      const img = new window.Image();
      img.onload = () => {
        const maxDim = 1400;
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w > h) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, w, h);
          const compressed = canvas.toDataURL('image/jpeg', 0.85);
          setSlideUrl(compressed);
        } else {
          setSlideUrl(rawDataUrl);
        }
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleSaveSlide = () => {
    if (!slideUrl.trim()) {
      showToast('Harap unggah atau masukkan URL foto slide', 'error');
      return;
    }
    if (!pageDraft) return;
    const currentSlides = pageDraft.slidePhotos ?? [];
    let nextSlides: PpdbSlidePhoto[];
    if (editingSlideId) {
      nextSlides = currentSlides.map((s) =>
        s.id === editingSlideId
          ? {
              ...s,
              url: slideUrl,
              judul: slideJudul.trim() || 'Fasilitas Kampus',
              keterangan: slideKeterangan.trim(),
            }
          : s,
      );
      showToast('Foto slide berhasil diperbarui.', 'sukses');
    } else {
      const newSlide: PpdbSlidePhoto = {
        id: generateId('slide'),
        url: slideUrl,
        judul: slideJudul.trim() || 'Fasilitas Kampus',
        keterangan: slideKeterangan.trim(),
      };
      nextSlides = [...currentSlides, newSlide];
      showToast('Foto slide berhasil ditambahkan ke galeri PPDB.', 'sukses');
    }

    // Pastikan blok photo_slider ada di daftar blok
    let nextBlocks = [...pageDraft.blocks];
    const hasSliderBlock = nextBlocks.some((b) => b.type === 'photo_slider');
    if (!hasSliderBlock) {
      const heroIdx = nextBlocks.findIndex((b) => b.type === 'hero');
      const newBlock: PpdbBuilderBlock = {
        id: generateId('blk'),
        type: 'photo_slider',
        title: 'Galeri & Suasana Kampus',
        subtitle: 'Dokumentasi sarana prasarana sekolah formal, asrama pesantren, dan fasilitas olahraga terpadu',
        enabled: true,
      };
      if (heroIdx !== -1) {
        nextBlocks.splice(heroIdx + 1, 0, newBlock);
      } else {
        nextBlocks.unshift(newBlock);
      }
    }

    const updatedPage = {
      ...pageDraft,
      slidePhotos: nextSlides,
      blocks: nextBlocks,
    };
    setPageDraft(updatedPage);
    updatePpdbPage(pageDraft.id, updatedPage);
    setSlideModalOpen(false);
    setEditingSlideId(null);
    setSlideUrl('');
    setSlideJudul('');
    setSlideKeterangan('');
  };

  const handleMoveSlide = (index: number, dir: -1 | 1) => {
    if (!pageDraft) return;
    const current = [...(pageDraft.slidePhotos ?? [])];
    const nextIdx = index + dir;
    if (nextIdx < 0 || nextIdx >= current.length) return;
    const [moved] = current.splice(index, 1);
    current.splice(nextIdx, 0, moved);
    const updated = { ...pageDraft, slidePhotos: current };
    setPageDraft(updated);
    updatePpdbPage(pageDraft.id, updated);
  };

  const handleDeleteSlide = (id: string) => {
    if (!pageDraft) return;
    const filtered = (pageDraft.slidePhotos ?? []).filter((s) => s.id !== id);
    const updated = { ...pageDraft, slidePhotos: filtered };
    setPageDraft(updated);
    updatePpdbPage(pageDraft.id, updated);
    showToast('Foto slide dihapus dari PPDB.');
  };

  const handleCreatePage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPageTitle.trim()) return;
    const base = data.ppdbPages[0];
    const created = addPpdbPage({
      slug: slugifyPpdb(newPageSlug || newPageTitle),
      judul: newPageTitle.trim(),
      subjudul:
        base?.subjudul ??
        'Penerimaan peserta didik baru terintegrasi Sekolah Formal, Pesantren, dan Tahfidz.',
      badgeTeks: 'Tahun Ajaran 2027/2028 · Jalur Khusus',
      aktif: true,
      themeColor: 'emerald',
      heroImageUrl: base?.heroImageUrl,
      slidePhotos: base?.slidePhotos ?? [],
      autoWaveByDateNow: true,
      targetJenjangList: ['SMP', 'SMA'],
      allowedPrograms: ['formal', 'pesantren', 'tahfidz', 'sepak_bola'],
      contactWhatsapp: base?.contactWhatsapp ?? '0811-2300-4411',
      contactEmail: base?.contactEmail ?? 'ppdb@almizan.sch.id',
      alamatKampus: base?.alamatKampus ?? 'Bandung',
      jamOperasional: base?.jamOperasional ?? 'Senin–Sabtu, 07.30–16.00 WIB',
      mapsUrl: base?.mapsUrl,
      footerCatatan:
        base?.footerCatatan ??
        'Sekretariat Panitia Penerimaan Peserta Didik Baru (PPDB) Terpadu.',
      documentRequirements: base?.documentRequirements ?? [],
      faqItems: base?.faqItems ?? [],
      blocks: base?.blocks ?? [
        { id: generateId('blk'), type: 'hero', title: 'Hero Utama', enabled: true },
        { id: generateId('blk'), type: 'photo_slider', title: 'Galeri & Suasana Kampus', enabled: true },
        { id: generateId('blk'), type: 'wave_schedule', title: 'Jadwal Gelombang', enabled: true },
        { id: generateId('blk'), type: 'registration_form', title: 'Formulir Pendaftaran', enabled: true },
        { id: generateId('blk'), type: 'contact', title: 'Hubungi Kami & Lokasi Sekretariat', enabled: true },
      ],
    });
    setSelectedPageId(created.id);
    setNewPageModalOpen(false);
    setNewPageTitle('');
    setNewPageSlug('');
  };

  // ==========================================
  // TAB 3: GELOMBANG OTOMATIS
  // ==========================================
  const [waveModalOpen, setWaveModalOpen] = useState(false);
  const [editingWave, setEditingWave] = useState<PpdbWave | null>(null);
  const [deletingWave, setDeletingWave] = useState<PpdbWave | null>(null);

  const [wNama, setWNama] = useState('');
  const [wKode, setWKode] = useState('');
  const [wTahun, setWTahun] = useState('2027/2028');
  const [wMulai, setWMulai] = useState('2027-02-01');
  const [wSelesai, setWSelesai] = useState('2027-03-31');
  const [wKuota, setWKuota] = useState(50);
  const [wBiaya, setWBiaya] = useState(250000);
  const [wDiskon, setWDiskon] = useState(0);
  const [wDeskripsi, setWDeskripsi] = useState('');
  const [wOverride, setWOverride] = useState<PpdbWaveManualOverride>('auto');

  const openWaveModal = (wave?: PpdbWave) => {
    if (wave) {
      setEditingWave(wave);
      setWNama(wave.nama);
      setWKode(wave.kode);
      setWTahun(wave.tahunAjaran);
      setWMulai(wave.tanggalMulai);
      setWSelesai(wave.tanggalSelesai);
      setWKuota(wave.kuota);
      setWBiaya(wave.biayaPendaftaran);
      setWDiskon(wave.potonganEarlyBird);
      setWDeskripsi(wave.deskripsi ?? '');
      setWOverride(wave.manualOverride);
    } else {
      setEditingWave(null);
      setWNama(`Gelombang ${data.ppdbWaves.length + 1}`);
      setWKode(`G${data.ppdbWaves.length + 1}`);
      setWTahun('2027/2028');
      setWMulai('2027-06-01');
      setWSelesai('2027-06-30');
      setWKuota(40);
      setWBiaya(300000);
      setWDiskon(0);
      setWDeskripsi('');
      setWOverride('auto');
    }
    setWaveModalOpen(true);
  };

  const handleSaveWave = (e: React.FormEvent) => {
    e.preventDefault();
    const payload: Omit<PpdbWave, 'id'> = {
      nama: wNama.trim(),
      kode: wKode.trim().toUpperCase() || 'G1',
      tahunAjaran: wTahun.trim(),
      tanggalMulai: wMulai,
      tanggalSelesai: wSelesai,
      kuota: Math.max(1, Number(wKuota)),
      biayaPendaftaran: Math.max(0, Number(wBiaya)),
      potonganEarlyBird: Math.max(0, Number(wDiskon)),
      deskripsi: wDeskripsi.trim() || undefined,
      manualOverride: wOverride,
    };
    if (editingWave) {
      updatePpdbWave(editingWave.id, payload);
    } else {
      addPpdbWave(payload);
    }
    setWaveModalOpen(false);
  };

  // ==========================================
  // TAB 4: DOKUMEN PENDUKUNG
  // ==========================================
  const [docPageId, setDocPageId] = useState<string>(data.ppdbPages[0]?.id ?? '');
  const [editingDocId, setEditingDocId] = useState<string | null>(null);
  const [newDocKode, setNewDocKode] = useState('');
  const [newDocNama, setNewDocNama] = useState('');
  const [newDocFormat, setNewDocFormat] = useState('JPG / PNG / PDF');
  const [newDocKet, setNewDocKet] = useState('');
  const [newDocWajib, setNewDocWajib] = useState(true);

  const DOC_PRESETS: Array<Omit<PpdbDocumentRequirement, 'id'>> = [
    { kode: 'KK', nama: 'Kartu Keluarga (KK)', wajib: true, format: 'JPG / PNG / PDF', keterangan: 'Scan/foto jelas seluruh anggota keluarga & NKK.' },
    { kode: 'AKTA', nama: 'Akta Kelahiran', wajib: true, format: 'JPG / PNG / PDF' },
    { kode: 'FOTO', nama: 'Pas Foto 3×4 Latar Merah/Biru', wajib: true, format: 'JPG / PNG' },
    { kode: 'RAPOR', nama: 'Rapor 2 Semester Terakhir / SKL', wajib: false, format: 'PDF / JPG' },
    { kode: 'KTP_WALI', nama: 'KTP Orang Tua / Wali', wajib: true, format: 'JPG / PNG / PDF' },
    { kode: 'IJAZAH', nama: 'Ijazah Jenjang Sebelumnya', wajib: false, format: 'JPG / PNG / PDF' },
    { kode: 'SURAT_SEHAT', nama: 'Surat Keterangan Sehat Dokter', wajib: false, format: 'JPG / PNG / PDF' },
    { kode: 'KIP', nama: 'Kartu KIP / PKH / KKS (Jika Ada)', wajib: false, format: 'JPG / PNG / PDF' },
    { kode: 'SURAT_PINDAH', nama: 'Surat Keterangan Pindah / Mutasi', wajib: false, format: 'PDF / JPG' },
    { kode: 'SYAHADAH', nama: 'Syahadah Hafalan / Piagam Prestasi', wajib: false, format: 'JPG / PNG / PDF' },
  ];

  const docPage = useMemo(
    () => data.ppdbPages.find((p) => p.id === docPageId) ?? data.ppdbPages[0] ?? null,
    [data.ppdbPages, docPageId],
  );

  const resetDocForm = () => {
    setEditingDocId(null);
    setNewDocKode('');
    setNewDocNama('');
    setNewDocFormat('JPG / PNG / PDF');
    setNewDocKet('');
    setNewDocWajib(true);
  };

  const handleEditDocReq = (req: PpdbDocumentRequirement) => {
    setEditingDocId(req.id);
    setNewDocKode(req.kode);
    setNewDocNama(req.nama);
    setNewDocFormat(req.format);
    setNewDocKet(req.keterangan ?? '');
    setNewDocWajib(req.wajib);
  };

  const handleSaveDocReq = (e: React.FormEvent) => {
    e.preventDefault();
    if (!docPage || !newDocNama.trim()) return;
    const normalizedKode = (newDocKode.trim() || newDocNama.trim().slice(0, 8))
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');

    if (editingDocId) {
      updatePpdbPage(docPage.id, {
        documentRequirements: docPage.documentRequirements.map((d) =>
          d.id === editingDocId
            ? {
                ...d,
                kode: normalizedKode || d.kode,
                nama: newDocNama.trim(),
                wajib: newDocWajib,
                format: newDocFormat.trim() || 'JPG / PNG / PDF',
                keterangan: newDocKet.trim() || undefined,
              }
            : d,
        ),
      });
      resetDocForm();
      return;
    }

    const item: PpdbDocumentRequirement = {
      id: generateId('doc'),
      kode: normalizedKode || 'DOK',
      nama: newDocNama.trim(),
      wajib: newDocWajib,
      format: newDocFormat.trim() || 'JPG / PNG / PDF',
      keterangan: newDocKet.trim() || undefined,
    };
    updatePpdbPage(docPage.id, {
      documentRequirements: [...docPage.documentRequirements, item],
    });
    resetDocForm();
  };

  const handleMoveDocReq = (index: number, dir: -1 | 1) => {
    if (!docPage) return;
    const targetIdx = index + dir;
    if (targetIdx < 0 || targetIdx >= docPage.documentRequirements.length) return;
    const next = [...docPage.documentRequirements];
    const [moved] = next.splice(index, 1);
    next.splice(targetIdx, 0, moved);
    updatePpdbPage(docPage.id, { documentRequirements: next });
  };

  const handleQuickAddPreset = (preset: Omit<PpdbDocumentRequirement, 'id'>) => {
    if (!docPage) return;
    const exists = docPage.documentRequirements.some(
      (d) => d.kode.toUpperCase() === preset.kode.toUpperCase(),
    );
    if (exists) {
      showToast(`Dokumen ${preset.nama} sudah ada di daftar.`, 'info');
      return;
    }
    updatePpdbPage(docPage.id, {
      documentRequirements: [
        ...docPage.documentRequirements,
        { ...preset, id: generateId('doc') },
      ],
    });
  };

  const handleSyncDocsToAllPages = () => {
    if (!docPage) return;
    for (const p of data.ppdbPages) {
      if (p.id === docPage.id) continue;
      updatePpdbPage(p.id, {
        documentRequirements: docPage.documentRequirements.map((d) => ({ ...d })),
      });
    }
    showToast(`Daftar dokumen /${docPage.slug} diterapkan ke semua halaman PPDB.`);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 tracking-tight">
            PPDB Berbasis Slug, Website Builder & Arsip Drive
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Kelola pendaftar, dokumen pendukung, gelombang otomatis berbasis waktu saat ini,
            builder halaman publik, serta penyimpanan global Google Apps Script.
          </p>
        </div>

        {selectedPage && onOpenPublicSlug && (
          <button
            type="button"
            onClick={() => onOpenPublicSlug(selectedPage.slug)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950 transition-colors whitespace-nowrap self-start sm:self-auto"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Buka Halaman Publik ({selectedPage.slug})
          </button>
        )}
      </div>

      {/* Tab Navigation */}
      <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto max-w-full w-fit">
        {(
          [
            ['pendaftar', `Pendaftar (${data.ppdbApplicants.length})`, Users],
            ['builder', 'Website Builder & Slug', LayoutTemplate],
            ['gelombang', 'Gelombang Otomatis', CalendarClock],
            ['dokumen', 'Dokumen Pendukung', FileText],
            ['apps_script', 'Penyimpanan Apps Script', Cloud],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              tab === key
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* =================================================== */}
      {/* TAB 1: PENDAFTAR & SELEKSI                          */}
      {/* =================================================== */}
      {tab === 'pendaftar' && (
        <div className="space-y-5">
          {/* KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200 border border-slate-200 rounded-xl overflow-hidden">
            <div className="bg-white p-4">
              <p className="text-xs text-slate-500">Total Pendaftar</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                {kpiStats.total}
              </p>
            </div>
            <div className="bg-white p-4">
              <p className="text-xs text-slate-500">Baru & Verifikasi Berkas</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-amber-800 tabular-nums">
                {kpiStats.verify}
              </p>
            </div>
            <div className="bg-white p-4">
              <p className="text-xs text-slate-500">Terjadwal Tes / Observasi</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-indigo-800 tabular-nums">
                {kpiStats.tes}
              </p>
            </div>
            <div className="bg-white p-4">
              <p className="text-xs text-slate-500">Diterima & Masuk Siswa</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-emerald-900 tabular-nums">
                {kpiStats.accepted}
                <span className="text-xs font-sans font-normal text-slate-500 ml-1.5">
                  ({kpiStats.converted} aktif)
                </span>
              </p>
            </div>
          </div>

          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={appQuery}
                    onChange={(e) => setAppQuery(e.target.value)}
                    placeholder="Cari kode, nama, NIK, asal sekolah..."
                    className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-emerald-800"
                  />
                </div>
                <div className="min-w-[200px]">
                  <SearchableSelect
                    value={appWaveFilter}
                    onChange={setAppWaveFilter}
                    placeholder="Semua Gelombang"
                    searchPlaceholder="Cari gelombang PPDB..."
                    className="bg-slate-50"
                    options={[
                      { value: 'all', label: 'Semua Gelombang' },
                      ...data.ppdbWaves.map((w) => ({
                        value: w.id,
                        label: w.nama,
                        description: `${w.kode} · ${w.tahunAjaran}`,
                        keywords: `${w.nama} ${w.kode} ${w.tahunAjaran}`,
                      })),
                    ]}
                  />
                </div>
              </div>

              <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg overflow-x-auto max-w-full">
                {(
                  [
                    ['all', 'Semua'],
                    ['baru', 'Baru'],
                    ['verifikasi_berkas', 'Verifikasi'],
                    ['jadwal_tes', 'Tes'],
                    ['diterima', 'Diterima'],
                    ['cadangan', 'Cadangan'],
                    ['ditolak', 'Ditolak'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setAppStatusFilter(key)}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      appStatusFilter === key
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {filteredApplicants.length === 0 ? (
              <EmptyState
                title="Belum ada pendaftar pada filter ini"
                description="Bagikan link slug PPDB ke calon wali murid atau ubah filter pencarian."
              />
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500">
                        <th className="py-3 px-5">Kode & Tanggal</th>
                        <th className="py-3 px-4">Calon Siswa & Asal</th>
                        <th className="py-3 px-4">Gelombang & Tujuan</th>
                        <th className="py-3 px-4">Wali & Kontak</th>
                        <th className="py-3 px-4">Berkas & Bayar</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-5 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {applicantPagination.paginatedItems.map((app) => {
                        const meta = PPDB_STATUS_META[app.status];
                        return (
                          <tr key={app.id} className="hover:bg-slate-50/70">
                            <td className="py-3.5 px-5 whitespace-nowrap">
                              <p className="font-mono font-semibold text-slate-900">
                                {app.kodeRegistrasi}
                              </p>
                              <p className="text-[11px] text-slate-500 mt-0.5">
                                {formatTanggal(app.createdAt.slice(0, 10))}
                              </p>
                            </td>
                            <td className="py-3.5 px-4">
                              <p className="font-semibold text-slate-900">{app.namaLengkap}</p>
                              <p className="text-[11px] text-slate-500 mt-0.5">
                                {app.asalSekolah} · {app.jenisKelamin === 'L' ? 'Putra' : 'Putri'}
                              </p>
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <p className="font-medium text-slate-800">
                                Kelas {app.tingkatTujuan} {app.jenjangTujuan}
                              </p>
                              <p className="text-[11px] text-slate-500 mt-0.5">
                                {app.waveNama} · /{app.pageSlug}
                              </p>
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <p className="text-slate-800">{app.namaWali}</p>
                              <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                                {app.noWhatsapp}
                              </p>
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <p className="text-slate-800">
                                {app.documents.length} berkas
                              </p>
                              <p
                                className={`text-[11px] mt-0.5 ${
                                  app.paymentVerified ? 'text-emerald-800' : 'text-amber-800'
                                }`}
                              >
                                {app.biayaPendaftaran === 0
                                  ? 'Gratis daftar'
                                  : app.paymentVerified
                                    ? 'Biaya terverifikasi'
                                    : app.paymentProof
                                      ? 'Ada bukti transfer'
                                      : 'Belum bayar'}
                              </p>
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <p className={`font-semibold ${meta.colorClass}`}>{meta.label}</p>
                              {app.convertedStudentId && (
                                <p className="text-[10px] text-emerald-800 mt-0.5">
                                  Sudah jadi Siswa Aktif
                                </p>
                              )}
                            </td>
                            <td className="py-3.5 px-5 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setSelectedApplicantId(app.id)}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 font-medium text-emerald-900 bg-white border border-emerald-700/40 rounded-lg hover:bg-emerald-50"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  Detail & Verifikasi
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeletingApplicant(app)}
                                  aria-label={`Hapus ${app.namaLengkap}`}
                                  className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-lg"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <TablePagination
                  page={applicantPagination.page}
                  pageSize={applicantPagination.pageSize}
                  totalItems={applicantPagination.totalItems}
                  totalPages={applicantPagination.totalPages}
                  startIndex={applicantPagination.startIndex}
                  endIndex={applicantPagination.endIndex}
                  onPageChange={applicantPagination.setPage}
                  onPageSizeChange={applicantPagination.setPageSize}
                  itemLabel="pendaftar"
                />
              </>
            )}
          </section>
        </div>
      )}

      {/* =================================================== */}
      {/* TAB 2: WEBSITE BUILDER & SLUG                       */}
      {/* =================================================== */}
      {tab === 'builder' && (
        <div className="space-y-4">
          {/* Bar Pemilihan & URL Slug */}
          <section className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="min-w-[260px]">
                <SearchableSelect
                  value={selectedPage?.id ?? ''}
                  onChange={setSelectedPageId}
                  placeholder="Pilih halaman slug..."
                  searchPlaceholder="Cari slug atau judul halaman..."
                  className="font-medium bg-slate-50"
                  options={data.ppdbPages.map((p) => ({
                    value: p.id,
                    label: `/${p.slug} — ${p.judul}`,
                    description: p.aktif ? 'Aktif' : 'Nonaktif',
                    keywords: `${p.slug} ${p.judul}`,
                  }))}
                />
              </div>
              <button
                type="button"
                onClick={() => setNewPageModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-emerald-900 bg-emerald-50 border border-emerald-700/30 rounded-lg hover:bg-emerald-100"
              >
                <FolderPlus className="w-3.5 h-3.5" />
                Slug Baru
              </button>
              {selectedPage && data.ppdbPages.length > 1 && (
                <button
                  type="button"
                  onClick={() => setDeletingPage(selectedPage)}
                  className="p-2 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-lg"
                  title="Hapus halaman slug ini"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>

            {pageDraft && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 font-mono text-[11px] text-slate-700">
                  ?ppdb={pageDraft.slug}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopySlugUrl(pageDraft.slug)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
                >
                  {copiedSlug === pageDraft.slug ? (
                    <Check className="w-3.5 h-3.5 text-emerald-800" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  Salin Link
                </button>
                {onOpenPublicSlug && (
                  <button
                    type="button"
                    onClick={() => onOpenPublicSlug(pageDraft.slug)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Buka Publik
                  </button>
                )}
              </div>
            )}
          </section>

          {pageDraft && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
              {/* Left Editor */}
              <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-5 text-xs">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Editor Tampilan & Slug
                  </h3>
                  <button
                    type="button"
                    onClick={() => updatePpdbPage(pageDraft.id, pageDraft)}
                    className="px-3.5 py-1.5 font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950"
                  >
                    Simpan Website
                  </button>
                </div>

                <div className="space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-medium text-slate-700 mb-1">
                        Slug URL (?ppdb=...)
                      </label>
                      <input
                        type="text"
                        value={pageDraft.slug}
                        onChange={(e) =>
                          setPageDraft({ ...pageDraft, slug: slugifyPpdb(e.target.value) })
                        }
                        className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-slate-700 mb-1">
                        Tema Warna Halaman
                      </label>
                      <select
                        value={pageDraft.themeColor}
                        onChange={(e) =>
                          setPageDraft({
                            ...pageDraft,
                            themeColor: e.target.value as PpdbThemeColor,
                          })
                        }
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                      >
                        <option value="emerald">Hijau Pesantren (Emerald)</option>
                        <option value="slate">Resmi Elegan (Slate)</option>
                        <option value="amber">Emas Prestasi (Amber)</option>
                        <option value="sky">Biru Akademik (Sky)</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block font-medium text-slate-700 mb-1">
                      Badge / Label Atas Hero
                    </label>
                    <input
                      type="text"
                      value={pageDraft.badgeTeks}
                      onChange={(e) =>
                        setPageDraft({ ...pageDraft, badgeTeks: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                    />
                  </div>

                  <div>
                    <label className="block font-medium text-slate-700 mb-1">
                      Judul Utama Hero
                    </label>
                    <input
                      type="text"
                      value={pageDraft.judul}
                      onChange={(e) => setPageDraft({ ...pageDraft, judul: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                    />
                  </div>

                  <div>
                    <label className="block font-medium text-slate-700 mb-1">
                      Subjudul Deskripsi
                    </label>
                    <textarea
                      rows={2}
                      value={pageDraft.subjudul}
                      onChange={(e) =>
                        setPageDraft({ ...pageDraft, subjudul: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                    />
                  </div>

                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-2.5">
                    <label className="flex items-center justify-between gap-2 cursor-pointer">
                      <span className="font-semibold text-slate-800">
                        Publikasikan Halaman Ini
                      </span>
                      <input
                        type="checkbox"
                        checked={pageDraft.aktif}
                        onChange={(e) =>
                          setPageDraft({ ...pageDraft, aktif: e.target.checked })
                        }
                        className="accent-emerald-800"
                      />
                    </label>
                    <label className="flex items-center justify-between gap-2 cursor-pointer">
                      <span className="font-semibold text-slate-800">
                        Pilih Gelombang Otomatis Berbasis Tanggal Saat Ini
                      </span>
                      <input
                        type="checkbox"
                        checked={pageDraft.autoWaveByDateNow}
                        onChange={(e) =>
                          setPageDraft({
                            ...pageDraft,
                            autoWaveByDateNow: e.target.checked,
                          })
                        }
                        className="accent-emerald-800"
                      />
                    </label>
                    {!pageDraft.autoWaveByDateNow && (
                      <select
                        value={pageDraft.pinnedWaveId ?? data.ppdbWaves[0]?.id ?? ''}
                        onChange={(e) =>
                          setPageDraft({ ...pageDraft, pinnedWaveId: e.target.value })
                        }
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-md"
                      >
                        {data.ppdbWaves.map((w) => (
                          <option key={w.id} value={w.id}>
                            Sematkan: {w.nama}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  <div>
                    <label className="block font-medium text-slate-700 mb-1.5">
                      Jenjang & Program yang Ditawarkan
                    </label>
                    <div className="flex flex-wrap gap-1.5 mb-2">
                      {EDUCATION_LEVELS.map((j) => {
                        const on = pageDraft.targetJenjangList.includes(j);
                        return (
                          <button
                            key={j}
                            type="button"
                            onClick={() => {
                              const next = on
                                ? pageDraft.targetJenjangList.length > 1
                                  ? pageDraft.targetJenjangList.filter((x) => x !== j)
                                  : pageDraft.targetJenjangList
                                : [...pageDraft.targetJenjangList, j];
                              setPageDraft({ ...pageDraft, targetJenjangList: next });
                            }}
                            className={`px-2.5 py-1 rounded-md border font-medium ${
                              on
                                ? 'border-emerald-800 bg-emerald-50 text-emerald-900'
                                : 'border-slate-200 bg-white text-slate-500'
                            }`}
                          >
                            {j}
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {PROGRAM_LIST.map((p) => {
                        const on = pageDraft.allowedPrograms.includes(p.id);
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => {
                              const next: ProgramId[] = on
                                ? pageDraft.allowedPrograms.length > 1
                                  ? pageDraft.allowedPrograms.filter((x) => x !== p.id)
                                  : pageDraft.allowedPrograms
                                : [...pageDraft.allowedPrograms, p.id];
                              setPageDraft({ ...pageDraft, allowedPrograms: next });
                            }}
                            className={`px-2.5 py-1 rounded-md border font-medium ${
                              on
                                ? 'border-emerald-800 bg-emerald-50 text-emerald-900'
                                : 'border-slate-200 bg-white text-slate-500'
                            }`}
                          >
                            {p.singkat}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Alamat, Kontak Hubungi Kami & Footer */}
                  <div className="space-y-3 pt-3 border-t border-slate-100">
                    <p className="font-semibold text-slate-900">
                      Alamat Kampus, Kontak & Footer Website
                    </p>
                    <div>
                      <label className="block font-medium text-slate-700 mb-1">
                        Alamat Lengkap Kampus / Sekretariat
                      </label>
                      <textarea
                        rows={2}
                        value={pageDraft.alamatKampus}
                        onChange={(e) =>
                          setPageDraft({ ...pageDraft, alamatKampus: e.target.value })
                        }
                        placeholder="Jl. Pendidikan Pesantren No. 18, Kota Bandung"
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-medium text-slate-700 mb-1">
                          No. WhatsApp Panitia
                        </label>
                        <input
                          type="text"
                          value={pageDraft.contactWhatsapp}
                          onChange={(e) =>
                            setPageDraft({ ...pageDraft, contactWhatsapp: e.target.value })
                          }
                          placeholder="0811-2300-4411"
                          className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                        />
                      </div>
                      <div>
                        <label className="block font-medium text-slate-700 mb-1">
                          Email Resmi Panitia
                        </label>
                        <input
                          type="email"
                          value={pageDraft.contactEmail}
                          onChange={(e) =>
                            setPageDraft({ ...pageDraft, contactEmail: e.target.value })
                          }
                          placeholder="ppdb@almizan.sch.id"
                          className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-medium text-slate-700 mb-1">
                          Jam Layanan Sekretariat
                        </label>
                        <input
                          type="text"
                          value={pageDraft.jamOperasional ?? ''}
                          onChange={(e) =>
                            setPageDraft({ ...pageDraft, jamOperasional: e.target.value })
                          }
                          placeholder="Senin–Sabtu, 07.30–16.00 WIB"
                          className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                        />
                      </div>
                      <div>
                        <label className="block font-medium text-slate-700 mb-1">
                          Link Google Maps (Opsional)
                        </label>
                        <input
                          type="url"
                          value={pageDraft.mapsUrl ?? ''}
                          onChange={(e) =>
                            setPageDraft({ ...pageDraft, mapsUrl: e.target.value })
                          }
                          placeholder="https://maps.google.com/?q=..."
                          className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block font-medium text-slate-700 mb-1">
                        Catatan Singkat di Footer
                      </label>
                      <input
                        type="text"
                        value={pageDraft.footerCatatan ?? ''}
                        onChange={(e) =>
                          setPageDraft({ ...pageDraft, footerCatatan: e.target.value })
                        }
                        placeholder="Sekretariat Panitia PPDB Terpadu..."
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                      />
                    </div>
                  </div>

                  {/* SECTION: FOTO SLIDE SEKOLAH & FASILITAS */}
                  <div className="space-y-3 pt-3 border-t border-slate-100">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold text-slate-900 flex items-center gap-1.5">
                          <Camera className="w-3.5 h-3.5 text-emerald-800" />
                          Foto Slide Sekolah & Kampus ({(pageDraft.slidePhotos ?? []).length})
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Ditampilkan sebagai carousel interaktif di halaman publik PPDB
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleOpenAddSlide}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-emerald-900 bg-emerald-50 border border-emerald-700/30 rounded-lg hover:bg-emerald-100 shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Unggah Foto
                      </button>
                    </div>

                    {(!pageDraft.slidePhotos || pageDraft.slidePhotos.length === 0) ? (
                      <div className="p-4 rounded-lg border border-dashed border-slate-200 bg-slate-50 text-center space-y-2">
                        <Image className="w-6 h-6 text-slate-400 mx-auto" />
                        <p className="text-xs text-slate-600 font-medium">
                          Belum ada foto slide sekolah yang diunggah.
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Unggah foto fasilitas, kelas, asrama, atau kegiatan santri untuk menarik calon pendaftar.
                        </p>
                        <button
                          type="button"
                          onClick={handleOpenAddSlide}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-emerald-900 bg-white border border-slate-200 rounded-md hover:bg-slate-50"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          Unggah Foto Pertama
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-2 max-h-[320px] overflow-y-auto pr-1">
                        {pageDraft.slidePhotos.map((slide, sIdx) => (
                          <div
                            key={slide.id}
                            className="flex items-center gap-2.5 p-2 rounded-lg border border-slate-200 bg-slate-50/70"
                          >
                            <img
                              src={slide.url}
                              alt={slide.judul}
                              className="w-16 h-12 rounded object-cover border border-slate-200 shrink-0 bg-slate-100"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="font-semibold text-slate-900 text-xs truncate">
                                {slide.judul}
                              </p>
                              <p className="text-[11px] text-slate-500 truncate">
                                {slide.keterangan || 'Tanpa keterangan'}
                              </p>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                disabled={sIdx === 0}
                                onClick={() => handleMoveSlide(sIdx, -1)}
                                className="p-1 rounded hover:bg-slate-200 disabled:opacity-30"
                                title="Geser ke atas / urutan sebelumnya"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={sIdx === (pageDraft.slidePhotos?.length ?? 1) - 1}
                                onClick={() => handleMoveSlide(sIdx, 1)}
                                className="p-1 rounded hover:bg-slate-200 disabled:opacity-30"
                                title="Geser ke bawah / urutan berikutnya"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOpenEditSlide(slide)}
                                className="p-1 rounded hover:bg-slate-200 text-slate-600"
                                title="Edit judul / keterangan"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteSlide(slide.id)}
                                className="p-1 rounded hover:bg-red-50 text-slate-400 hover:text-red-700"
                                title="Hapus foto slide ini"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Susun Blok Section */}
                  <div className="space-y-2 pt-2 border-t border-slate-100">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold text-slate-900">
                        Susunan Blok Website ({pageDraft.blocks.filter((b) => b.enabled).length} aktif)
                      </p>
                      {!pageDraft.blocks.some((b) => b.type === 'photo_slider') && (
                        <button
                          type="button"
                          onClick={() => {
                            const newBlk: PpdbBuilderBlock = {
                              id: generateId('blk'),
                              type: 'photo_slider',
                              title: 'Galeri & Suasana Kampus',
                              subtitle:
                                'Dokumentasi sarana prasarana sekolah formal, asrama pesantren, dan fasilitas olahraga terpadu',
                              enabled: true,
                            };
                            const heroIdx = pageDraft.blocks.findIndex((b) => b.type === 'hero');
                            const nextBlocks = [...pageDraft.blocks];
                            if (heroIdx !== -1) {
                              nextBlocks.splice(heroIdx + 1, 0, newBlk);
                            } else {
                              nextBlocks.unshift(newBlk);
                            }
                            const updated = { ...pageDraft, blocks: nextBlocks };
                            setPageDraft(updated);
                            updatePpdbPage(pageDraft.id, updated);
                            showToast('Blok Galeri Foto Slide ditambahkan ke susunan website.', 'sukses');
                          }}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-800 hover:underline"
                        >
                          <Plus className="w-3 h-3" />
                          Tambah Blok Galeri Slide
                        </button>
                      )}
                    </div>
                    <div className="space-y-2">
                      {pageDraft.blocks.map((blk, idx) => (
                        <div
                          key={blk.id}
                          className="p-2.5 rounded-lg border border-slate-200 bg-slate-50/70 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <label className="inline-flex items-center gap-2 font-medium text-slate-800 cursor-pointer min-w-0">
                              <input
                                type="checkbox"
                                checked={blk.enabled}
                                onChange={(e) => {
                                  const next = pageDraft.blocks.map((b) =>
                                    b.id === blk.id ? { ...b, enabled: e.target.checked } : b,
                                  );
                                  setPageDraft({ ...pageDraft, blocks: next });
                                }}
                                className="accent-emerald-800"
                              />
                              <span className="truncate">{blk.title}</span>
                            </label>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => handleMoveBlock(idx, -1)}
                                className="p-1 rounded hover:bg-slate-200 disabled:opacity-30"
                                aria-label="Naikkan blok"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === pageDraft.blocks.length - 1}
                                onClick={() => handleMoveBlock(idx, 1)}
                                className="p-1 rounded hover:bg-slate-200 disabled:opacity-30"
                                aria-label="Turunkan blok"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                          {blk.enabled && blk.type !== 'hero' && (
                            <input
                              type="text"
                              value={blk.title}
                              onChange={(e) => {
                                const next = pageDraft.blocks.map((b) =>
                                  b.id === blk.id ? { ...b, title: e.target.value } : b,
                                );
                                setPageDraft({ ...pageDraft, blocks: next });
                              }}
                              className="w-full px-2.5 py-1 text-[11px] bg-white border border-slate-200 rounded"
                            />
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Live Preview */}
              <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <Globe className="w-3.5 h-3.5 text-emerald-800 shrink-0" />
                    <span className="font-mono text-[11px] text-slate-600 truncate">
                      Pratinjau Langsung · ?ppdb={pageDraft.slug}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 p-0.5 bg-slate-200/70 rounded-lg shrink-0">
                    <button
                      type="button"
                      onClick={() => setPreviewDevice('desktop')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium ${
                        previewDevice === 'desktop'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600'
                      }`}
                    >
                      <Laptop className="w-3 h-3" />
                      Desktop
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewDevice('mobile')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium ${
                        previewDevice === 'mobile'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600'
                      }`}
                    >
                      <Smartphone className="w-3 h-3" />
                      Mobile
                    </button>
                  </div>
                </div>
                <div className="p-3 bg-slate-100 flex justify-center">
                  <div
                    className={`bg-white border border-slate-200 rounded-xl overflow-y-auto max-h-[76vh] transition-all ${
                      previewDevice === 'mobile' ? 'w-[375px]' : 'w-full'
                    }`}
                  >
                    <PpdbPublicView previewPage={pageDraft} />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* =================================================== */}
      {/* TAB 3: GELOMBANG OTOMATIS (DATE.NOW())              */}
      {/* =================================================== */}
      {tab === 'gelombang' && (
        <div className="space-y-4">
          <section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Jadwal Gelombang Pendaftaran (Otomatis Berbasis Waktu Sekarang)
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Waktu sistem saat ini:{' '}
                <span className="font-mono font-semibold text-emerald-900">
                  {new Date(nowMs).toLocaleString('id-ID')}
                </span>
                . Gelombang otomatis terbuka saat tanggal sekarang masuk rentang dan berpindah saat berakhir atau kuota penuh.
              </p>
            </div>
            <button
              type="button"
              onClick={() => openWaveModal()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950 shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah Gelombang
            </button>
          </section>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {evaluatedWaves.map((ev) => (
              <div
                key={ev.wave.id}
                className={`bg-white rounded-xl p-5 border space-y-3 text-xs ${
                  ev.status === 'open'
                    ? 'border-emerald-800 ring-1 ring-emerald-800/15'
                    : 'border-slate-200'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-mono text-[11px] text-slate-500">
                      {ev.wave.kode} · TA {ev.wave.tahunAjaran}
                    </p>
                    <h4 className="text-sm font-semibold text-slate-900 mt-0.5">
                      {ev.wave.nama}
                    </h4>
                  </div>
                  <span
                    className={`font-semibold whitespace-nowrap ${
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

                <div className="p-3 rounded-lg bg-slate-50 border border-slate-100 space-y-1">
                  <p className="font-mono text-slate-800">
                    {formatTanggal(ev.wave.tanggalMulai)} – {formatTanggal(ev.wave.tanggalSelesai)}
                  </p>
                  <p className="text-[11px] text-slate-500">{ev.timeHint}</p>
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Terisi / Kuota</span>
                    <span className="font-mono font-semibold text-slate-900">
                      {ev.registeredCount} / {ev.wave.kuota} pendaftar
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Biaya Daftar</span>
                    <span className="font-mono font-semibold text-slate-900">
                      {formatRupiah(ev.wave.biayaPendaftaran)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Potongan Early Bird</span>
                    <span className="font-mono font-semibold text-emerald-800">
                      {ev.wave.potonganEarlyBird > 0
                        ? `-${formatRupiah(ev.wave.potonganEarlyBird)}`
                        : '-'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Mode Kontrol</span>
                    <span className="font-medium text-slate-700">
                      {ev.wave.manualOverride === 'auto'
                        ? 'Otomatis Tanggal'
                        : ev.wave.manualOverride === 'force_open'
                          ? 'Paksa Buka'
                          : 'Paksa Tutup'}
                    </span>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => openWaveModal(ev.wave)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Ubah
                  </button>
                  {data.ppdbWaves.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setDeletingWave(ev.wave)}
                      className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-lg"
                      aria-label={`Hapus ${ev.wave.nama}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* =================================================== */}
      {/* TAB 4: DOKUMEN PENDUKUNG                            */}
      {/* =================================================== */}
      {tab === 'dokumen' && docPage && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4 text-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Daftar Dokumen Persyaratan ({docPage.documentRequirements.length})
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Tambah, edit, urutkan, atau hapus jenis dokumen yang wajib/opsional diunggah pendaftar.
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <div className="min-w-[190px]">
                  <SearchableSelect
                    value={docPage.id}
                    onChange={(val) => {
                      setDocPageId(val);
                      resetDocForm();
                    }}
                    placeholder="Pilih slug..."
                    searchPlaceholder="Cari slug atau judul..."
                    className="py-1.5 font-medium bg-slate-50"
                    options={data.ppdbPages.map((p) => ({
                      value: p.id,
                      label: `/${p.slug}`,
                      description: p.judul,
                      keywords: `${p.slug} ${p.judul}`,
                    }))}
                  />
                </div>
                {data.ppdbPages.length > 1 && (
                  <button
                    type="button"
                    onClick={handleSyncDocsToAllPages}
                    className="px-2.5 py-1.5 text-[11px] font-medium text-emerald-900 bg-emerald-50 border border-emerald-700/30 rounded-lg hover:bg-emerald-100 whitespace-nowrap"
                  >
                    Terapkan ke Semua Slug
                  </button>
                )}
              </div>
            </div>

            {/* Template Cepat Dokumen Umum */}
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/80 space-y-2">
              <p className="text-[11px] font-medium text-slate-700">
                Tambah Cepat Jenis Dokumen Umum:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {DOC_PRESETS.map((preset) => {
                  const exists = docPage.documentRequirements.some(
                    (d) => d.kode.toUpperCase() === preset.kode.toUpperCase(),
                  );
                  return (
                    <button
                      key={preset.kode}
                      type="button"
                      disabled={exists}
                      onClick={() => handleQuickAddPreset(preset)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-[11px] font-medium transition-colors ${
                        exists
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800 cursor-default'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-700 hover:text-emerald-900'
                      }`}
                    >
                      {exists ? (
                        <Check className="w-3 h-3" />
                      ) : (
                        <Plus className="w-3 h-3" />
                      )}
                      {preset.kode}
                    </button>
                  );
                })}
              </div>
            </div>

            {docPage.documentRequirements.length === 0 ? (
              <EmptyState
                title="Belum ada dokumen persyaratan"
                description="Gunakan tombol tambah cepat di atas atau formulir di samping untuk menambahkan jenis dokumen."
              />
            ) : (
              <div className="divide-y divide-slate-100">
                {docPage.documentRequirements.map((req, idx) => (
                  <div
                    key={req.id}
                    className={`py-3 flex items-start justify-between gap-3 ${
                      editingDocId === req.id ? 'bg-emerald-50/50 -mx-2 px-2 rounded-lg' : ''
                    }`}
                  >
                    <div className="space-y-0.5 min-w-0">
                      <p className="font-semibold text-slate-900">
                        <span className="font-mono text-slate-400 mr-1.5">{idx + 1}.</span>
                        <span className="font-mono text-slate-500 mr-1.5">{req.kode}</span>
                        {req.nama}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Format: {req.format}
                        {req.keterangan ? ` · ${req.keterangan}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => handleMoveDocReq(idx, -1)}
                        aria-label={`Naikkan ${req.nama}`}
                        className="p-1.5 text-slate-400 hover:text-slate-800 hover:bg-slate-100 rounded-lg disabled:opacity-30"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === docPage.documentRequirements.length - 1}
                        onClick={() => handleMoveDocReq(idx, 1)}
                        aria-label={`Turunkan ${req.nama}`}
                        className="p-1.5 text-slate-400 hover:text-slate-800 hover:bg-slate-100 rounded-lg disabled:opacity-30"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updatePpdbPage(docPage.id, {
                            documentRequirements: docPage.documentRequirements.map((d) =>
                              d.id === req.id ? { ...d, wajib: !d.wajib } : d,
                            ),
                          })
                        }
                        className={`px-2.5 py-1 rounded-md border text-[11px] font-medium ${
                          req.wajib
                            ? 'border-emerald-800 bg-emerald-50 text-emerald-900'
                            : 'border-slate-200 bg-white text-slate-600'
                        }`}
                      >
                        {req.wajib ? 'Wajib' : 'Opsional'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleEditDocReq(req)}
                        aria-label={`Ubah ${req.nama}`}
                        className="p-1.5 text-slate-400 hover:text-emerald-900 hover:bg-emerald-50 rounded-lg"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (editingDocId === req.id) resetDocForm();
                          updatePpdbPage(docPage.id, {
                            documentRequirements: docPage.documentRequirements.filter(
                              (d) => d.id !== req.id,
                            ),
                          });
                        }}
                        aria-label={`Hapus ${req.nama}`}
                        className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-lg"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <form
            onSubmit={handleSaveDocReq}
            className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-3.5 text-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">
                {editingDocId ? 'Ubah Syarat Dokumen' : 'Tambah Syarat Dokumen Baru'}
              </h3>
              {editingDocId && (
                <button
                  type="button"
                  onClick={resetDocForm}
                  className="text-[11px] font-medium text-slate-500 hover:text-slate-900"
                >
                  Batal Edit
                </button>
              )}
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Kode Berkas (Awalan Nama File di Drive)
              </label>
              <input
                type="text"
                value={newDocKode}
                onChange={(e) => setNewDocKode(e.target.value)}
                placeholder="Contoh: IJAZAH / KIP / SURAT_SEHAT"
                className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Nama Dokumen *
              </label>
              <input
                type="text"
                required
                value={newDocNama}
                onChange={(e) => setNewDocNama(e.target.value)}
                placeholder="Contoh: Surat Keterangan Sehat Dokter"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Format yang Diizinkan
              </label>
              <input
                type="text"
                value={newDocFormat}
                onChange={(e) => setNewDocFormat(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Keterangan Tambahan (Opsional)
              </label>
              <input
                type="text"
                value={newDocKet}
                onChange={(e) => setNewDocKet(e.target.value)}
                placeholder="Catatan panduan untuk calon pendaftar"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
            <label className="inline-flex items-center gap-2 text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={newDocWajib}
                onChange={(e) => setNewDocWajib(e.target.checked)}
                className="accent-emerald-800"
              />
              Dokumen ini wajib diunggah saat mendaftar
            </label>
            <div className="flex gap-2">
              {editingDocId && (
                <button
                  type="button"
                  onClick={resetDocForm}
                  className="px-4 py-2 font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
                >
                  Batal
                </button>
              )}
              <button
                type="submit"
                className="flex-1 py-2 font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950"
              >
                {editingDocId ? 'Simpan Perubahan Dokumen' : 'Tambahkan ke Checklist Dokumen'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* =================================================== */}
      {/* TAB 5: PENYIMPANAN GLOBAL APPS SCRIPT               */}
      {/* =================================================== */}
      {tab === 'apps_script' && <AppsScriptSettingsPanel />}

      {/* =================================================== */}
      {/* MODAL DETAIL LENGKAP, VERIFIKASI & KONVERSI SISWA   */}
      {/* =================================================== */}
      <Modal
        open={Boolean(selectedApplicant)}
        onClose={() => setSelectedApplicantId(null)}
        title={
          selectedApplicant
            ? `${selectedApplicant.namaLengkap} (${selectedApplicant.kodeRegistrasi})`
            : 'Detail Pendaftar'
        }
        subtitle={
          selectedApplicant
            ? `${selectedApplicant.waveNama} · Slug /${selectedApplicant.pageSlug}`
            : ''
        }
        size="xl"
      >
        {selectedApplicant && (
          <div className="space-y-6 text-xs">
            {/* Status & Aksi Cepat Seleksi */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Status Seleksi PPDB
                </label>
                <select
                  value={selectedApplicant.status}
                  onChange={(e) =>
                    updatePpdbApplicant(selectedApplicant.id, {
                      status: e.target.value as PpdbApplicantStatus,
                    })
                  }
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg font-medium"
                >
                  {(Object.keys(PPDB_STATUS_META) as PpdbApplicantStatus[]).map((stKey) => (
                    <option key={stKey} value={stKey}>
                      {PPDB_STATUS_META[stKey].label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Jadwal Tes / Observasi
                </label>
                <input
                  type="text"
                  value={selectedApplicant.jadwalTes ?? ''}
                  onChange={(e) =>
                    updatePpdbApplicant(selectedApplicant.id, { jadwalTes: e.target.value })
                  }
                  placeholder="Contoh: 28 Des 2026 08.30 WIB"
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Nilai / Catatan Panitia
                </label>
                <input
                  type="text"
                  value={selectedApplicant.catatanPanitia ?? ''}
                  onChange={(e) =>
                    updatePpdbApplicant(selectedApplicant.id, {
                      catatanPanitia: e.target.value,
                    })
                  }
                  placeholder="Hasil observasi / pesan ke wali"
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            {/* Biodata Lengkap Calon Siswa & Orang Tua */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl border border-slate-200 space-y-2">
                <h4 className="font-semibold text-slate-900 pb-2 border-b border-slate-100">
                  Data Lengkap Calon Siswa
                </h4>
                <div className="grid grid-cols-2 gap-y-1.5 gap-x-3">
                  <span className="text-slate-500">No. KK (NKK)</span>
                  <span className="font-mono text-slate-900">
                    {selectedApplicant.nkk || '-'}
                  </span>
                  <span className="text-slate-500">NIK / NISN</span>
                  <span className="font-mono text-slate-900">
                    {selectedApplicant.nik} / {selectedApplicant.nisn || '-'}
                  </span>
                  <span className="text-slate-500">Tempat, Tgl Lahir</span>
                  <span className="text-slate-900">
                    {selectedApplicant.tempatLahir}, {formatTanggal(selectedApplicant.tanggalLahir)}
                  </span>
                  <span className="text-slate-500">Jenis Kelamin</span>
                  <span className="text-slate-900">
                    {selectedApplicant.jenisKelamin === 'L' ? 'Laki-laki' : 'Perempuan'}
                  </span>
                  <span className="text-slate-500">Sekolah Asal</span>
                  <span className="text-slate-900">{selectedApplicant.asalSekolah}</span>
                  <span className="text-slate-500">Tujuan Kelas</span>
                  <span className="font-semibold text-emerald-900">
                    Kelas {selectedApplicant.tingkatTujuan} {selectedApplicant.jenjangTujuan}
                  </span>
                  <span className="text-slate-500">Program Pilihan</span>
                  <span className="text-slate-900">
                    {selectedApplicant.programs.map((p) => PROGRAMS[p].singkat).join(', ')}
                  </span>
                  <span className="text-slate-500">Ukuran Seragam</span>
                  <span className="text-slate-900">{selectedApplicant.ukuranSeragam ?? '-'}</span>
                  <span className="text-slate-500">Alamat Domisili</span>
                  <span className="text-slate-900">
                    {selectedApplicant.alamatLengkap}, {selectedApplicant.kota}
                  </span>
                  {selectedApplicant.catatanKesehatan && (
                    <>
                      <span className="text-slate-500">Catatan Kesehatan</span>
                      <span className="text-slate-900">{selectedApplicant.catatanKesehatan}</span>
                    </>
                  )}
                </div>
              </div>

              <div className="p-4 rounded-xl border border-slate-200 space-y-2">
                <h4 className="font-semibold text-slate-900 pb-2 border-b border-slate-100">
                  Data Lengkap Orang Tua & Wali
                </h4>
                <div className="grid grid-cols-2 gap-y-1.5 gap-x-3">
                  <span className="text-slate-500">Ayah Kandung</span>
                  <span className="text-slate-900">
                    {selectedApplicant.namaAyah}
                    {selectedApplicant.pekerjaanAyah ? ` (${selectedApplicant.pekerjaanAyah})` : ''}
                  </span>
                  <span className="text-slate-500">Ibu Kandung</span>
                  <span className="text-slate-900">
                    {selectedApplicant.namaIbu}
                    {selectedApplicant.pekerjaanIbu ? ` (${selectedApplicant.pekerjaanIbu})` : ''}
                  </span>
                  <span className="text-slate-500">Wali Penanggung Jawab</span>
                  <span className="font-medium text-slate-900">
                    {selectedApplicant.namaWali} ({selectedApplicant.hubunganWali})
                  </span>
                  <span className="text-slate-500">Penghasilan</span>
                  <span className="text-slate-900">
                    {selectedApplicant.penghasilanWali ?? '-'}
                  </span>
                  <span className="text-slate-500">No. WhatsApp</span>
                  <span className="font-mono font-semibold text-emerald-900">
                    {selectedApplicant.noWhatsapp}
                  </span>
                  <span className="text-slate-500">Email Wali</span>
                  <span className="font-mono text-slate-900">
                    {selectedApplicant.emailWali || '-'}
                  </span>
                  {selectedApplicant.catatanPendaftar && (
                    <>
                      <span className="text-slate-500">Catatan Pendaftar</span>
                      <span className="text-slate-900">{selectedApplicant.catatanPendaftar}</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Dokumen Pendukung & Verifikasi Berkas */}
            <div className="space-y-2.5">
              <h4 className="font-semibold text-slate-900">
                Dokumen Pendukung Terunggah ({selectedApplicant.documents.length})
              </h4>
              {selectedApplicant.documents.length === 0 ? (
                <p className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-slate-500">
                  Pendaftar belum mengunggah dokumen persyaratan.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {selectedApplicant.documents.map((doc) => (
                    <div
                      key={doc.requirementId}
                      className="p-3 rounded-xl border border-slate-200 bg-white flex items-start gap-3"
                    >
                      <img
                        src={doc.dataUrl}
                        alt={doc.namaDokumen}
                        className="w-16 h-16 object-cover rounded-lg border border-slate-200 bg-slate-50 shrink-0"
                      />
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <p className="font-semibold text-slate-900 truncate">
                          {doc.namaDokumen}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">{doc.fileName}</p>
                        {doc.driveUrl ? (
                          <a
                            href={doc.driveUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-800 hover:underline"
                          >
                            <Cloud className="w-3 h-3" />
                            Buka Arsip Google Drive
                          </a>
                        ) : doc.driveFolderPath ? (
                          <p className="text-[10px] font-mono text-slate-400 truncate">
                            {doc.driveFolderPath}
                          </p>
                        ) : null}
                        <div className="flex items-center gap-1.5 pt-1">
                          {(
                            [
                              ['valid', 'Valid', CheckCircle2, 'text-emerald-800 border-emerald-300 bg-emerald-50'],
                              ['perlu_revisi', 'Revisi', XCircle, 'text-red-700 border-red-300 bg-red-50'],
                            ] as const
                          ).map(([st, lbl, Icon, cls]) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() =>
                                updatePpdbApplicant(selectedApplicant.id, {
                                  documents: selectedApplicant.documents.map((d) =>
                                    d.requirementId === doc.requirementId
                                      ? { ...d, verifikasiStatus: st }
                                      : d,
                                  ),
                                })
                              }
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-medium ${
                                doc.verifikasiStatus === st
                                  ? cls
                                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                              }`}
                            >
                              <Icon className="w-3 h-3" />
                              {lbl}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Pembayaran Pendaftaran */}
            {selectedApplicant.biayaPendaftaran > 0 && (
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <p className="font-semibold text-slate-900">
                    Biaya Pendaftaran: {formatRupiah(selectedApplicant.biayaPendaftaran)}
                  </p>
                  <p className="text-[11px] text-slate-600">
                    {selectedApplicant.paymentChannelLabel || 'Belum memilih kanal transfer'}
                    {selectedApplicant.paymentProof
                      ? ` · Lampiran: ${selectedApplicant.paymentProof.nama}`
                      : ' · Belum ada bukti transfer'}
                  </p>
                  {selectedApplicant.paymentProof?.driveUrl && (
                    <a
                      href={selectedApplicant.paymentProof.driveUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-800 hover:underline"
                    >
                      <Cloud className="w-3 h-3" />
                      Lihat Bukti di Google Drive
                    </a>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updatePpdbApplicant(selectedApplicant.id, {
                      paymentVerified: !selectedApplicant.paymentVerified,
                    })
                  }
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-medium shrink-0 ${
                    selectedApplicant.paymentVerified
                      ? 'bg-emerald-900 text-white'
                      : 'bg-white border border-emerald-700/40 text-emerald-900 hover:bg-emerald-50'
                  }`}
                >
                  <FileCheck2 className="w-3.5 h-3.5" />
                  {selectedApplicant.paymentVerified
                    ? 'Pembayaran Terverifikasi'
                    : 'Verifikasi Biaya Daftar'}
                </button>
              </div>
            )}

            {/* 1-Klik Konversi ke Siswa Aktif */}
            <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/70 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <p className="font-semibold text-emerald-950">
                  {selectedApplicant.convertedStudentId
                    ? 'Siswa Sudah Terdaftar di Database Siswa Aktif'
                    : 'Konversi Pendaftar Menjadi Siswa Aktif & Akun Wali'}
                </p>
                {(() => {
                  const nkkWali = findWaliByNkk(data.users, selectedApplicant.nkk);
                  return (
                    <p className="text-[11px] text-emerald-900/80 mt-0.5">
                      {nkkWali
                        ? `Terdeteksi akun wali dengan NKK sama (${nkkWali.nama}) — otomatis ditautkan sebagai saudara/anak.`
                        : 'Otomatis menerbitkan NIS, menetapkan rombel kelas, serta menautkan atau membuatkan akun login Wali Murid (NIK & NKK).'}
                    </p>
                  );
                })()}
              </div>
              {!selectedApplicant.convertedStudentId && (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <div className="min-w-[175px]">
                    <SearchableSelect
                      value={convertClassName}
                      onChange={setConvertClassName}
                      placeholder="Pilih kelas tujuan..."
                      searchPlaceholder="Cari kelas..."
                      className="font-medium border-emerald-300"
                      options={[
                        ...data.classrooms
                          .filter((c) => c.aktif)
                          .map((c) => ({
                            value: c.nama,
                            label: `Kelas ${c.nama}`,
                            description: `${c.jenjang} Tingkat ${c.tingkat}`,
                            keywords: `${c.nama} ${c.jenjang} ${c.tingkat}`,
                          })),
                        ...(!data.classrooms.some((c) => c.nama === convertClassName)
                          ? [{ value: convertClassName, label: `Kelas ${convertClassName}` }]
                          : []),
                      ]}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      convertPpdbApplicantToStudent(selectedApplicant.id, convertClassName)
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2 font-semibold text-white bg-emerald-900 rounded-lg hover:bg-emerald-950"
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    Terima & Jadikan Siswa Aktif
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Modal Tambah Slug Baru */}
      <Modal
        open={newPageModalOpen}
        onClose={() => setNewPageModalOpen(false)}
        title="Buat Halaman Slug PPDB Baru"
        subtitle="Setiap slug memiliki URL publik mandiri (mis. jalur reguler, jalur prestasi, atau cabang baru)."
        size="md"
      >
        <form onSubmit={handleCreatePage} className="space-y-4 text-xs">
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Judul Halaman PPDB *
            </label>
            <input
              type="text"
              required
              value={newPageTitle}
              onChange={(e) => {
                setNewPageTitle(e.target.value);
                if (!newPageSlug) setNewPageSlug(slugifyPpdb(e.target.value));
              }}
              placeholder="Contoh: PPDB Gelombang Khusus Santri Putri 2027"
              className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Slug URL (?ppdb=...) *
            </label>
            <input
              type="text"
              required
              value={newPageSlug}
              onChange={(e) => setNewPageSlug(slugifyPpdb(e.target.value))}
              placeholder="ppdb-putri-2027"
              className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setNewPageModalOpen(false)}
              className="px-4 py-2 font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950"
            >
              Buat Halaman Slug
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Tambah / Edit Gelombang */}
      <Modal
        open={waveModalOpen}
        onClose={() => setWaveModalOpen(false)}
        title={editingWave ? `Ubah ${editingWave.nama}` : 'Tambah Gelombang PPDB'}
        subtitle="Tanggal mulai dan berakhir otomatis dievaluasi terhadap waktu saat ini (Date.now())."
        size="md"
      >
        <form onSubmit={handleSaveWave} className="space-y-3.5 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Nama Gelombang *</label>
              <input
                type="text"
                required
                value={wNama}
                onChange={(e) => setWNama(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Kode *</label>
              <input
                type="text"
                required
                value={wKode}
                onChange={(e) => setWKode(e.target.value)}
                className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Tahun Ajaran</label>
              <input
                type="text"
                required
                value={wTahun}
                onChange={(e) => setWTahun(e.target.value)}
                className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Tanggal Mulai *</label>
              <input
                type="date"
                required
                value={wMulai}
                onChange={(e) => setWMulai(e.target.value)}
                className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Tanggal Selesai *</label>
              <input
                type="date"
                required
                value={wSelesai}
                onChange={(e) => setWSelesai(e.target.value)}
                className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Kuota Kursi</label>
              <input
                type="number"
                min={1}
                value={wKuota}
                onChange={(e) => setWKuota(Number(e.target.value))}
                className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Biaya Daftar (Rp)</label>
              <input
                type="number"
                min={0}
                step={25000}
                value={wBiaya}
                onChange={(e) => setWBiaya(Number(e.target.value))}
                className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Potongan Early Bird</label>
              <input
                type="number"
                min={0}
                step={50000}
                value={wDiskon}
                onChange={(e) => setWDiskon(Number(e.target.value))}
                className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Mode Kontrol Gelombang
            </label>
            <select
              value={wOverride}
              onChange={(e) => setWOverride(e.target.value as PpdbWaveManualOverride)}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg"
            >
              <option value="auto">Otomatis sesuai Tanggal & Kuota (Disarankan)</option>
              <option value="force_open">Buka Manual (Override Tanggal)</option>
              <option value="force_closed">Tutup Manual</option>
            </select>
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">Deskripsi Singkat</label>
            <input
              type="text"
              value={wDeskripsi}
              onChange={(e) => setWDeskripsi(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setWaveModalOpen(false)}
              className="px-4 py-2 font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950"
            >
              Simpan Gelombang
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Unggah / Edit Foto Slide Sekolah */}
      <Modal
        open={slideModalOpen}
        onClose={() => setSlideModalOpen(false)}
        title={editingSlideId ? 'Edit Foto Slide Sekolah' : 'Unggah Foto Slide Sekolah & Kampus'}
        subtitle="Foto akan ditampilkan pada slider interaktif di halaman pendaftaran publik PPDB."
        size="md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSaveSlide();
          }}
          className="space-y-4 text-xs"
        >
          {/* Pratinjau & Upload */}
          <div>
            <label className="block font-medium text-slate-700 mb-1.5">
              Berkas Foto <span className="text-red-600">*</span>
            </label>
            {slideUrl ? (
              <div className="relative rounded-lg overflow-hidden border border-slate-200 bg-slate-100 aspect-video group">
                <img
                  src={slideUrl}
                  alt="Pratinjau Foto Slide"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-slate-950/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                  <label className="px-3 py-1.5 text-xs font-medium bg-white text-slate-900 rounded-md cursor-pointer hover:bg-slate-50 shadow-xs flex items-center gap-1.5">
                    <Upload className="w-3.5 h-3.5" />
                    Ganti Foto
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleSlideImageUpload}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setSlideUrl('')}
                    className="px-3 py-1.5 text-xs font-medium bg-red-600 text-white rounded-md hover:bg-red-700 shadow-xs"
                  >
                    Hapus
                  </button>
                </div>
              </div>
            ) : (
              <label className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-slate-300 rounded-lg bg-slate-50 hover:bg-slate-100/70 cursor-pointer transition-colors">
                <div className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-800 flex items-center justify-center mb-2">
                  <Upload className="w-5 h-5" />
                </div>
                <span className="font-semibold text-slate-800 text-sm">
                  Pilih Foto dari Komputer
                </span>
                <span className="text-[11px] text-slate-500 mt-0.5">
                  Mendukung JPG, PNG, atau WebP (Otomatis dikompresi agar ringan)
                </span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleSlideImageUpload}
                  className="hidden"
                />
              </label>
            )}
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Atau Masukkan URL Gambar (Alternatif)
            </label>
            <input
              type="text"
              value={slideUrl.startsWith('data:') ? '' : slideUrl}
              onChange={(e) => setSlideUrl(e.target.value)}
              placeholder="https://... atau path gambar"
              className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800 font-mono text-[11px]"
            />
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Judul Fasilitas / Area Kampus <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              required
              value={slideJudul}
              onChange={(e) => setSlideJudul(e.target.value)}
              placeholder="Contoh: Gedung Asrama Santri & Lapangan Bola"
              className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800 font-medium"
            />
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Keterangan / Fasilitas Pendukung (Opsional)
            </label>
            <textarea
              rows={2}
              value={slideKeterangan}
              onChange={(e) => setSlideKeterangan(e.target.value)}
              placeholder="Contoh: Dilengkapi kamar tidur ber-AC, lemari mandiri, dan pengawasan musyrif 24 jam."
              className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setSlideModalOpen(false)}
              className="px-3 py-2 font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={!slideUrl.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2 font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950 disabled:opacity-50"
            >
              <Check className="w-3.5 h-3.5" />
              {editingSlideId ? 'Simpan Perubahan Slide' : 'Tambahkan ke Galeri Slide'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingApplicant)}
        onClose={() => setDeletingApplicant(null)}
        onConfirm={() => deletingApplicant && deletePpdbApplicant(deletingApplicant.id)}
        title="Hapus Data Pendaftar?"
        description={`Pendaftar ${deletingApplicant?.namaLengkap} (${deletingApplicant?.kodeRegistrasi}) akan dihapus dari daftar PPDB.`}
        confirmLabel="Hapus Pendaftar"
      />
      <ConfirmDialog
        open={Boolean(deletingPage)}
        onClose={() => setDeletingPage(null)}
        onConfirm={() => deletingPage && deletePpdbPage(deletingPage.id)}
        title="Hapus Halaman Slug PPDB?"
        description={`Halaman ?ppdb=${deletingPage?.slug} akan dihapus.`}
        confirmLabel="Hapus Slug"
      />
      <ConfirmDialog
        open={Boolean(deletingWave)}
        onClose={() => setDeletingWave(null)}
        onConfirm={() => deletingWave && deletePpdbWave(deletingWave.id)}
        title="Hapus Gelombang PPDB?"
        description={`Gelombang "${deletingWave?.nama}" akan dihapus dari jadwal PPDB.`}
        confirmLabel="Hapus Gelombang"
      />
    </div>
  );
};
