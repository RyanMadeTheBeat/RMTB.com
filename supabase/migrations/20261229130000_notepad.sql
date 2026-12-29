-- Ryan Made The Beat: private notepad. Songs and bars, shared between the owner's own devices.
create table public.notepad (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id text not null check (id ~ '^[a-z0-9-]{1,40}$'),
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 400000),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
alter table public.notepad enable row level security;
-- Only the owner, and only their own rows. Visitors and customers with an account get nothing.
create policy "owner uses their own notepad" on public.notepad for all to authenticated
  using (user_id = (select auth.uid()) and (select public.is_admin())) with check (user_id = (select auth.uid()) and (select public.is_admin()));
revoke all on public.notepad from anon, authenticated;
grant select, insert, update on public.notepad to authenticated;
