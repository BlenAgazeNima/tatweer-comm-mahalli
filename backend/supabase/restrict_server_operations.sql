-- Review in a staging Supabase project before running in production.
-- The included frontend routes all these writes through FastAPI.
begin;

revoke insert, update, delete, truncate on
    public.profiles, public.producers, public.producer_applications, public.products,
    public.product_variants, public.categories, public.purchase_channels,
    public.cultural_stories, public.story_products, public.product_views, public.channel_clicks
    from public, anon, authenticated;

-- Column grants can survive a table-level REVOKE. Protect role explicitly.
revoke insert (role), update (role) on public.profiles from public, anon, authenticated;

revoke select on public.producer_applications, public.product_views, public.channel_clicks
    from public, anon, authenticated;

do $$
declare
    function_name regprocedure;
begin
    for function_name in
        select p.oid::regprocedure
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public'
            and p.proname in ('register_producer', 'review_producer_application',
                              'get_geographic_demand', 'get_category_demand')
    loop
        execute format('revoke execute on function %s from public, anon, authenticated', function_name);
        execute format('grant execute on function %s to service_role', function_name);
    end loop;
end $$;

commit;

