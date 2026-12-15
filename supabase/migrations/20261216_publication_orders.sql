-- El contenido se mantiene en editorial_content. Aquí solo vive la autorización de una versión.
alter table public.editorial_content add column if not exists media_path text;
alter table public.editorial_content add constraint editorial_media_account
  check (media_path is null or (split_part(media_path,'/',1)=account_id::text and media_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}$'));

insert into storage.buckets(id,name,public,allowed_mime_types)
values ('editorial-files','editorial-files',false,array['image/jpeg','video/mp4','video/quicktime'])
on conflict (id) do nothing;
create policy "Editorial upload" on storage.objects for insert to authenticated
  with check (bucket_id='editorial-files' and exists (
    select from public.instagram_accounts a where a.user_id=auth.uid() and a.id::text=split_part(name,'/',1)));
create policy "Editorial preview" on storage.objects for select to authenticated
  using (bucket_id='editorial-files' and exists (
    select from public.instagram_accounts a where a.user_id=auth.uid() and a.id::text=split_part(name,'/',1)));

create table public.publication_orders (
  content_id uuid primary key references public.editorial_content(id) on delete cascade,
  account_id uuid not null references public.instagram_accounts(id) on delete cascade,
  authorized_by uuid not null references auth.users(id),
  authorized_at timestamptz not null default now(),
  due_at timestamptz not null,
  state text not null check (state in ('authorized','sending','review','failed','published')),
  started_at timestamptz,
  instagram_media_id text unique
);
create index orders_due on public.publication_orders(due_at) where state='authorized';
create table public.publication_worker (singleton boolean primary key check(singleton), last_run timestamptz not null);
alter table public.publication_worker enable row level security;
alter table public.publication_orders enable row level security;
revoke all on public.publication_orders, public.publication_worker from public, anon, authenticated;
grant select on public.publication_orders to authenticated;
grant all on public.publication_orders, public.publication_worker to service_role;
create policy "Read own publication status" on public.publication_orders for select to authenticated
 using (exists (select from public.instagram_accounts a where a.id=account_id and a.user_id=auth.uid()));

create function public.invalidate_publication() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  account uuid;
  item uuid;
begin
  if tg_table_name='editorial_content' then
    if tg_op='UPDATE' and new is not distinct from old then return new; end if;
    account := old.account_id;
    item := old.id;
    if tg_op='UPDATE' then
      if new.account_id <> account or new.id <> item then raise exception 'Identidad editorial inmutable'; end if;
      if new.media_kind is distinct from old.media_kind or new.drive_file_id is distinct from old.drive_file_id then
        new.media_path := null;
      end if;
      new.updated_at := clock_timestamp();
    end if;
  elsif tg_table_name='instagram_accounts' then
    if tg_op='UPDATE' and new.connection_status = 'connected' and new.instagram_user_id is not distinct from old.instagram_user_id then return new; end if;
    account := old.id;
  else
    if tg_op='INSERT' and (new.timezone='Europe/Madrid' or exists (
      select from public.content_editorial_settings where account_id=new.account_id
    )) then return new; end if;
    if tg_op='UPDATE' and new.timezone is not distinct from old.timezone then return new; end if;
    account := case when tg_op='INSERT' then new.account_id else old.account_id end;
  end if;
  perform from public.publication_orders
    where account_id=account and (item is null or content_id=item) for update;
  if exists (select from public.publication_orders
    where account_id=account and (item is null or content_id=item) and state in ('sending','review')) then raise exception 'Comprueba el envío antes de modificarlo'; end if;
  delete from public.publication_orders where account_id=account and (item is null or content_id=item)
    and state in ('authorized','failed');
  if tg_op='DELETE' then return old; end if;
  return new;
end $$;
create trigger publication_content_change before update or delete on public.editorial_content
  for each row execute function public.invalidate_publication();
create trigger publication_zone_change before insert or update or delete on public.content_editorial_settings
  for each row execute function public.invalidate_publication();
create trigger publication_account_change before update or delete on public.instagram_accounts
  for each row execute function public.invalidate_publication();

create function public.authorize_publication(owner_id uuid, account uuid, item uuid, version_at timestamptz, zone text)
returns uuid language plpgsql set search_path='' as $$
declare
  post public.editorial_content;
  local_due timestamp;
  due timestamptz;
begin
  perform from public.instagram_accounts where id=account and user_id=owner_id
    and auth_provider='facebook' and connection_status='connected' for update;
  if not found then raise exception 'Cuenta no disponible'; end if;
  if not exists (select from public.publication_worker where last_run > now()-interval '3 minutes') then
    raise exception 'Programador inactivo';
  end if;
  select * into strict post from public.editorial_content where id=item and account_id=account
    and status='scheduled' and media_path is not null and updated_at=version_at for update;
  if zone is distinct from coalesce((select timezone from public.content_editorial_settings where account_id=account for share),'Europe/Madrid')
    then raise exception 'Zona modificada'; end if;
  local_due := post.scheduled_date + post.scheduled_time;
  due := local_due at time zone zone;
  if due <= now() or due at time zone zone <> local_due or
    (due - interval '1 hour') at time zone zone = local_due or (due + interval '1 hour') at time zone zone = local_due
    then raise exception 'Horario pasado, inexistente o ambiguo'; end if;
  if not exists(select from public.instagram_connection_tokens where account_id=account and (expires_at is null or expires_at>due))
    then raise exception 'Renueva la autorización de Meta'; end if;
  insert into public.publication_orders(content_id,account_id,authorized_by,due_at,state)
    values (item,account,owner_id,due,'authorized')
    on conflict(content_id) do update set due_at=excluded.due_at, authorized_by=owner_id,
      authorized_at=now(), state='authorized', started_at=null
    where public.publication_orders.state='failed';
  if not found then raise exception 'Orden existente'; end if;
  return item;
end $$;

create function public.claim_publication() returns setof public.publication_orders
language plpgsql set search_path='' as $$
begin
  insert into public.publication_worker values(true,now()) on conflict(singleton) do update set last_run=now();
  update public.publication_orders set state='review' where state='sending' and started_at < now()-interval '10 minutes';
  update public.publication_orders set state='failed' where state='authorized' and due_at < now()-interval '10 minutes';
  return query
    with ready as (
      select o.content_id from public.publication_orders o join public.editorial_content c on c.id=o.content_id and c.account_id=o.account_id
      where o.state='authorized' and o.due_at<=now() and c.status='scheduled'
      order by o.due_at limit 1 for update of c,o skip locked
    )
    update public.publication_orders o set state='sending',started_at=now()
      from ready where ready.content_id=o.content_id returning o.*;
end $$;

create function public.complete_publication(item uuid, media text) returns void
language plpgsql set search_path='' as $$
begin
  update public.publication_orders set state='published', instagram_media_id=media
    where content_id=item and state='sending';
  if not found or media is null then raise exception 'Envío no confirmado'; end if;
  update public.editorial_content set status='published', published_at=now() where id=item;
end $$;
revoke all on function public.authorize_publication(uuid,uuid,uuid,timestamptz,text),
 public.claim_publication(), public.complete_publication(uuid,text) from public,anon,authenticated;
grant execute on function public.authorize_publication(uuid,uuid,uuid,timestamptz,text),
 public.claim_publication(), public.complete_publication(uuid,text) to service_role;
