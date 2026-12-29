import { Student, UserAccount } from '../types';

/** Bersihkan spasi, tanda hubung, dan titik pada NIK / NKK */
export function normalizeIdentityNumber(value?: string): string {
  return (value ?? '').replace(/[\s.-]/g, '').trim();
}

export function findWaliByNkk(
  users: UserAccount[],
  nkk?: string,
): UserAccount | undefined {
  const clean = normalizeIdentityNumber(nkk);
  if (!clean) return undefined;
  return users.find(
    (u) => u.role === 'wali' && normalizeIdentityNumber(u.nkk) === clean,
  );
}

export function findUserByEmailOrNik(
  users: UserAccount[],
  identifier: string,
): UserAccount | undefined {
  const trimmed = identifier.trim();
  if (!trimmed) return undefined;
  const emailLower = trimmed.toLowerCase();
  const cleanNik = normalizeIdentityNumber(trimmed);

  return users.find((u) => {
    if (u.email.trim().toLowerCase() === emailLower) return true;
    if (cleanNik.length >= 6 && normalizeIdentityNumber(u.nik) === cleanNik) {
      return true;
    }
    return false;
  });
}

export function isCrossNkkLink(
  student: Pick<Student, 'nkk' | 'isCrossNkkWali'>,
  wali?: Pick<UserAccount, 'nkk'> | null,
): boolean {
  if (!wali) return false;
  const stNkk = normalizeIdentityNumber(student.nkk);
  const waliNkk = normalizeIdentityNumber(wali.nkk);
  if (stNkk && waliNkk) {
    return stNkk !== waliNkk;
  }
  return Boolean(student.isCrossNkkWali);
}

export function getWaliLinkedChildren(
  wali: UserAccount,
  students: Student[],
): Student[] {
  if (wali.role !== 'wali') return [];
  const waliNkk = normalizeIdentityNumber(wali.nkk);
  const explicitIds = new Set(wali.anakIds ?? []);

  return students.filter((s) => {
    if (s.waliId === wali.id) return true;
    if (explicitIds.has(s.id)) return true;
    const stNkk = normalizeIdentityNumber(s.nkk);
    if (waliNkk && stNkk && stNkk === waliNkk && !s.isCrossNkkWali) {
      return true;
    }
    return false;
  });
}
