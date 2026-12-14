begin;
grant update (personal_note, experience, discovered_on, festival_name, discovery_location, memory)
  on public.saved_products to authenticated;
alter table public.wishes add column if not exists recipient_id uuid references public.producers(id) on delete set null;
alter table public.wishes add column if not exists suggested_product_id uuid references public.products(id) on delete set null;
create index if not exists wishes_recipient_active on public.wishes(recipient_id,created_at desc) where status='active';
grant insert (recipient_id), select (recipient_id, suggested_product_id) on public.wishes to authenticated;
grant select, update (recipient_id, suggested_product_id) on public.wishes to service_role;
notify pgrst, 'reload schema';
commit;
