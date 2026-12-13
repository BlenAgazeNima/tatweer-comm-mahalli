-- Read-only inventory. Review output in the Supabase SQL Editor.
select table_name, column_name, data_type
from information_schema.columns
where table_schema = 'public' and table_name in (
    'profiles', 'producers', 'producer_applications', 'products', 'product_variants',
    'categories', 'purchase_channels', 'saved_products', 'wishes', 'cultural_stories',
    'story_products', 'product_views', 'channel_clicks'
)
order by table_name, ordinal_position;

select tablename, rowsecurity
from pg_tables
where schemaname = 'public'
order by tablename;

select schemaname, tablename, policyname, roles, cmd, qual, with_check
from pg_policies
where schemaname in ('public', 'storage')
order by schemaname, tablename, policyname;

select routine.oid::regprocedure as routine,
       has_function_privilege('anon', routine.oid, 'execute') as anon_execute,
       has_function_privilege('authenticated', routine.oid, 'execute') as authenticated_execute
from pg_proc routine
join pg_namespace scope on scope.oid = routine.pronamespace
where scope.nspname = 'public'
and routine.proname in ('register_producer', 'review_producer_application',
                        'get_geographic_demand', 'get_category_demand');

select grantee, table_name, privilege_type
from information_schema.role_table_grants
where table_schema = 'public'
and grantee in ('anon', 'authenticated')
order by table_name, grantee, privilege_type;

select id, public, file_size_limit, allowed_mime_types
from storage.buckets where id = 'product-images';

