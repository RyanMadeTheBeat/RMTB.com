-- Whose beat it is, so Ryan and Kenny each have a library of their own. Every beat already in the store is Ryan's.
alter table public.beats add column producer text not null default 'ryan' check (producer in ('ryan', 'kenny'));
