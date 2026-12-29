-- 0006: Update handle_new_user fungsi untuk menangkap semua kolom metadata
-- Kolom: nik, nkk, aktif, nama, role, telepon, must_change_password
-- Menggunakan idempotent upsert (ON CONFLICT DO UPDATE)

-- Drop trigger lama
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

-- Drop fungsi lama
DROP FUNCTION IF EXISTS public.handle_new_user();

-- Fungsi trigger dengan semua kolom metadata
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (
    id, nama, email, role, telepon, nik, nkk, aktif, must_change_password
  ) VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'nama', 'Pengguna'),
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'role', 'wali'),
    COALESCE(NEW.raw_user_meta_data->>'telepon', '-'),
    NEW.raw_user_meta_data->>'nik',
    NEW.raw_user_meta_data->>'nkk',
    COALESCE((NEW.raw_user_meta_data->>'aktif')::boolean, TRUE),
    COALESCE((NEW.raw_user_meta_data->>'must_change_password')::boolean, FALSE)
  )
  ON CONFLICT (id) DO UPDATE SET
    nama = EXCLUDED.nama,
    email = EXCLUDED.email,
    role = EXCLUDED.role,
    telepon = EXCLUDED.telepon,
    nik = EXCLUDED.nik,
    nkk = EXCLUDED.nkk,
    aktif = EXCLUDED.aktif,
    must_change_password = EXCLUDED.must_change_password;
    
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Buat ulang trigger
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_new_user();