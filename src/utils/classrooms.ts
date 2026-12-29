import { Classroom, EDUCATION_LEVELS, EducationLevel } from '../types';

export const PARALEL_LETTERS = Array.from({ length: 26 }, (_, i) =>
  String.fromCharCode(65 + i),
);

export function formatClassroomName(
  tingkat: number,
  paralel: string,
  jenjang: EducationLevel,
): string {
  const cleanParalel = paralel.trim().toUpperCase();
  return `${tingkat}${cleanParalel} ${jenjang}`;
}

export function getParalelRange(start: string, end: string): string[] {
  const s = start.trim().toUpperCase().charCodeAt(0);
  const e = end.trim().toUpperCase().charCodeAt(0);
  if (Number.isNaN(s) || Number.isNaN(e) || s < 65 || e > 90 || s > e) {
    return [];
  }
  const result: string[] = [];
  for (let code = s; code <= e; code++) {
    result.push(String.fromCharCode(code));
  }
  return result;
}

export function sortClassrooms(list: Classroom[]): Classroom[] {
  const levelRank = new Map<EducationLevel, number>(
    EDUCATION_LEVELS.map((lv, idx) => [lv, idx]),
  );
  return [...list].sort((a, b) => {
    const la = levelRank.get(a.jenjang) ?? 99;
    const lb = levelRank.get(b.jenjang) ?? 99;
    if (la !== lb) return la - lb;
    if (a.tingkat !== b.tingkat) return a.tingkat - b.tingkat;
    return a.paralel.localeCompare(b.paralel, 'id', { numeric: true });
  });
}

export function getDefaultTingkatForJenjang(jenjang: EducationLevel): number {
  if (jenjang === 'SD' || jenjang === 'MI') return 1;
  if (jenjang === 'SMP' || jenjang === 'MTs') return 7;
  return 10;
}

export function getTingkatRangeForJenjang(jenjang: EducationLevel): {
  min: number;
  max: number;
} {
  if (jenjang === 'SD' || jenjang === 'MI') return { min: 1, max: 6 };
  if (jenjang === 'SMP' || jenjang === 'MTs') return { min: 7, max: 9 };
  return { min: 10, max: 12 };
}

/**
 * Mengembalikan daftar nama kelas terurut dari master kelas aktif,
 * ditambah nilai kelas legacy (jika ada di data siswa/jadwal/wali kelas)
 * agar tidak ada data lama yang hilang dari dropdown.
 */
export function getOrderedClassNames(
  classrooms: Classroom[],
  legacyNames: string[] = [],
  includeInactive = false,
): string[] {
  const sorted = sortClassrooms(
    includeInactive ? classrooms : classrooms.filter((c) => c.aktif),
  );
  const result: string[] = [];
  const seen = new Set<string>();

  for (const c of sorted) {
    const key = c.nama.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push(c.nama);
  }

  for (const raw of legacyNames) {
    const clean = raw.trim();
    const key = clean.toLowerCase();
    if (!clean || seen.has(key)) continue;
    seen.add(key);
    result.push(clean);
  }

  return result;
}
