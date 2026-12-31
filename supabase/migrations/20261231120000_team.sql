-- Puzzle Entertainment: own versions of the site, and the team chat.

-- Changes to the website stay in the person's own version until they choose to publish.
-- "base" is the public text the changes started from, so that publishing only touches what the person changed.
create table public.site_versions (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  page text not null check (char_length(page) <= 40),
  data jsonb not null,
  base jsonb not null default '{}',
  updated_at timestamptz not null default now(),
  primary key (user_id, page)
);
create table public.team_members (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 40)
);
-- No recipient means the whole team.
create table public.team_messages (
  id uuid primary key default gen_random_uuid(),
  sender uuid not null default auth.uid() references public.team_members(user_id) on delete cascade,
  recipient uuid references public.team_members(user_id) on delete cascade check (recipient <> sender),
  body text not null check (char_length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index team_messages_newest on public.team_messages (created_at desc);

alter table public.site_versions enable row level security;
alter table public.team_members enable row level security;
alter table public.team_messages enable row level security;

create policy "each person uses their own version" on public.site_versions for all to authenticated
  using (user_id = (select auth.uid()) and (select public.is_admin())) with check (user_id = (select auth.uid()) and (select public.is_admin()));

create policy "team sees the team" on public.team_members for select to authenticated using ((select public.is_admin()));
create policy "each person adds their own name" on public.team_members for insert to authenticated with check (user_id = (select auth.uid()) and (select public.is_admin()));
create policy "each person changes their own name" on public.team_members for update to authenticated
  using (user_id = (select auth.uid()) and (select public.is_admin())) with check (user_id = (select auth.uid()) and (select public.is_admin()));

create policy "team chat, and private messages only for the two" on public.team_messages for select to authenticated
  using ((select public.is_admin()) and (recipient is null or (select auth.uid()) in (sender, recipient)));
create policy "each person writes as themselves" on public.team_messages for insert to authenticated
  with check (sender = (select auth.uid()) and (select public.is_admin()));
create policy "each person removes their own messages" on public.team_messages for delete to authenticated
  using (sender = (select auth.uid()) and (select public.is_admin()));

revoke all on public.site_versions, public.team_members, public.team_messages from anon, authenticated;
grant select, insert, update, delete on public.site_versions to authenticated;
grant select, insert, update on public.team_members to authenticated;
grant select, delete on public.team_messages to authenticated;
grant insert (recipient, body) on public.team_messages to authenticated;

-- New messages show up at once.
alter publication supabase_realtime add table public.team_messages;
