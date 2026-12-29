-- 0005: Fix user trigger function (idempotent, safe upsert)
-- Fungsi trigger yang aman untuk membuat profil user dari auth.users

-- Drop trigger lama jika ada
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

-- Drop fungsi lama jika ada (bisa versi lama tanpa idempotent)
DROP FUNCTION IF EXISTS public.handle_new_user();

-- Fungsi trigger yang idempoten dengan ON CONFLICT DO UPDATE
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- INSERT dengan ON CONFLICT DO UPDATE untuk idempotensi
  -- Ini memastikan trigger bisa dijalankan berulang tanpa error
  INSERT INTO public.profiles (
    id,
    nama,
    email,
    role,
    telepon,
    nik,
    nkk,
    aktif,
    keterangan,
    must_change_password
  ) VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'nama', ''),
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'role', 'operator'),
    COALESCE(NEW.raw_user_meta_data->>'telepon', ''),
    NULL,
    NULL,
    TRUE,
    NULL,
    COALESCE((NEW.raw_user_meta_data->>'must_change_password')::boolean, FALSE)
  )
  ON CONFLICT (id) 
  DO UPDATE SET
    nama = excluded.nama,
    email = excluded.email,
    role = excluded.role,
    telepon = excluded.telepon,
    aktif = excluded.aktif,
    keterangan = excluded.keterangan,
    must_change_password = excluded.must_change_password;
  
  RETURN NEW;
END;
$$;

-- Buat ulang trigger pada auth.users
-- Menggunakan SECURITY DEFINER untuk akses yang benar
-- dan NEW.uid sebagai id user yang baru
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_new_user();