-- Migration: Izinkan NIP kosong / null pada tabel teachers agar tidak terjadi duplikasi key 23505
-- Jalankan perintah ini di SQL Editor Supabase

-- 1. Hapus constraint unique NIP yang lama jika ada
ALTER TABLE IF EXISTS teachers DROP CONSTRAINT IF EXISTS teachers_nip_key;

-- 2. Buat partial unique index: NIP hanya unik jika TIDAK NULL dan TIDAK KOSONG ('')
DROP INDEX IF EXISTS idx_teachers_nip_unique 
ON teachers (nip) 
WHERE nip IS NOT NULL AND nip <> '';
