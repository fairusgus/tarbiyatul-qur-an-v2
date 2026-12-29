import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  HelpCircle,
  Loader2,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  User,
  UserPlus,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { supabase } from '../lib/supabase';

const HERO_IMG = '/src/assets/images/pesantren_campus_hero_1797869811814.jpg';

// Validasi NIK 16 digit
const validateNik = (nik: string): boolean => {
  return /^\d{16}$/.test(nik);
};

export const LoginScreen: React.FC<{ onOpenPpdb?: (slug: string) => void }> = ({
  onOpenPpdb,
}) => {
  const {
    data,
    supabaseReady,
    hasExistingUsers,
    loginWithEmail,
    registerFirstAdmin,
  } = useApp();

  const activePpdbPages = data.ppdbPages.filter((p) => p.aktif);

  // State Login Reguler
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  // State Bootstrap Super Admin Pertama (hanya jika DB belum punya user sama sekali)
  const [setupMode, setSetupMode] = useState(true);
  const [adminNama, setAdminNama] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminTelepon, setAdminTelepon] = useState('');
  const [adminNik, setAdminNik] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminConfirmPassword, setAdminConfirmPassword] = useState('');
  const [verificationSent, setVerificationSent] = useState(false);

  // State Registrasi Wali Murid
  const [waliNama, setWaliNama] = useState('');
  const [waliNik, setWaliNik] = useState('');
  const [waliTelepon, setWaliTelepon] = useState('');
  const [waliRegisterSuccess, setWaliRegisterSuccess] = useState(false);

  const showBootstrapSetup = supabaseReady && hasExistingUsers === false && setupMode;

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      // Jika input adalah 16 digit, anggap itu NIK Wali
      const finalIdentifier = validateNik(identifier)
        ? `${identifier}@wali.id`
        : identifier;

      const result = await loginWithEmail(finalIdentifier, password);
      if (!result.ok && result.error) {
        setError(result.error);
      } else if (result.ok) {
        // Jika tidak redirect otomatis via setActiveMenuState, force redirect di sini
        if (typeof window !== 'undefined') {
          window.location.assign('/');
        }
      }
    } catch (e) {
      setError('Terjadi kesalahan saat login.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleBootstrapSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (adminPassword.trim().length < 6) {
      setError('Kata sandi Super Admin minimal 6 karakter.');
      return;
    }
    if (adminPassword !== adminConfirmPassword) {
      setError('Konfirmasi kata sandi tidak cocok.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await registerFirstAdmin({
        nama: adminNama,
        email: adminEmail,
        password: adminPassword,
        telepon: adminTelepon,
        nik: adminNik.trim() || undefined,
      });
      if (!res.ok) {
        setError(res.error ?? 'Gagal membuat akun Super Admin pertama.');
        return;
      }
      if (res.needsEmailVerification) {
        setVerificationSent(true);
      }
    } catch (err: any) {
      setError(err.message ?? 'Gagal membuat akun.');
    } finally {
      setSubmitting(false);
    }
  };

  // Handler Register Wali Murid - NIK sebagai password awal
  const handleRegisterWali = async () => {
    setSubmitting(true);
    setError(null);

    if (!validateNik(waliNik)) {
      setError('NIK harus 16 digit angka.');
      setSubmitting(false);
      return;
    }

    try {
      const email = `${waliNik}@wali.id`;
      const { data: signUpData, error: signUpError } =
        await supabase.auth.signUp({
          email,
          password: waliNik,
        });

      if (signUpError) {
        setError(signUpError.message);
        setSubmitting(false);
        return;
      }

      // Buat profile wali di database
      if (signUpData.user) {
        await supabase.rpc('create_wali_profile', {
          p_user_id: signUpData.user.id,
          p_nama: waliNama,
          p_nik: waliNik,
          p_telepon: waliTelepon || null,
        });

        setWaliRegisterSuccess(true);
        setWaliNama('');
        setWaliNik('');
        setWaliTelepon('');
        // Redirect ke login
        setSetupMode(false);
      }
    } catch (err: any) {
      setError(err.message || 'Gagal mendaftar.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F7F6] flex flex-col lg:flex-row">
      {/* Left Visual Panel */}
      <div className="relative hidden lg:flex lg:w-[46%] xl:w-[48%] min-h-screen bg-emerald-950 overflow-hidden items-end">
        {!imgFailed ? (
          <img
            src={HERO_IMG}
            alt="Pelataran utama Pondok Pesantren dan Sekolah Al-Mizan"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-emerald-950 via-emerald-900 to-slate-900" />
        )}
        <div
          className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/40 to-emerald-950/20"
          aria-hidden="true"
        />
        <div className="relative z-10 p-10 xl:p-12 text-white max-w-xl">
          <div className="flex items-center gap-3 mb-4">
            <img
              src="/logo.png"
              alt="Logo Yayasan Tarbiyatul Quran Kepanjen"
              className="w-12 h-12 rounded-full object-contain shrink-0 drop-shadow-md bg-white/10 backdrop-blur-xs p-0.5 border border-white/20"
            />
            <div>
              <p className="text-sm font-bold text-white tracking-wide">
                Yayasan Tarbiyatul Quran
              </p>
              <p className="text-[11px] text-emerald-200/90 font-medium">
                Pondok Pesantren Tarbiyatul Quran · Kepanjen
              </p>
            </div>
          </div>
          <p className="text-xs font-medium text-emerald-200 tracking-wide mb-3">
            Sistem Terpadu Pendidikan & Kepesantrenan
          </p>
          <h1
            className="text-3xl xl:text-4xl font-semibold leading-tight tracking-tight"
            style={{ textWrap: 'balance' }}
          >
            Satu Portal untuk Pesantren, Sekolah Formal, Tahfidz, dan Akademi Sepak Bola
          </h1>
          <p className="mt-4 text-sm text-slate-200/90 leading-relaxed max-w-md">
            Kelola tagihan SPP otomatis lintas program, iuran opsional, perkembangan akademik
            dan hafalan Al-Qur’an, serta absensi kegiatan dengan kontrol hak akses berbasis peran.
          </p>
          <div className="mt-8 pt-6 border-t border-white/15 flex items-center gap-6 text-xs text-slate-200">
            <div>
              <p className="font-mono text-lg font-semibold text-white tabular-nums">4</p>
              <p className="text-slate-300 mt-0.5">Program Terintegrasi</p>
            </div>
            <div className="h-8 w-px bg-white/15" aria-hidden="true" />
            <div>
              <p className="font-mono text-lg font-semibold text-white tabular-nums">7</p>
              <p className="text-slate-300 mt-0.5">Peran Hak Akses</p>
            </div>
            <div className="h-8 w-px bg-white/15" aria-hidden="true" />
            <div>
              <p className="font-mono text-lg font-semibold text-white tabular-nums">Multi-Anak</p>
              <p className="text-slate-300 mt-0.5">Skema Wali Murid</p>
            </div>
          </div>
        </div>
      </div>

      {/* Right Authentication Panel */}
      <div className="flex-1 flex items-center justify-center px-4 py-8 sm:px-8 lg:px-12">
        <div className="w-full max-w-[460px]">
          <div className="mb-7">
            <div className="flex items-center gap-3">
              <img
                src="/logo.png"
                alt="Logo Yayasan Tarbiyatul Quran"
                className="w-12 h-12 rounded-full object-contain shrink-0 drop-shadow-xs bg-white p-0.5 border border-slate-100"
              />
              <div className="min-w-0">
                <span className="text-xl font-bold tracking-tight text-slate-900 block leading-tight">
                  Tarbiyatul Qur'an
                </span>
                <span className="text-xs text-emerald-800 font-medium block">
                  Yayasan Tarbiyatul Quran Kepanjen
                </span>
              </div>
            </div>
            <h2 className="mt-6 text-2xl font-semibold text-slate-900 tracking-tight">
              {showBootstrapSetup ? 'Setup Akun Super Admin Pertama' : 'Masuk ke Ruang Kerja'}
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              {showBootstrapSetup
                ? 'Database belum memiliki pengguna. Daftarkan akun Super Admin pertama untuk mulai mengelola sistem.'
                : 'Masuk menggunakan Email resmi atau NIK unik (khusus Wali Murid) yang terdaftar.'}
            </p>
          </div>

          {!supabaseReady && (
            <div className="mb-5 p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold">Konfigurasi Supabase Belum Terdeteksi</p>
                <p className="leading-relaxed">
                  Pastikan variabel <span className="font-mono">VITE_SUPABASE_URL</span> dan{' '}
                  <span className="font-mono">VITE_SUPABASE_ANON_KEY</span> sudah terisi pada
                  berkas <span className="font-mono">.env</span> dan migrasi SQL Supabase sudah dijalankan.
                </p>
              </div>
            </div>
          )}

          {verificationSent ? (
            <div className="p-5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 space-y-3">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-emerald-800 shrink-0" />
                <div className="space-y-1">
                  <p className="font-semibold text-sm">Akun Super Admin Berhasil Didaftarkan</p>
                  <p className="leading-relaxed">
                    Periksa kotak masuk email <strong>{adminEmail}</strong> untuk verifikasi tautan
                    dari Supabase Auth, lalu masuk menggunakan tombol di bawah.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setVerificationSent(false);
                  setSetupMode(false);
                  setIdentifier(adminEmail);
                }}
                className="w-full py-2 font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950"
              >
                Lanjut ke Halaman Login
              </button>
            </div>
          ) : showBootstrapSetup ? (
            <form onSubmit={handleBootstrapSubmit} className="space-y-3.5 text-xs">
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-950 flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-800 shrink-0 mt-0.5" />
                <p>
                  Akun pertama otomatis memperoleh peran <strong>Super Admin</strong> penuh dan dapat
                  menambahkan staf, guru, bendahara, serta wali murid lainnya.
                </p>
              </div>

              <div>
                <label htmlFor="admin-nama" className="block font-medium text-slate-700 mb-1">
                  Nama Lengkap *
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="admin-nama"
                    type="text"
                    required
                    value={adminNama}
                    onChange={(e) => setAdminNama(e.target.value)}
                    placeholder="Contoh: Ust. Ahmad Fauzi"
                    className="w-full pl-9 pr-3 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="admin-email" className="block font-medium text-slate-700 mb-1">
                    Email Login *
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="admin-email"
                      type="email"
                      required
                      value={adminEmail}
                      onChange={(e) => setAdminEmail(e.target.value)}
                      placeholder="admin@yayasan.sch.id"
                      className="w-full pl-9 pr-3 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="admin-tel" className="block font-medium text-slate-700 mb-1">
                    No. WhatsApp / Telepon
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="admin-tel"
                      type="text"
                      value={adminTelepon}
                      onChange={(e) => setAdminTelepon(e.target.value)}
                      placeholder="0812-xxxx-xxxx"
                      className="w-full pl-9 pr-3 py-2.5 text-sm font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label htmlFor="admin-nik" className="block font-medium text-slate-700 mb-1">
                  NIK (Opsional)
                </label>
                <input
                  id="admin-nik"
                  type="text"
                  value={adminNik}
                  onChange={(e) => setAdminNik(e.target.value)}
                  placeholder="16 digit NIK"
                  className="w-full px-3 py-2.5 text-sm font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="admin-pass" className="block font-medium text-slate-700 mb-1">
                    Kata Sandi (min. 6 karakter) *
                  </label>
                  <input
                    id="admin-pass"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="w-full px-3 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                  />
                </div>
                <div>
                  <label htmlFor="admin-pass2" className="block font-medium text-slate-700 mb-1">
                    Ulangi Kata Sandi *
                  </label>
                  <input
                    id="admin-pass2"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={adminConfirmPassword}
                    onChange={(e) => setAdminConfirmPassword(e.target.value)}
                    placeholder="Ulangi kata sandi"
                    className="w-full px-3 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showPassword}
                  onChange={(e) => setShowPassword(e.target.checked)}
                  className="accent-emerald-800"
                />
                Tampilkan kata sandi
              </label>

              {error && (
                <div className="px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950 disabled:opacity-60 transition-colors"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <ShieldCheck className="w-4 h-4" />
                )}
                {submitting ? 'Membuat Akun Super Admin...' : 'Daftarkan Super Admin Pertama'}
              </button>

              <div className="text-center pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setSetupMode(false);
                  }}
                  className="text-xs font-medium text-emerald-900 hover:underline"
                >
                  Sudah punya akun? Masuk di sini
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Email atau NIK (Khusus Wali Murid)
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-email"
                    type="text"
                    autoComplete="username"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    required
                    placeholder="Masukkan email atau 16 digit NIK Wali"
                    className="w-full pl-9 pr-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-800/20 focus:border-emerald-800 transition-colors"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Kata Sandi
                  </label>
                  <button
                    type="button"
                    onClick={() => setForgotOpen((v) => !v)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-900 hover:underline"
                  >
                    <HelpCircle className="w-3 h-3" />
                    Lupa kata sandi?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    placeholder="Masukkan kata sandi"
                    className="w-full pl-9 pr-10 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-800/20 focus:border-emerald-800 transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Sembunyikan sandi' : 'Lihat sandi'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {forgotOpen && (
                  <div className="mt-2 p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-950 leading-relaxed">
                    Jika Anda lupa kata sandi (staf maupun <strong>Wali Murid</strong>), silakan
                    hubungi <strong>Super Admin</strong> sekolah dengan menyebutkan Email atau NIK
                    terdaftar untuk mereset kata sandi akun Anda. Setelah masuk, Anda dapat langsung
                    mengganti kata sandi sendiri dari menu profil di pojok kiri bawah.
                  </div>
                )}
              </div>

              {error && (
                <div className="px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || !supabaseReady}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950 disabled:opacity-60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-800 focus-visible:ring-offset-2"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Memverifikasi...
                  </>
                ) : (
                  <>
                    Masuk
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>

              {supabaseReady && hasExistingUsers === false && !setupMode && (
                <div className="text-center pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setSetupMode(true);
                    }}
                    className="text-xs font-medium text-emerald-900 hover:underline"
                  >
                    Belum ada pengguna? Setup Super Admin Pertama
                  </button>
                </div>
              )}
            </form>
          )}

          {/* Portal PPDB Publik (Slug) */}
          {onOpenPpdb && activePpdbPages.length > 0 && (
            <div className="mt-7 pt-5 border-t border-slate-200 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-emerald-800" />
                  Pendaftaran Siswa Baru (PPDB Online)
                </h3>
                <span className="text-[11px] text-slate-500">Tanpa login</span>
              </div>
              <div className="space-y-1.5">
                {activePpdbPages.map((pg) => (
                  <button
                    key={pg.id}
                    type="button"
                    onClick={() => onOpenPpdb(pg.slug)}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2.5 text-left bg-white border border-slate-200 rounded-lg hover:border-emerald-700 hover:bg-emerald-50/40 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 truncate">
                        {pg.judul}
                      </p>
                      <p className="text-[11px] font-mono text-slate-500 truncate">
                        ?ppdb={pg.slug}
                      </p>
                    </div>
                    <ExternalLink className="w-3.5 h-3.5 text-emerald-800 shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
