-- Ryan Made The Beat: requests to buy beats, sent from the cart.
create table public.beat_requests (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  email text not null check (char_length(email) <= 200 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone text check (char_length(phone) <= 30),
  message text check (char_length(message) <= 1200),
  items jsonb not null, -- [{"id","title","license","price"}], prices as they were when the request was sent
  total integer not null,
  status text not null default 'new' check (status in ('new', 'answered', 'done')),
  created_at timestamptz not null default now()
);

-- Titles and prices are looked up here, so nobody can send in a price of their own.
create function public.request_beats(p_items jsonb, p_name text, p_email text, p_phone text default null, p_message text default null)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  extra integer := coalesce((select (s.data->>'extra')::integer from public.site_content s where s.page = 'licenses'), 2750);
  picked jsonb;
  amount integer;
begin
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 50 then raise exception 'no_beats'; end if;
  select jsonb_agg(jsonb_build_object('id', b.id, 'title', b.title, 'license', w.license, 'price', b.price + case when w.license = 'Exclusive' then extra else 0 end)),
         sum(b.price + case when w.license = 'Exclusive' then extra else 0 end)
    into picked, amount
    from (select distinct on (i->>'id') i->>'id' as id, case when i->>'license' = 'Exclusive' then 'Exclusive' else 'Commercial' end as license
          from jsonb_array_elements(p_items) i order by i->>'id') w
    join public.beats b on b.id = w.id and b.status = 'live';
  if picked is null then raise exception 'no_beats'; end if;
  if (select count(*) from public.beat_requests r where lower(r.email) = lower(trim(p_email)) and r.status = 'new') >= 5
    or (select count(*) from public.beat_requests r where r.created_at > now() - interval '1 hour') >= 30
  then raise exception 'too_many_requests'; end if;
  insert into public.beat_requests (name, email, phone, message, items, total)
  values (trim(p_name), trim(p_email), nullif(trim(p_phone), ''), nullif(trim(p_message), ''), picked, amount);
end $$;

alter table public.beat_requests enable row level security;
create policy "admin manages beat requests" on public.beat_requests for all to authenticated using (public.is_admin()) with check (public.is_admin());
revoke all on public.beat_requests from anon, authenticated;
grant select, update, delete on public.beat_requests to authenticated;
revoke execute on function public.request_beats(jsonb, text, text, text, text) from public;
grant execute on function public.request_beats(jsonb, text, text, text, text) to anon, authenticated;
