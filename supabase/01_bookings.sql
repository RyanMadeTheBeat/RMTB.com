-- Ryan Made The Beat: step 1, admin access and studio bookings.
-- Paste everything into Supabase > SQL Editor and run it once.

create table public.admins (user_id uuid primary key references auth.users(id) on delete cascade);

create function public.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.admins where user_id = auth.uid()) $$;

create table public.weekly_slots (
  weekday smallint not null check (weekday between 0 and 6), -- 0 = Sunday
  start_time time not null,
  primary key (weekday, start_time)
);

create table public.blocked_slots (
  id bigint generated always as identity primary key,
  day date not null,
  start_time time -- empty = the whole day
);

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  day date not null,
  start_time time not null,
  name text not null check (char_length(name) between 1 and 80),
  email text not null check (char_length(email) <= 200 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone text check (char_length(phone) <= 30),
  project_type text not null check (char_length(project_type) <= 40),
  social text check (char_length(social) <= 200),
  budget text check (char_length(budget) <= 60),
  message text not null check (char_length(message) between 1 and 1200),
  needs_call boolean not null default false,
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'declined', 'cancelled')),
  created_at timestamptz not null default now()
);
-- Two people can never hold the same time.
create unique index bookings_one_per_slot on public.bookings (day, start_time) where status in ('pending', 'confirmed');

insert into public.weekly_slots (weekday, start_time)
select d, t::time from generate_series(1, 6) d, unnest(array['10:00', '12:00', '14:00', '16:00']) t;

-- The public calendar sees taken times only, never who booked them.
create function public.taken_slots(from_day date, to_day date)
returns table (day date, start_time time)
language sql stable security definer set search_path = ''
as $$
  select b.day, b.start_time from public.bookings b
  where b.status in ('pending', 'confirmed') and b.day between from_day and to_day
  union
  select b.day, b.start_time from public.blocked_slots b where b.day between from_day and to_day
$$;

-- Returns true when the customer must call to confirm (booked the evening before).
create function public.request_booking(
  p_day date, p_time time, p_name text, p_email text, p_project_type text, p_message text,
  p_phone text default null, p_social text default null, p_budget text default null
) returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  local_now timestamp := now() at time zone 'Europe/Stockholm';
  must_call boolean := p_day = local_now::date + 1 and local_now::time >= time '18:00';
begin
  if p_day <= local_now::date or p_day > local_now::date + 210 then raise exception 'day_not_available'; end if;
  if not exists (select 1 from public.weekly_slots w where w.weekday = extract(dow from p_day) and w.start_time = p_time)
    or exists (select 1 from public.blocked_slots b where b.day = p_day and (b.start_time is null or b.start_time = p_time))
  then raise exception 'time_not_available'; end if;
  if must_call and coalesce(trim(p_phone), '') = '' then raise exception 'phone_required'; end if;
  if (select count(*) from public.bookings b where lower(b.email) = lower(trim(p_email)) and b.status = 'pending') >= 3
    or (select count(*) from public.bookings b where b.created_at > now() - interval '1 hour') >= 20
  then raise exception 'too_many_requests'; end if;
  insert into public.bookings (user_id, day, start_time, name, email, phone, project_type, social, budget, message, needs_call)
  values (auth.uid(), p_day, p_time, trim(p_name), trim(p_email), nullif(trim(p_phone), ''), p_project_type,
          nullif(trim(p_social), ''), nullif(trim(p_budget), ''), trim(p_message), must_call);
  return must_call;
exception when unique_violation then raise exception 'time_not_available';
end $$;

alter table public.admins enable row level security;
alter table public.weekly_slots enable row level security;
alter table public.blocked_slots enable row level security;
alter table public.bookings enable row level security;

create policy "anyone reads weekly times" on public.weekly_slots for select using (true);
create policy "admin edits weekly times" on public.weekly_slots for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin edits blocked times" on public.blocked_slots for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin manages bookings" on public.bookings for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "customers read their own bookings" on public.bookings for select to authenticated using (user_id = auth.uid());

revoke all on public.admins, public.weekly_slots, public.blocked_slots, public.bookings from anon, authenticated;
grant select on public.weekly_slots to anon, authenticated;
grant insert, update, delete on public.weekly_slots to authenticated;
grant select, insert, update, delete on public.blocked_slots, public.bookings to authenticated;
revoke execute on function public.is_admin(), public.taken_slots(date, date), public.request_booking(date, time, text, text, text, text, text, text, text) from public;
grant execute on function public.is_admin(), public.taken_slots(date, date), public.request_booking(date, time, text, text, text, text, text, text, text) to anon, authenticated;

-- Live updates in the Studio and the app.
alter publication supabase_realtime add table public.bookings;
