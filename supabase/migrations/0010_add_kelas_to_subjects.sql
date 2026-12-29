-- Migrasi: Tambahkan kolom kelas ke tabel subjects
-- Tanggal: 2026-12-27
-- Deskripsi: Menambahkan kolom kelas (text) untuk menyimpan informasi kelas pelajaran

-- 1. Tambahkan kolom kelas ke tabel subjects
ALTER TABLE public.subjects
ADD COLUMN IF NOT EXISTS kelas TEXT;

-- 2. Pastikan RLS aktif pada tabel subjects
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;

-- 3. Policy SELECT: Pengguna dapat melihat kelas dari subjects yang mereka punya akses
CREATE POLICY "users can select subjects with kelas"
ON public.subjects
FOR SELECT
USING (true);

-- 4. Policy UPDATE: Pengguna dapat mengubah kelas pada subjects yang mereka miliki
CREATE POLICY "users can update subjects kelas"
ON public.subjects
FOR UPDATE
USING (true);

-- Catatan:
-- Untuk keamanan multitenancy yang lebih baik, sesuaikan kebijakan di atas
-- dengan logic kepemilikan (owner_id) sesuai kebutuhan aplikasi.