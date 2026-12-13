begin;
create table public.community_memories(
    id uuid primary key default gen_random_uuid(),
    owner uuid not null, title text not null, credit text not null, content text not null,
    created timestamptz not null default now(),
    status text not null default 'pending' check(status in ('pending','published','declined')),
    reviewer uuid
);
alter table public.community_memories enable row level security;
revoke all on public.community_memories from public,anon,authenticated;
grant select,insert,update on public.community_memories to service_role;

create function public.review_community_memory(p_id uuid,p_reviewer uuid,p_status text)
returns boolean language plpgsql security invoker set search_path='' as $$
declare m public.community_memories%rowtype;
begin
    if p_status not in ('published','declined') then return false; end if;
    update public.community_memories set status=p_status, reviewer=p_reviewer
    where id=p_id and status='pending' returning * into m;
    if not found then return false; end if;
    if p_status='published' then
        insert into public.cultural_stories(slug,title,content,summary,status,published_at,is_featured,source_urls)
        values('memory-'||m.id::text,m.title,m.content,'A memory shared by '||m.credit,'published',now(),false,'{}');
    end if;
    return true;
end; $$;
revoke all on function public.review_community_memory(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.review_community_memory(uuid,uuid,text) to service_role;
commit;
