begin;
alter table public.saved_products
  add column if not exists experience text check (experience in ('online','festival','tried','purchased')),
  add column if not exists discovered_on date check (discovered_on <= (now() at time zone 'Asia/Dubai')::date),
  add column if not exists festival_name text check (length(festival_name) <= 160),
  add column if not exists discovery_location text check (length(discovery_location) <= 160),
  add column if not exists memory text check (length(memory) <= 5000);

alter table public.saved_products enable row level security;
drop policy if exists passport_owner_guard on public.saved_products;
create policy passport_owner_guard on public.saved_products as restrictive for all to anon, authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create table if not exists public.passport_covers (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text check (length(display_name) between 1 and 60)
);
alter table public.passport_covers enable row level security;
revoke all on public.passport_covers from public, anon, authenticated;
grant select, insert, update on public.passport_covers to authenticated;
drop policy if exists passport_cover_owner on public.passport_covers;
create policy passport_cover_owner on public.passport_covers for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
notify pgrst, 'reload schema';
commit;
