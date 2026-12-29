-- 0004: School schedule & calendar system
-- Menyimpan jadwal jam pelajaran untuk tiap program

-- 1. Kalender Sekolah & hari libur (tanggal merah, hari besar)
CREATE TABLE IF NOT EXISTS public.school_calendar (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tanggal date NOT NULL UNIQUE,
  keterangan text NOT NULL,
  is_libur boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now()
);

-- 2. Slot Waktu / Jam Pelajaran (Jam 1, Jam 2, Istirahat, ...)
CREATE TABLE IF NOT EXISTS public.academic_slots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id text NOT NULL,
  jam_ke integer NOT NULL,
  nama_label text NOT NULL,
  jam_mulai time NOT NULL,
  jam_selesai time NOT NULL,
  is_istirahat boolean DEFAULT false,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT unique_program_slot UNIQUE (program_id, jam_ke)
);

-- 3. Jadwal Mata Pelajaran per hari
CREATE TABLE IF NOT EXISTS public.school_schedules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id text NOT NULL,
  hari text NOT NULL,
  slot_id uuid REFERENCES public.academic_slots(id) ON DELETE CASCADE,
  mata_pelajaran text NOT NULL,
  guru_id uuid ON DELETE SET NULL,
  created_at timestamp with time zone DEFAULT now()
);