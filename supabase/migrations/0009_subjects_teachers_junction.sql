-- 1. Buat tabel junction subjects_teachers untuk relasi many-to-many
CREATE TABLE IF NOT EXISTS public.subjects_teachers (
  subject_id uuid REFERENCES public.subjects(id) ON DELETE CASCADE,
  teacher_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  PRIMARY KEY (subject_id, teacher_id)
);

-- 2. Hapus kolom guru_id di tabel subjects jika tidak lagi digunakan
-- (Jika tabel subjects sudah ada, gunakan alter table)
ALTER TABLE IF EXISTS public.subjects DROP COLUMN IF EXISTS guru_id;

-- 3. Pastikan RLS diaktifkan
ALTER TABLE public.subjects_teachers ENABLE ROW LEVEL SECURITY;
