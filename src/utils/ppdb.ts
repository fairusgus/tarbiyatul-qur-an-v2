import {
  PpdbApplicant,
  PpdbApplicantStatus,
  PpdbPageConfig,
  PpdbWave,
  PpdbWaveComputedStatus,
} from '../types';

export function slugifyPpdb(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '') || 'ppdb-almizan';
}

export interface EvaluatedWave {
  wave: PpdbWave;
  status: PpdbWaveComputedStatus;
  reason: 'auto_date' | 'quota_full' | 'manual_open' | 'manual_closed';
  registeredCount: number;
  remainingQuota: number;
  statusLabel: string;
  timeHint: string;
}

function parseBoundaryMs(value: string, endOfDay: boolean): number {
  if (!value) return 0;
  // Jika format YYYY-MM-DD (tanpa jam), mulai dari 00:00:00 dan berakhir di 23:59:59 waktu lokal
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split('-').map(Number);
    return endOfDay
      ? new Date(y, m - 1, d, 23, 59, 59, 999).getTime()
      : new Date(y, m - 1, d, 0, 0, 0, 0).getTime();
  }
  const ms = new Date(value).getTime();
  return Number.isNaN(ms) ? 0 : ms;
}

function formatDurationShort(ms: number): string {
  const totalMinutes = Math.max(1, Math.floor(ms / 60000));
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  if (days >= 1) {
    return hours > 0 ? `${days} hari ${hours} jam` : `${days} hari`;
  }
  const mins = totalMinutes % 60;
  if (hours >= 1) {
    return mins > 0 ? `${hours} jam ${mins} mnt` : `${hours} jam`;
  }
  return `${mins} menit`;
}

export function evaluateWaveStatus(
  wave: PpdbWave,
  registeredCount: number,
  nowMs: number = Date.now(),
): EvaluatedWave {
  const startMs = parseBoundaryMs(wave.tanggalMulai, false);
  const endMs = parseBoundaryMs(wave.tanggalSelesai, true);
  const remainingQuota = Math.max(0, wave.kuota - registeredCount);

  if (wave.manualOverride === 'force_closed') {
    return {
      wave,
      status: 'closed',
      reason: 'manual_closed',
      registeredCount,
      remainingQuota,
      statusLabel: 'Ditutup Manual',
      timeHint: 'Panitia menutup gelombang ini secara manual.',
    };
  }

  if (wave.manualOverride === 'force_open') {
    if (remainingQuota <= 0) {
      return {
        wave,
        status: 'closed',
        reason: 'quota_full',
        registeredCount,
        remainingQuota: 0,
        statusLabel: 'Kuota Penuh',
        timeHint: `Kuota ${wave.kuota} pendaftar telah terpenuhi.`,
      };
    }
    return {
      wave,
      status: 'open',
      reason: 'manual_open',
      registeredCount,
      remainingQuota,
      statusLabel: 'Dibuka (Manual)',
      timeHint: `Sisa kuota ${remainingQuota} kursi.`,
    };
  }

  // Evaluasi otomatis berbasis Date.now()
  if (nowMs < startMs) {
    return {
      wave,
      status: 'upcoming',
      reason: 'auto_date',
      registeredCount,
      remainingQuota,
      statusLabel: 'Akan Datang',
      timeHint: `Dibuka dalam ${formatDurationShort(startMs - nowMs)}`,
    };
  }

  if (nowMs > endMs) {
    return {
      wave,
      status: 'closed',
      reason: 'auto_date',
      registeredCount,
      remainingQuota,
      statusLabel: 'Selesai',
      timeHint: 'Periode gelombang telah berakhir.',
    };
  }

  if (remainingQuota <= 0) {
    return {
      wave,
      status: 'closed',
      reason: 'quota_full',
      registeredCount,
      remainingQuota: 0,
      statusLabel: 'Kuota Penuh',
      timeHint: `Kuota ${wave.kuota} pendaftar telah terpenuhi.`,
    };
  }

  return {
    wave,
    status: 'open',
    reason: 'auto_date',
    registeredCount,
    remainingQuota,
    statusLabel: 'Sedang Dibuka',
    timeHint: `Berakhir dalam ${formatDurationShort(endMs - nowMs)} · Sisa ${remainingQuota} kursi`,
  };
}

export function getEvaluatedWaves(
  waves: PpdbWave[],
  applicants: PpdbApplicant[],
  nowMs: number = Date.now(),
): EvaluatedWave[] {
  const counts = new Map<string, number>();
  for (const app of applicants) {
    if (app.status !== 'ditolak') {
      counts.set(app.waveId, (counts.get(app.waveId) ?? 0) + 1);
    }
  }
  return [...waves]
    .sort((a, b) => a.tanggalMulai.localeCompare(b.tanggalMulai))
    .map((w) => evaluateWaveStatus(w, counts.get(w.id) ?? 0, nowMs));
}

export function resolveActiveWaveForPage(
  page: PpdbPageConfig,
  evaluatedWaves: EvaluatedWave[],
): {
  activeWave: EvaluatedWave | null;
  displayWave: EvaluatedWave | null;
  mode: 'open' | 'upcoming' | 'closed' | 'none';
} {
  if (evaluatedWaves.length === 0) {
    return { activeWave: null, displayWave: null, mode: 'none' };
  }

  if (!page.autoWaveByDateNow && page.pinnedWaveId) {
    const pinned = evaluatedWaves.find((w) => w.wave.id === page.pinnedWaveId);
    if (pinned) {
      return {
        activeWave: pinned.status === 'open' ? pinned : null,
        displayWave: pinned,
        mode: pinned.status,
      };
    }
  }

  // Otomatis berdasarkan Date.now(): cari yang statusnya 'open' pertama
  const openWave = evaluatedWaves.find((w) => w.status === 'open');
  if (openWave) {
    return { activeWave: openWave, displayWave: openWave, mode: 'open' };
  }

  // Jika belum ada yang open, cari gelombang terdekat yang 'upcoming'
  const nextUpcoming = evaluatedWaves.find((w) => w.status === 'upcoming');
  if (nextUpcoming) {
    return { activeWave: null, displayWave: nextUpcoming, mode: 'upcoming' };
  }

  // Semua gelombang sudah lewat / penuh
  const lastClosed = evaluatedWaves[evaluatedWaves.length - 1] ?? null;
  return { activeWave: null, displayWave: lastClosed, mode: 'closed' };
}

export function getPpdbPublicUrl(slug: string): string {
  if (typeof window === 'undefined') return `?ppdb=${encodeURIComponent(slug)}`;
  const url = new URL(window.location.href);
  url.search = `?ppdb=${encodeURIComponent(slug)}`;
  url.hash = '';
  return url.toString();
}

export const PPDB_STATUS_META: Record<
  PpdbApplicantStatus,
  { label: string; colorClass: string }
> = {
  baru: { label: 'Pendaftar Baru', colorClass: 'text-sky-800' },
  verifikasi_berkas: { label: 'Verifikasi Berkas', colorClass: 'text-amber-800' },
  jadwal_tes: { label: 'Jadwal Tes / Observasi', colorClass: 'text-indigo-800' },
  diterima: { label: 'Diterima', colorClass: 'text-emerald-800' },
  cadangan: { label: 'Cadangan', colorClass: 'text-slate-700' },
  ditolak: { label: 'Tidak Diterima', colorClass: 'text-red-700' },
};
