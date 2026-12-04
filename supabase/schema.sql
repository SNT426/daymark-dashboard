begin;
-- Provision the sole owner in the SQL editor. Browser roles cannot change it.
create table if not exists public.dashboard_owner (
  singleton boolean primary key default true check (singleton),
  seed jsonb check (jsonb_typeof(seed) = 'object'),
  user_id uuid not null unique references auth.users(id) on delete cascade
);
create table if not exists public.dashboard_state (
  owner_id uuid primary key references public.dashboard_owner(user_id) on delete cascade,
  revision integer not null check (revision > 0),
  data jsonb not null check (jsonb_typeof(data) = 'object')
);
alter table public.dashboard_owner enable row level security;
alter table public.dashboard_state enable row level security;
revoke all on public.dashboard_owner, public.dashboard_state from public, anon, authenticated;
grant select on public.dashboard_owner to authenticated;
drop policy if exists read_own_seed on public.dashboard_owner;
create policy read_own_seed on public.dashboard_owner for select to authenticated
  using (user_id = (select auth.uid()));
grant select, insert, update on public.dashboard_state to authenticated;
drop policy if exists owner_access on public.dashboard_state;
create policy owner_access on public.dashboard_state for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
commit;
