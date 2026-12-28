-- Ryan Made The Beat: step 3, the beat library.
create table public.beats (
  id text primary key check (id ~ '^[a-z0-9-]{1,80}$'),
  status text not null default 'draft' check (status in ('draft', 'live')),
  position integer not null default 0,
  title text not null check (char_length(title) between 1 and 80),
  genre text not null check (char_length(genre) between 1 and 40),
  bpm integer not null check (bpm between 40 and 220),
  key text not null check (char_length(key) between 1 and 12),
  mood text not null default '' check (char_length(mood) <= 60),
  label text not null default '' check (char_length(label) <= 20),
  price integer not null check (price between 1 and 100000),
  featured boolean not null default false,
  -- Only the 30 second preview is stored. The full song never leaves the producer's computer.
  audio_url text check (audio_url ~ '^(previews/|https://kveggueubtzguhxsdwwz\.supabase\.co/storage/v1/object/public/media/)[A-Za-z0-9/._-]+$'),
  cover_url text check (cover_url ~ '^https://kveggueubtzguhxsdwwz\.supabase\.co/storage/v1/object/public/media/[A-Za-z0-9/._-]+$'),
  created_at timestamptz not null default now(),
  constraint live_beats_have_audio check (status = 'draft' or audio_url is not null)
);
alter table public.beats enable row level security;
create policy "anyone reads live beats" on public.beats for select using (status = 'live');
create policy "admin manages beats" on public.beats for all to authenticated using (public.is_admin()) with check (public.is_admin());
revoke all on public.beats from anon, authenticated;
grant select on public.beats to anon, authenticated;
grant insert, update, delete on public.beats to authenticated;

insert into public.beats (id, status, position, title, genre, bpm, key, label, price, featured, audio_url) values
  ('rmtb-1', 'live', 0, 'RMTB #1', 'Hip-hop', 92, 'Em', 'NEW', 299, true, 'previews/rmtb-1.mp3'),
  ('gta-beat-2', 'live', 1, 'GTA Beat #2', 'Hip-hop', 96, 'Dm', 'NEW', 299, true, 'previews/gta-beat-2.mp3');
