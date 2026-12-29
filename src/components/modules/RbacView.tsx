import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Eye,
  EyeOff,
  FileUp,
  KeyRound,
  Lock,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { useApp } from '../../context/AppContext';
import {
  DEFAULT_ROLE_MENUS,
  MENU_CATALOG,
  MenuId,
  ROLE_META,
  ROLE_ORDER,
  Role,
  UserAccount,
} from '../../types';
import { ConfirmDialog, Modal } from '../ui/Primitives';
import { TablePagination, usePagination } from '../ui/Pagination';
import {
  getWaliLinkedChildren,
  isCrossNkkLink,
  normalizeIdentityNumber,
} from '../../utils/family';

type RbacTab = 'akun' | 'akses_menu' | 'settings';

import { SettingsView } from './SettingsView';

function arraysSameSet(a: MenuId[], b: MenuId[]): boolean {
  if (a.length !== b.length) return false;
  const setA = new Set(a);
  return b.every((item) => setA.has(item));
}

export const RbacView: React.FC = () => {
  const {
    data,
    currentUser,
    addUser,
    updateUser,
    deleteUser,
    adminResetUserPassword,
    getAllowedMenus,
    toggleRoleMenu,
    resetRoleMenus,
    showToast,
  } = useApp();
  const users = data?.users ?? [];

  const isSuperAdmin = currentUser?.role === 'admin';

  const [tab, setTab] = useState<RbacTab>('akses_menu');
  const [userQuery, setUserQuery] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState<'all' | Role>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<UserAccount | null>(null);
  const [deleting, setDeleting] = useState<UserAccount | null>(null);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [resetMenusOpen, setResetMenusOpen] = useState(false);
  const [submittingUser, setSubmittingUser] = useState(false);
  const [submittingResetPass, setSubmittingResetPass] = useState(false);

  // State modal Reset Password khusus Super Admin
  const [resetPassTarget, setResetPassTarget] = useState<UserAccount | null>(null);
  const [resetNewPass, setResetNewPass] = useState('');
  const [resetConfirmPass, setResetConfirmPass] = useState('');
  const [resetShowPass, setResetShowPass] = useState(false);
  const [resetRequireChange, setResetRequireChange] = useState(true);
  const [resetPassError, setResetPassError] = useState<string | null>(null);

  const filteredUsers = React.useMemo(() => {
    const q = userQuery.trim().toLowerCase();
    return data.users.filter((u) => {
      // ADMIN tidak muncul untuk non-admin
      if (!isSuperAdmin && u.role === 'admin') return false;
      if (userRoleFilter !== 'all' && u.role !== userRoleFilter) return false;
      if (!q) return true;
      return (
        u.nama.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.nik ?? '').toLowerCase().includes(q) ||
        (u.nkk ?? '').toLowerCase().includes(q) ||
        u.telepon.toLowerCase().includes(q)
      );
    });
  }, [data.users, userQuery, userRoleFilter, isSuperAdmin]);

  const userPagination = usePagination(filteredUsers, {
    initialPageSize: 10,
    resetKey: `${tab}|${userQuery}|${userRoleFilter}`,
  });

  const [form, setForm] = useState({
    nama: '',
    email: '',
    password: '',
    role: 'guru' as Role,
    telepon: '',
    nik: '',
    nkk: '',
    aktif: true,
    anakIds: [] as string[],
    keterangan: '',
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [childQuery, setChildQuery] = useState('');

  const openAdd = () => {
    setEditing(null);
    setFormError(null);
    setChildQuery('');
    setForm({
      nama: '',
      email: '',
      password: '',
      role: 'guru',
      telepon: '',
      nik: '',
      nkk: '',
      aktif: true,
      anakIds: [],
      keterangan: '',
    });
    setModalOpen(true);
  };

  const openEdit = (u: UserAccount) => {
    setEditing(u);
    setFormError(null);
    setChildQuery('');
    const linkedIds =
      u.role === 'wali'
        ? getWaliLinkedChildren(u, data.students).map((s) => s.id)
        : [];
    setForm({
      nama: u.nama,
      email: u.email,
      password: '',
      role: u.role,
      telepon: u.telepon,
      nik: u.nik ?? '',
      nkk: u.nkk ?? '',
      aktif: u.aktif,
      anakIds: linkedIds,
      keterangan: u.keterangan ?? '',
    });
    setModalOpen(true);
  };

  const handleNkkChange = (val: string) => {
    const cleanNkk = normalizeIdentityNumber(val);
    setForm((prev) => {
      if (prev.role !== 'wali' || !cleanNkk) {
        return { ...prev, nkk: val };
      }
      const sameNkkIds = data.students
        .filter((s) => normalizeIdentityNumber(s.nkk) === cleanNkk && !s.isCrossNkkWali)
        .map((s) => s.id);
      return {
        ...prev,
        nkk: val,
        anakIds: Array.from(new Set([...prev.anakIds, ...sameNkkIds])),
      };
    });
  };

  const toggleChild = (id: string) => {
    setForm((prev) => ({
      ...prev,
      anakIds: prev.anakIds.includes(id)
        ? prev.anakIds.filter((c) => c !== id)
        : [...prev.anakIds, id],
    }));
  };

  const openResetPasswordModal = (u: UserAccount) => {
    if (!isSuperAdmin) {
      showToast('Hanya Super Admin yang dapat mereset kata sandi pengguna.', 'error');
      return;
    }
    setResetPassTarget(u);
    setResetNewPass('');
    setResetConfirmPass('');
    setResetShowPass(false);
    setResetRequireChange(u.id !== currentUser?.id);
    setResetPassError(null);
  };

  const generateRandomPassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
    const arr = new Uint32Array(8);
    if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
      window.crypto.getRandomValues(arr);
    } else {
      for (let i = 0; i < arr.length; i += 1) {
        arr[i] = Math.floor(Math.random() * chars.length);
      }
    }
    const generated = Array.from(arr, (n) => chars[n % chars.length]).join('');
    setResetNewPass(generated);
    setResetConfirmPass(generated);
    setResetShowPass(true);
    setResetPassError(null);
  };

  const handleCopyCredentials = async () => {
    if (!resetPassTarget || !resetNewPass) return;
    const loginId =
      resetPassTarget.role === 'wali' && resetPassTarget.nik
        ? `${resetPassTarget.email} atau NIK ${resetPassTarget.nik}`
        : resetPassTarget.email;
    const text = `Info Login Tarbiyatul Qur'an\nNama: ${resetPassTarget.nama}\nLogin: ${loginId}\nKata Sandi Baru: ${resetNewPass}`;
    try {
      await navigator.clipboard.writeText(text);
      showToast('Info login & kata sandi baru berhasil disalin.');
    } catch {
      showToast('Gagal menyalin otomatis. Silakan salin manual.', 'info');
    }
  };

  const downloadTemplate = () => {
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet([
      {
        Nama: 'Budi Santoso',
        Email: 'budi@example.com',
        Password: 'password123',
        Role: 'guru',
        Telepon: '081234567890',
        NIK: '1234567890123456',
        NKK: '1234567890123456',
        Keterangan: 'Staf Baru',
      },
    ]);
    XLSX.utils.book_append_sheet(wb, ws, 'Template User');
    XLSX.writeFile(wb, 'template_user.xlsx');
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (evt) => {
      const data = new Uint8Array(evt.target?.result as ArrayBuffer);
      const workbook = XLSX.read(data, { type: 'array' });
      const worksheet = workbook.Sheets[workbook.SheetNames[0]];
      const json = XLSX.utils.sheet_to_json(worksheet);
      
      for (const item of json as any) {
        await addUser({
          nama: item.Nama,
          email: item.Email,
          password: item.Password,
          role: item.Role,
          telepon: item.Telepon,
          nik: item.NIK,
          nkk: item.NKK,
          aktif: true,
          keterangan: item.Keterangan,
        });
      }
      showToast('Import user selesai.');
      setImportModalOpen(false);
    };
    reader.readAsArrayBuffer(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const cleanNik = normalizeIdentityNumber(form.nik);
    if (cleanNik) {
      const dupNik = data.users.find(
        (u) =>
          u.id !== editing?.id && normalizeIdentityNumber(u.nik) === cleanNik,
      );
      if (dupNik) {
        setFormError(
          `NIK ${cleanNik} sudah digunakan oleh akun ${dupNik.nama} (${dupNik.email}). NIK harus unik.`,
        );
        return;
      }
    }

    const cleanNkk = normalizeIdentityNumber(form.nkk) || undefined;
    if (editing) {
      updateUser(editing.id, {
        nama: form.nama.trim(),
        email: form.email.trim(),
        role: form.role,
        telepon: form.telepon.trim(),
        nik: cleanNik || undefined,
        nkk: cleanNkk,
        aktif: form.aktif,
        anakIds: form.role === 'wali' ? form.anakIds : undefined,
        keterangan: form.keterangan.trim() || undefined,
      });
      setModalOpen(false);
      return;
    }

    if (form.password.trim().length < 6) {
      setFormError('Kata sandi awal minimal 6 karakter.');
      return;
    }
    setSubmittingUser(true);
    try {
      const res = await addUser({
        nama: form.nama.trim(),
        email: form.email.trim(),
        password: form.password.trim(),
        role: form.role,
        telepon: form.telepon.trim(),
        nik: cleanNik || undefined,
        nkk: cleanNkk,
        aktif: form.aktif,
        anakIds: form.role === 'wali' ? form.anakIds : undefined,
        keterangan: form.keterangan.trim() || undefined,
      });
      if (!res.ok) {
        setFormError(res.error ?? 'Gagal menambahkan akun.');
        return;
      }
      setModalOpen(false);
    } finally {
      setSubmittingUser(false);
    }
  };

  const hasCustomMenuConfig = ROLE_ORDER.some(
    (role) => !arraysSameSet(getAllowedMenus(role), DEFAULT_ROLE_MENUS[role]),
  );

  // Deteksi apakah menu yang disarankan khusus admin dibuka untuk peran non-admin
  const nonAdminSensitiveWarnings = MENU_CATALOG.filter((menu) => {
    if (!menu.adminOnlyRecommended) return false;
    return ROLE_ORDER.some((role) => {
      if (role === 'admin') return false;
      const defaultHas = DEFAULT_ROLE_MENUS[role].includes(menu.id);
      const currentHas = getAllowedMenus(role).includes(menu.id);
      return currentHas && !defaultHas;
    });
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 tracking-tight">
            Manajemen Akun & Hak Akses (RBAC)
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Atur menu yang tampil untuk setiap peran akun, kelola pengguna, dan hubungkan Wali Murid multi-anak.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {tab === 'akses_menu' ? (
            <button
              type="button"
              disabled={!hasCustomMenuConfig}
              onClick={() => setResetMenusOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Akses Default
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setImportModalOpen(true)}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
              >
                <FileUp className="w-3.5 h-3.5" />
                Import Excel
              </button>
              <button
                type="button"
                onClick={openAdd}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah Akun
              </button>
            </>
          )}
        </div>
      </div>

      {/* Tab Switcher */}
      <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg">
        <button
          type="button"
          onClick={() => (isSuperAdmin || currentUser?.role === 'operator') && setTab('akses_menu')}
          disabled={!isSuperAdmin}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            tab === 'akses_menu'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          } ${!isSuperAdmin ? 'disabled:opacity-50 disabled:cursor-not-allowed' : ''}`}
        >
          Pengaturan Akses Menu
        </button>
        <button
          type="button"
          onClick={() => (isSuperAdmin || currentUser?.role === 'operator') && setTab('akun')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            tab === 'akun'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Daftar Akun ({filteredUsers.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('settings')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            tab === 'settings'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Pengaturan
        </button>
      </div>

      {/* Tab 1: Pengaturan Akses Menu per Role */}
      {tab === 'akses_menu' && (
        <div className="space-y-4">
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Matriks Akses Menu per Peran Akun
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Perubahan langsung tersimpan ke Supabase dan berlaku pada navigasi peran terkait.
                </p>
              </div>
              <span className="text-[11px] font-mono text-slate-500 tabular-nums whitespace-nowrap">
                {MENU_CATALOG.length} menu · {ROLE_ORDER.length} peran
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 bg-slate-50/60">
                    <th className="py-3 px-5 min-w-[240px]">Menu & Fungsi</th>
                    {ROLE_ORDER.map((r) => {
                      const count = getAllowedMenus(r).length;
                      const isCustom = !arraysSameSet(
                        getAllowedMenus(r),
                        DEFAULT_ROLE_MENUS[r],
                      );
                      return (
                        <th key={r} className="py-3 px-3 text-center whitespace-nowrap">
                          <p className="font-semibold text-slate-800">
                            {ROLE_META[r].label}
                          </p>
                          <p className="mt-0.5 font-mono text-[10px] font-normal tabular-nums text-slate-500">
                            {count}/{MENU_CATALOG.length}
                            {isCustom ? ' · diubah' : ''}
                          </p>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {MENU_CATALOG.map((menu) => (
                    <tr key={menu.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-900">
                            {menu.label}
                          </span>
                          {menu.alwaysOn && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-400">
                              <Lock className="w-3 h-3" />
                              Wajib
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {menu.deskripsi}
                        </p>
                      </td>
                      {ROLE_ORDER.map((r) => {
                        const allowed = getAllowedMenus(r).includes(menu.id);
                        const locked =
                          menu.alwaysOn || (r === 'admin' && menu.id === 'rbac');
                        const isSensitiveOverride =
                          allowed &&
                          menu.adminOnlyRecommended &&
                          r !== 'admin' &&
                          !DEFAULT_ROLE_MENUS[r].includes(menu.id);
                        return (
                          <td key={r} className="py-3 px-3 text-center">
                            <button
                              type="button"
                              role="switch"
                              aria-checked={allowed}
                              aria-label={`${menu.label} untuk ${ROLE_META[r].label}`}
                              disabled={locked}
                              onClick={() => toggleRoleMenu(r, menu.id)}
                              title={
                                locked
                                  ? 'Menu wajib agar akun tidak terkunci'
                                  : isSensitiveOverride
                                    ? 'Aktif di luar standar default peran ini'
                                    : allowed
                                      ? 'Klik untuk menyembunyikan menu'
                                      : 'Klik untuk membuka akses menu'
                              }
                              className={`inline-flex items-center justify-center w-8 h-8 rounded-lg border transition-colors ${
                                locked
                                  ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                                  : allowed
                                    ? isSensitiveOverride
                                      ? 'bg-amber-600 border-amber-600 text-white hover:bg-amber-700'
                                      : 'bg-emerald-900 border-emerald-900 text-white hover:bg-emerald-950'
                                    : 'bg-white border-slate-200 text-transparent hover:border-slate-400 hover:bg-slate-50'
                              }`}
                            >
                              {locked ? (
                                <Lock className="w-3.5 h-3.5" />
                              ) : (
                                <Check className="w-4 h-4 stroke-[2.5]" />
                              )}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-slate-200 bg-slate-50/60 text-[11px]">
                    <td className="py-3 px-5 text-slate-500">
                      Kembalikan default per peran
                    </td>
                    {ROLE_ORDER.map((r) => {
                      const isCustom = !arraysSameSet(
                        getAllowedMenus(r),
                        DEFAULT_ROLE_MENUS[r],
                      );
                      return (
                        <td key={r} className="py-3 px-2 text-center">
                          <button
                            type="button"
                            disabled={!isCustom}
                            onClick={() => resetRoleMenus(r)}
                            className="text-[11px] font-medium text-emerald-900 hover:underline disabled:text-slate-300 disabled:no-underline disabled:cursor-default whitespace-nowrap"
                          >
                            Default
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>

          {nonAdminSensitiveWarnings.length > 0 && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
              <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <p>
                <strong>Perhatian:</strong> Menu sensitif (
                {nonAdminSensitiveWarnings.map((m) => m.label).join(', ')}) sedang
                diaktifkan untuk peran selain Super Admin. Aksi ubah/hapus/persetujuan
                di dalam modul tetap dibatasi sesuai aturan peran masing-masing.
              </p>
            </div>
          )}

          <p className="text-xs text-slate-500 px-1">
            Catatan: Pengaturan di atas mengatur <strong>visibilitas & akses menu</strong> per peran. Hak aksi sensitif di dalam modul (seperti verifikasi pembayaran, hapus data, atau persetujuan guru pengganti) tetap dijaga berdasarkan peran akun.
          </p>
        </div>
      )}

      {/* Tab 2: Tabel Akun Pengguna */}
      {tab === 'akun' && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Daftar Akun Terdaftar ({filteredUsers.length}
                {filteredUsers.length !== data.users.length ? ` dari ${data.users.length}` : ''})
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {isSuperAdmin
                  ? 'Super Admin dapat mereset kata sandi akun staf maupun Wali Murid yang lupa kata sandi.'
                  : 'Kelola daftar akun pengguna dan relasi Wali–Anak.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={userQuery}
                  onChange={(e) => setUserQuery(e.target.value)}
                  placeholder="Cari nama, email, NIK, NKK..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-emerald-800"
                />
              </div>
              <select
                value={userRoleFilter}
                onChange={(e) => setUserRoleFilter(e.target.value as 'all' | Role)}
                className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              >
                <option value="all">Semua Peran</option>
                {ROLE_ORDER.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_META[r].label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500">
                  <th className="py-3 px-5">Nama & Email</th>
                  <th className="py-3 px-4">Peran (Role)</th>
                  <th className="py-3 px-4">Telepon</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {userPagination.paginatedItems.map((u) => {
                  const isSelf = currentUser?.id === u.id;
                  const linkedChildren =
                    u.role === 'wali' ? getWaliLinkedChildren(u, data.students) : [];
                  const crossCount = linkedChildren.filter((s) =>
                    isCrossNkkLink(s, u),
                  ).length;
                  return (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <p className="font-semibold text-slate-900">
                          {u.nama}
                          {isSelf && (
                            <span className="ml-2 text-[11px] font-normal text-emerald-800">
                              (Sesi aktif)
                            </span>
                          )}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {u.email}
                          {u.nik ? ` · NIK ${u.nik}` : ''}
                        </p>
                        {u.nkk && (
                          <p className="font-mono text-[10px] text-slate-400 mt-0.5">
                            NKK {u.nkk}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <p className="font-medium text-slate-800">{ROLE_META[u.role].label}</p>
                        {u.role === 'wali' && (
                          <p className="text-[11px] text-slate-500">
                            {linkedChildren.length} anak terhubung
                            {crossCount > 0 ? ` (${crossCount} lintas NKK)` : ''}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-600 tabular-nums whitespace-nowrap">
                        {u.telepon || '-'}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <button
                          type="button"
                          disabled={isSelf}
                          onClick={() => updateUser(u.id, { aktif: !u.aktif })}
                          className={`text-xs font-medium disabled:opacity-60 ${
                            u.aktif
                              ? 'text-emerald-800 hover:underline'
                              : 'text-slate-500 hover:underline'
                          }`}
                        >
                          {u.aktif ? 'Aktif' : 'Nonaktif'}
                        </button>
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {isSuperAdmin && (
                            <button
                              type="button"
                              onClick={() => openResetPasswordModal(u)}
                              title={`Reset kata sandi ${u.nama}`}
                              aria-label={`Reset kata sandi ${u.nama}`}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-amber-900 bg-amber-50 border border-amber-200 hover:bg-amber-100"
                            >
                              <KeyRound className="w-3 h-3" />
                              Reset Sandi
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openEdit(u)}
                            aria-label={`Ubah ${u.nama}`}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-900 hover:bg-emerald-50"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          {!isSelf && (
                            <button
                              type="button"
                              onClick={() => setDeleting(u)}
                              aria-label={`Hapus ${u.nama}`}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-red-700 hover:bg-red-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <TablePagination
            page={userPagination.page}
            pageSize={userPagination.pageSize}
            totalItems={userPagination.totalItems}
            totalPages={userPagination.totalPages}
            startIndex={userPagination.startIndex}
            endIndex={userPagination.endIndex}
            onPageChange={userPagination.setPage}
            onPageSizeChange={userPagination.setPageSize}
            itemLabel="akun"
          />
        </section>
      )}

      {tab === 'settings' && (
        <section className="bg-white border border-slate-200 rounded-xl p-4 overflow-hidden">
          <SettingsView />
        </section>
      )}

      {/* Modal Tambah/Edit User */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Ubah Akun Pengguna' : 'Tambah Akun Baru'}
        size="md"
      >
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Nama Lengkap</label>
              <input
                type="text"
                required
                value={form.nama}
                onChange={(e) => setForm({ ...form, nama: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Peran (Role)</label>
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value as Role })}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              >
                {ROLE_ORDER.filter((r) => r !== 'admin').map((r) => (
                  <option key={r} value={r}>
                    {ROLE_META[r].label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Email Login</label>
              <input
                type="email"
                required
                disabled={Boolean(editing)}
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800 disabled:bg-slate-50 disabled:text-slate-500"
              />
              {editing && (
                <p className="mt-0.5 text-[10px] text-slate-400">
                  Email login terikat pada akun Supabase Auth.
                </p>
              )}
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Telepon</label>
              <input
                type="text"
                value={form.telepon}
                onChange={(e) => setForm({ ...form, telepon: e.target.value })}
                placeholder="08xx-xxxx-xxxx"
                className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                NIK (Unik · Bisa untuk Login Wali)
              </label>
              <input
                type="text"
                value={form.nik}
                onChange={(e) => setForm({ ...form, nik: e.target.value })}
                placeholder="16 digit NIK"
                className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                No. Kartu Keluarga (NKK)
              </label>
              <input
                type="text"
                value={form.nkk}
                onChange={(e) => handleNkkChange(e.target.value)}
                placeholder="16 digit NKK keluarga"
                className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
          </div>

          {!editing ? (
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Kata Sandi Awal (min. 6 karakter)
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="Minimal 6 karakter"
                className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
          ) : (
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
              <div>
                <p className="font-medium text-slate-800">Keamanan Kata Sandi</p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {isSuperAdmin
                    ? 'Gunakan fitur Reset Sandi untuk mengganti kata sandi user atau wali murid yang lupa.'
                    : 'Penggantian kata sandi akun lain hanya dapat dilakukan oleh Super Admin.'}
                </p>
              </div>
              {isSuperAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    const target = editing;
                    setModalOpen(false);
                    openResetPasswordModal(target);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 font-medium text-amber-900 bg-amber-50 border border-amber-200 rounded-lg hover:bg-amber-100 whitespace-nowrap shrink-0"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  Reset Sandi
                </button>
              )}
            </div>
          )}

          {form.role === 'wali' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="block font-medium text-slate-700">
                  Anak Terhubung (Otomatis NKK & Tambah Lintas NKK)
                </label>
                <span className="text-[11px] font-mono text-slate-500">
                  {form.anakIds.length} terpilih
                </span>
              </div>
              <input
                type="text"
                value={childQuery}
                onChange={(e) => setChildQuery(e.target.value)}
                placeholder="Cari nama siswa atau NKK untuk tambah lintas NKK..."
                className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-emerald-800"
              />
              <div className="max-h-40 overflow-y-auto border border-slate-200 rounded-lg divide-y divide-slate-100">
                {data.students
                  .filter((st) => {
                    const q = childQuery.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      st.nama.toLowerCase().includes(q) ||
                      st.kelas.toLowerCase().includes(q) ||
                      (st.nkk ?? '').includes(q)
                    );
                  })
                  .map((st) => {
                    const checked = form.anakIds.includes(st.id);
                    const waliCleanNkk = normalizeIdentityNumber(form.nkk);
                    const stCleanNkk = normalizeIdentityNumber(st.nkk);
                    const sameNkk = Boolean(waliCleanNkk && stCleanNkk && waliCleanNkk === stCleanNkk);
                    const crossNkk = Boolean(
                      checked && waliCleanNkk && stCleanNkk && waliCleanNkk !== stCleanNkk,
                    );
                    return (
                      <label
                        key={st.id}
                        className="flex items-center justify-between gap-2 px-3 py-2 cursor-pointer hover:bg-slate-50"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleChild(st.id)}
                            className="accent-emerald-800"
                          />
                          <span className="font-medium text-slate-900 truncate">{st.nama}</span>
                          <span className="text-slate-400">·</span>
                          <span className="text-slate-500 shrink-0">{st.kelas}</span>
                        </div>
                        {sameNkk ? (
                          <span className="text-[10px] font-medium text-emerald-800 shrink-0">
                            Sesuai NKK
                          </span>
                        ) : crossNkk ? (
                          <span className="text-[10px] font-medium text-amber-800 shrink-0">
                            Lintas NKK
                          </span>
                        ) : st.nkk ? (
                          <span className="font-mono text-[10px] text-slate-400 shrink-0">
                            {st.nkk.slice(-6)}
                          </span>
                        ) : null}
                      </label>
                    );
                  })}
              </div>
            </div>
          )}

          {formError && (
            <div className="px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {formError}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submittingUser}
              className="px-4 py-2 font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950 disabled:opacity-60"
            >
              {submittingUser
                ? 'Menyimpan...'
                : editing
                  ? 'Simpan Perubahan'
                  : 'Buat Akun'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Reset Kata Sandi Khusus Super Admin */}
      <Modal
        open={Boolean(resetPassTarget)}
        onClose={() => setResetPassTarget(null)}
        title="Reset Kata Sandi Pengguna (Super Admin)"
        subtitle="Tetapkan kata sandi baru bagi user atau Wali Murid yang lupa kata sandi."
        size="sm"
      >
        {resetPassTarget && (
          <form onSubmit={handleResetPasswordSubmit} className="space-y-4 text-xs">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold text-slate-900">{resetPassTarget.nama}</p>
                <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-900 font-medium text-[10px]">
                  {ROLE_META[resetPassTarget.role].label}
                </span>
              </div>
              <p className="text-slate-600">{resetPassTarget.email}</p>
              {(resetPassTarget.nik || resetPassTarget.nkk) && (
                <p className="font-mono text-[11px] text-slate-500">
                  {resetPassTarget.nik ? `NIK ${resetPassTarget.nik}` : ''}
                  {resetPassTarget.nik && resetPassTarget.nkk ? ' · ' : ''}
                  {resetPassTarget.nkk ? `NKK ${resetPassTarget.nkk}` : ''}
                </p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="block font-medium text-slate-700">
                  Kata Sandi Baru (min. 6 karakter)
                </label>
                <button
                  type="button"
                  onClick={generateRandomPassword}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-900 hover:underline"
                >
                  <RefreshCw className="w-3 h-3" />
                  Buat Sandi Acak
                </button>
              </div>
              <div className="relative">
                <input
                  type={resetShowPass ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={resetNewPass}
                  onChange={(e) => setResetNewPass(e.target.value)}
                  placeholder="Masukkan kata sandi baru"
                  className="w-full pl-3 pr-9 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                />
                <button
                  type="button"
                  onClick={() => setResetShowPass((v) => !v)}
                  aria-label={resetShowPass ? 'Sembunyikan sandi' : 'Lihat sandi'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  {resetShowPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Konfirmasi Kata Sandi Baru
              </label>
              <input
                type={resetShowPass ? 'text' : 'password'}
                required
                minLength={6}
                value={resetConfirmPass}
                onChange={(e) => setResetConfirmPass(e.target.value)}
                placeholder="Ulangi kata sandi baru"
                className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>

            <label className="flex items-start gap-2 cursor-pointer text-slate-700">
              <input
                type="checkbox"
                checked={resetRequireChange}
                onChange={(e) => setResetRequireChange(e.target.checked)}
                className="mt-0.5 accent-emerald-800"
              />
              <span>
                Tampilkan pengingat ganti kata sandi sendiri saat pengguna masuk berikutnya.
              </span>
            </label>

            {resetPassError && (
              <div className="px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-red-700">
                {resetPassError}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <button
                type="button"
                disabled={resetNewPass.trim().length < 6}
                onClick={handleCopyCredentials}
                className="inline-flex items-center gap-1.5 px-3 py-2 font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 disabled:opacity-45"
              >
                <Copy className="w-3.5 h-3.5" />
                Salin Info Login
              </button>
              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={() => setResetPassTarget(null)}
                  className="px-4 py-2 font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submittingResetPass}
                  className="inline-flex items-center gap-1.5 px-4 py-2 font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950 disabled:opacity-60"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  {submittingResetPass ? 'Menyimpan...' : 'Simpan Reset Sandi'}
                </button>
              </div>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && deleteUser(deleting.id)}
        title="Hapus Akun Pengguna?"
        description={`Akun "${deleting?.nama}" tidak akan bisa masuk lagi ke sistem.`}
        confirmLabel="Hapus Akun"
      />

      <Modal
        open={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        title="Import User dari Excel"
        size="sm"
      >
        <div className="space-y-4 text-xs">
          <p className="text-slate-600">
            Upload file Excel dengan format yang sesuai.
          </p>
          <button
            onClick={downloadTemplate}
            className="text-emerald-900 font-medium hover:underline"
          >
            Download Template Excel
          </button>
          <input
            type="file"
            accept=".xlsx"
            onChange={handleImport}
            className="block w-full text-sm text-slate-500 file:mr-4 file:py-2 file:px-4 file:border-0 file:text-sm file:font-semibold file:bg-emerald-50 file:text-emerald-700 hover:file:bg-emerald-100"
          />
        </div>
      </Modal>

      <ConfirmDialog
        open={resetMenusOpen}
        onClose={() => setResetMenusOpen(false)}
        onConfirm={() => resetRoleMenus()}
        title="Kembalikan Akses Menu ke Default?"
        description="Seluruh pengaturan visibilitas menu untuk semua peran akan dikembalikan ke rekomendasi awal."
        confirmLabel="Ya, Kembalikan"
      />
    </div>
  );
};
