-- Ryan Made The Beat: step 2, website edits, news and images.
create table public.site_content (
  page text primary key check (char_length(page) <= 40),
  data jsonb not null default '{}',
  updated_at timestamptz not null default now()
);
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  status text not null default 'draft' check (status in ('draft', 'live')),
  published_on date not null default current_date,
  data jsonb not null
);
alter table public.site_content enable row level security;
alter table public.posts enable row level security;
create policy "anyone reads the site" on public.site_content for select using (true);
create policy "admin edits the site" on public.site_content for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "anyone reads live posts" on public.posts for select using (status = 'live');
create policy "admin manages posts" on public.posts for all to authenticated using (public.is_admin()) with check (public.is_admin());
revoke all on public.site_content, public.posts from anon, authenticated;
grant select on public.site_content, public.posts to anon, authenticated;
grant insert, update, delete on public.site_content, public.posts to authenticated;

insert into storage.buckets (id, name, public, file_size_limit) values ('media', 'media', true, 26214400);
create policy "admin reads media list" on storage.objects for select to authenticated using (bucket_id = 'media' and public.is_admin());
create policy "admin uploads media" on storage.objects for insert to authenticated with check (bucket_id = 'media' and public.is_admin());
create policy "admin replaces media" on storage.objects for update to authenticated using (bucket_id = 'media' and public.is_admin()) with check (bucket_id = 'media' and public.is_admin());
create policy "admin deletes media" on storage.objects for delete to authenticated using (bucket_id = 'media' and public.is_admin());
