import { Role } from '../types';

export const TEACHER_CSV_HEADERS = [
  'NAMA',
  'EMAIL',
  'NO_HP',
  'NIK',
  'ROLE'
] as const;

export type TeacherRole = 'guru' | 'ustadz' | 'pelatih' | 'keuangan' | 'operator';

export interface ImportTeacherInput {
  nama: string;
  email: string;
  noHp: string;
  nik?: string;
  role: TeacherRole;
}

export interface ParsedTeacherRow {
  rowNumber: number;
  data: ImportTeacherInput;
  errors: string[];
  isDuplicateEmail: boolean;
  valid: boolean;
}

function escapeCsvCell(value: string | number | undefined): string {
  const str = String(value ?? '');
  if (/[",\n\r;]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function triggerDownload(filename: string, csvContent: string) {
  const blob = new Blob([`\uFEFF${csvContent}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadTeacherTemplate(): void {
  const examples: (string | number)[][] = [
    ['Ustad Ahmad Fauzi', 'ahmad.fauzi@yayasan.id', '0812-5544-3322', '3273051001120001', 'ustadz'],
    ['Bu Sari Wulan', 'sari.wulan@yayasan.id', '0813-9988-7766', '3273062004110009', 'guru'],
    ['Pak Joko Triwibowo', 'joko.triwibowo@yayasan.id', '0821-1234-5678', '', 'pelatih'],
  ];

  const lines = [
    TEACHER_CSV_HEADERS.join(','),
    ...examples.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  triggerDownload('template_import_guru_almizan.csv', lines.join('\r\n'));
}

function detectDelimiter(headerLine: string): ',' | ';' | '\t' {
  const tabs = (headerLine.match(/\t/g) ?? []).length;
  const semis = (headerLine.match(/;/g) ?? []).length;
  const commas = (headerLine.match(/,/g) ?? []).length;
  if (tabs >= semis && tabs >= commas && tabs > 0) return '\t';
  if (semis > commas) return ';';
  return ',';
}

function parseDelimitedLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function normalizeHeader(raw: string): string {
  return raw
    .replace(/^\uFEFF/, '')
    .trim()
    .toLowerCase()
    .replace(/[\s\-/.]+/g, '_');
}

function parseRole(raw: string): TeacherRole | null {
  const clean = raw.trim().toLowerCase();
  const roleMap: Record<string, TeacherRole> = {
    'guru': 'guru',
    'formal': 'guru',
    'ustadz': 'ustadz',
    'pesantren': 'ustadz',
    'pelatih': 'pelatih',
    'sekolah bola': 'pelatih',
    'sepak bola': 'pelatih',
    'keuangan': 'keuangan',
    'bendahara': 'keuangan',
    'operator': 'operator',
    'admin operasional': 'operator',
  };
  return roleMap[clean] ?? null;
}

export function parseTeacherImportText(
  text: string,
  existingUsers: { id: string; email: string }[]
): { rows: ParsedTeacherRow[]; delimiterLabel: string } {
  const cleanText = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = cleanText.split('\n').filter((l) => l.trim().length > 0);
  if (lines.length === 0) {
    return { rows: [], delimiterLabel: 'koma' };
  }

  const delimiter = detectDelimiter(lines[0]);
  const delimiterLabel =
    delimiter === '\t' ? 'Tab (Excel/Sheets)' : delimiter === ';' ? 'Titik koma (;)' : 'Koma (,)';

  const firstCells = parseDelimitedLine(lines[0], delimiter).map(normalizeHeader);
  const looksLikeHeader = firstCells.some((h) =>
    ['nama', 'nama_lengkap', 'email', 'no_hp', 'nik', 'role', 'posisi_role'].includes(h)
  );

  const colIndex = (aliases: string[], fallbackIdx: number): number => {
    if (!looksLikeHeader) return fallbackIdx;
    for (const a of aliases) {
      const idx = firstCells.indexOf(a);
      if (idx !== -1) return idx;
    }
    return -1;
  };

  const idxMap = {
    nama: colIndex(['nama_lengkap', 'nama', 'nama_lengkap'], 0),
    email: colIndex(['email', 'email_login'], 1),
    noHp: colIndex(['no_hp', 'telepon', 'hp', 'no_telp'], 2),
    nik: colIndex(['nik', 'no_nik', 'nik_pegawai'], 3),
    role: colIndex(['role', 'posisi_role', 'peran'], 4),
  };

  const getCell = (cells: string[], idx: number): string =>
    idx >= 0 && idx < cells.length ? cells[idx] : '';

  const existingEmails = new Set(existingUsers.map((u) => u.email.trim().toLowerCase()));

  const seenEmailsInFile = new Set<string>();
  const dataLines = looksLikeHeader ? lines.slice(1) : lines;

  const rows: ParsedTeacherRow[] = dataLines.map((line, i) => {
    const cells = parseDelimitedLine(line, delimiter);
    const rowNumber = looksLikeHeader ? i + 2 : i + 1;
    const errors: string[] = [];

    const nama = getCell(cells, idxMap.nama).trim();
    const email = getCell(cells, idxMap.email).trim();
    const noHp = getCell(cells, idxMap.noHp).trim() || undefined;
    const nik = getCell(cells, idxMap.nik).trim() || undefined;
    const roleStr = getCell(cells, idxMap.role).trim();
    const role = parseRole(roleStr);

    if (!nama) errors.push('Nama lengkap wajib diisi');
    if (!email) errors.push('Email wajib diisi');
    const emailKey = email.toLowerCase();
    if (existingEmails.has(emailKey)) errors.push('Email sudah terdaftar');
    if (email && seenEmailsInFile.has(emailKey)) errors.push('Email duplikat di file');
    else if (email) seenEmailsInFile.add(emailKey);
    if (!role) errors.push('Role tidak valid (guru, ustadz, pelatih, keuangan, operator)');

    const isDuplicateEmail = Boolean(email && (existingEmails.has(emailKey) || seenEmailsInFile.has(emailKey)));

    return {
      rowNumber,
      data: { nama, email, noHp: noHp ?? '', nik: nik ?? undefined, role: role! },
      errors,
      isDuplicateEmail,
      valid: errors.length === 0,
    };
  });

  return { rows, delimiterLabel };
}