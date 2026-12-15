-- La identidad que inició una reautorización viaja en el estado de un solo uso.
alter table public.instagram_oauth_states
  add column if not exists target_account_id uuid references public.instagram_accounts(id) on delete cascade;

-- Las columnas históricas no permiten NULL. Guarda qué valores no facilitó Meta
-- sin atribuir una precisión retroactiva a sincronizaciones anteriores.
alter table public.media_metrics
  add column if not exists unavailable_metrics text[],
  add column if not exists metrics_synced_at timestamptz;

create or replace function public.manage_instagram_account(owner_id uuid, target uuid, operation text)
returns uuid language plpgsql set search_path = '' as $$
begin
  perform 1 from public.instagram_accounts a
    where a.id = target and a.user_id = owner_id
      and lower(a.username) <> 'retorika_academy'
      and not exists (select from public.demo_instagram_bindings b
        where b.internal_user_id = owner_id and b.instagram_account_id = a.instagram_user_id)
    for update;
  if not found then raise exception 'Cuenta no disponible'; end if;
  if operation = 'unlink' then
    delete from public.instagram_connection_tokens where account_id = target;
    update public.instagram_accounts set connection_status = 'pending', updated_at = now() where id = target;
    delete from public.instagram_oauth_states where target_account_id = target;
  elsif operation = 'delete' then
    delete from public.instagram_accounts where id = target;
  else
    raise exception 'Acción desconocida';
  end if;
  return target;
end $$;
revoke all on function public.manage_instagram_account(uuid,uuid,text) from public, anon, authenticated;
grant execute on function public.manage_instagram_account(uuid,uuid,text) to service_role;
