-- Migration: Tambah tabel time_slots untuk pengaturan jam pelajaran dinamis
-- Dijalankan di Supabase SQL Editor

create table if not exists time_slots (
  id uuid primary key default gen_random_uuid(),
  "jam_ke" integer not null,
  mulai time not null,
  selesai time not null,
  label text not null,
  is_break boolean default false,
  "program_id" text default 'semua', -- 'semua' atau 'formal', 'pesantren', 'tahfidz', 'sepak_bola'
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

-- Index untuk pencarian cepat
create index if not exists idx_time_slots_jam_ke on time_slots("jam_ke");
create index if not exists idx_time_slots_program on time_slots("program_id");

-- Trigger untuk updated_at
create or replace function update_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists update_time_slots_updated_at on time_slots;
create trigger update_time_slots_updated_at
before update on time_slots
for each row
execute function update_updated_at();

-- Seed data jam pelajaran default (9 jam pelajaran + 2 istirahat)
insert into time_slots ("jam_ke", mulai, selesai, label, is_break, "program_id") values
  (1, '07:15', '07:55', 'Jam 1', false, 'semua'),
  (2, '07:55', '08:35', 'Jam 2', false, 'semua'),
  (3, '08:35', '09:15', 'Jam 3', false, 'semua'),
  (4, '09:35', '10:15', 'Jam 4', false, 'semua'),
  (5, '10:15', '10:55', 'Jam 5', false, 'semua'),
  (5_5, '10:55', '11:15', 'Istirahat 1', true, 'semua'),
  (6, '11:15', '11:55', 'Jam 6', false, 'semua'),
  (7, '11:55', '12:35', 'Jam 7', false, 'semua'),
  (8, '12:35', '13:15', 'Jam 8', false, 'semua'),
  (9, '13:15', '13:55', 'Jam 9', false, 'semua');

-- Pollicikan RLS jika diperlukan
-- alter table time_slots enable row level security;