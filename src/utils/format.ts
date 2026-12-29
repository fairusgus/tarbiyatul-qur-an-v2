import { ProgramId, PROGRAMS, Student } from '../types';

export function formatRupiah(nominal: number): string {
  const safe = Number.isFinite(nominal) ? nominal : 0;
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(safe);
}

export function formatRupiahSingkat(nominal: number): string {
  const abs = Math.abs(nominal);
  if (abs >= 1_000_000_000) {
    return `Rp ${(nominal / 1_000_000_000).toFixed(1).replace('.', ',')} M`;
  }
  if (abs >= 1_000_000) {
    return `Rp ${(nominal / 1_000_000).toFixed(1).replace('.', ',')} jt`;
  }
  if (abs >= 1_000) {
    return `Rp ${Math.round(nominal / 1_000)} rb`;
  }
  return formatRupiah(nominal);
}

export function formatTanggal(isoDate: string): string {
  if (!isoDate) return '-';
  const parsed = new Date(isoDate.length === 10 ? `${isoDate}T00:00:00` : isoDate);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

export function formatPeriode(periode: string): string {
  if (!/^\d{4}-\d{2}$/.test(periode)) return periode;
  const [year, month] = periode.split('-').map(Number);
  const d = new Date(year, month - 1, 1);
  return new Intl.DateTimeFormat('id-ID', {
    month: 'long',
    year: 'numeric',
  }).format(d);
}

export function calculateSpp(programs: ProgramId[], diskonSpp = 0) {
  const rincian = programs.map((pid) => ({
    label: `SPP ${PROGRAMS[pid].nama}`,
    nominal: PROGRAMS[pid].tarif,
  }));
  const subtotal = rincian.reduce((sum, item) => sum + item.nominal, 0);
  const diskon = Math.max(0, Math.min(diskonSpp, subtotal));
  const total = Math.max(0, subtotal - diskon);
  return { rincian, subtotal, diskon, total };
}

export function getStudentSpp(student: Student) {
  return calculateSpp(student.programs, student.diskonSpp);
}

export function getNilaiPredikat(nilai: number): string {
  if (nilai >= 90) return 'A (Sangat Baik)';
  if (nilai >= 80) return 'B (Baik)';
  if (nilai >= 70) return 'C (Cukup)';
  return 'D (Perlu Bimbingan)';
}

export function getInitials(nama: string): string {
  const parts = nama
    .replace(/^(Bpk\.|Ibu|Ustadz|H\.|Hj\.)\s+/i, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'AM';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function generateId(prefix: string): string {
  if (prefix === 'toast') {
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  }
  return generateUuid();
}
