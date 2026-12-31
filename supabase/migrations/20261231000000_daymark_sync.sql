-- Daymark cloud sync schema.
-- Run once in the Supabase SQL editor (Dashboard -> SQL Editor -> New query -> Run).

create table if not exists public.daymark_records (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  collection text not null check (collection in ('goals', 'tasks', 'habits', 'transactions', 'settings')),
  id text not null,
  data jsonb,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, collection, id)
);

create index if not exists daymark_records_user_updated_idx
  on public.daymark_records (user_id, updated_at);

create or replace function public.daymark_touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists daymark_records_touch_updated_at on public.daymark_records;
create trigger daymark_records_touch_updated_at
  before insert or update on public.daymark_records
  for each row execute function public.daymark_touch_updated_at();

alter table public.daymark_records enable row level security;

drop policy if exists "Users manage their own Daymark records" on public.daymark_records;
create policy "Users manage their own Daymark records"
  on public.daymark_records
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.daymark_records from anon;
grant select, insert, update, delete on public.daymark_records to authenticated;
