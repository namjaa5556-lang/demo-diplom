-- Additive migration. Run once in the Supabase SQL Editor for this project.
begin;
create table if not exists public.crm_workspace (
  owner_uid uuid not null default auth.uid() references auth.users(id) on delete cascade,
  agent_id text not null,
  revision integer not null default 1 check (revision > 0),
  data jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 2000000),
  updated_at timestamptz not null default now(),
  primary key(owner_uid,agent_id)
);
alter table public.crm_workspace enable row level security;
drop policy if exists crm_workspace_own on public.crm_workspace;
create policy crm_workspace_own on public.crm_workspace for all to authenticated
  using (owner_uid=auth.uid()) with check (owner_uid=auth.uid());
revoke all on public.crm_workspace from anon, authenticated;
grant select,insert,update on public.crm_workspace to authenticated;

create table if not exists public.crm_offer_share (
  token uuid primary key default gen_random_uuid(),
  owner_uid uuid not null default auth.uid() references auth.users(id) on delete cascade,
  agent_id text not null,
  payload jsonb not null check (jsonb_typeof(payload)='object' and octet_length(payload::text)<=60000),
  expires_at timestamptz not null,
  revoked boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.crm_offer_share enable row level security;
drop policy if exists crm_offer_share_own on public.crm_offer_share;
create policy crm_offer_share_own on public.crm_offer_share for all to authenticated
  using (owner_uid=auth.uid()) with check (owner_uid=auth.uid());
revoke all on public.crm_offer_share from anon, authenticated;
grant select,insert on public.crm_offer_share to authenticated;
grant update(revoked) on public.crm_offer_share to authenticated;

create table if not exists public.crm_share_event (
  id bigint generated always as identity primary key,
  token uuid not null references public.crm_offer_share(token) on delete cascade,
  owner_uid uuid not null references auth.users(id) on delete cascade,
  agent_id text not null,
  listing_id text not null,
  kind text not null check (kind in ('favorite','view_request','offer_request')),
  request jsonb not null default '{}'::jsonb check (jsonb_typeof(request)='object' and octet_length(request::text)<=1000),
  created_at timestamptz not null default now(),
  processed_at timestamptz
);
create index if not exists crm_share_event_owner on public.crm_share_event(owner_uid,agent_id,created_at desc);
create index if not exists crm_share_event_rate on public.crm_share_event(token,created_at);
alter table public.crm_share_event enable row level security;
drop policy if exists crm_share_event_own on public.crm_share_event;
create policy crm_share_event_own on public.crm_share_event for all to authenticated
  using (owner_uid=auth.uid()) with check (owner_uid=auth.uid());
revoke all on public.crm_share_event from anon, authenticated;
grant select,update(processed_at) on public.crm_share_event to authenticated;

create or replace function public.crm_public_share(p_token uuid) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select payload || jsonb_build_object('expires_at',expires_at)
  from public.crm_offer_share
  where token=p_token and not revoked and expires_at>now()
$$;
revoke all on function public.crm_public_share(uuid) from public;
grant execute on function public.crm_public_share(uuid) to anon,authenticated;

create or replace function public.crm_public_share_event(p_token uuid,p_listing_id text,p_kind text,p_request jsonb default '{}'::jsonb)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare s public.crm_offer_share%rowtype; req jsonb;
begin
  select * into s from public.crm_offer_share where token=p_token and not revoked and expires_at>now() for update;
  if not found then raise exception 'Share unavailable'; end if;
  if p_kind is null or p_kind not in ('favorite','view_request','offer_request') or p_listing_id is null
    or not exists(select 1 from jsonb_array_elements(s.payload->'listings') as l where l->>'id'=p_listing_id)
    then raise exception 'Invalid request'; end if;
  if p_request is null or jsonb_typeof(p_request)<>'object' or octet_length(p_request::text)>1000 then raise exception 'Invalid data'; end if;
  if (select count(*) from public.crm_share_event where token=p_token and created_at>now()-interval '24 hours')>=50 then
    raise exception 'Request limit reached';
  end if;
  -- Store only documented fields, never contact information.
  req := jsonb_strip_nulls(jsonb_build_object('date',left(p_request->>'date',40),'amount',left(p_request->>'amount',24)));
  if exists(select 1 from public.crm_share_event where token=p_token and listing_id=p_listing_id and kind=p_kind and request=req and created_at>now()-interval '10 minutes') then return true; end if;
  insert into public.crm_share_event(token,owner_uid,agent_id,listing_id,kind,request)
    values(p_token,s.owner_uid,s.agent_id,p_listing_id,p_kind,req);
  return true;
end $$;
revoke all on function public.crm_public_share_event(uuid,text,text,jsonb) from public;
grant execute on function public.crm_public_share_event(uuid,text,text,jsonb) to anon,authenticated;
commit;
