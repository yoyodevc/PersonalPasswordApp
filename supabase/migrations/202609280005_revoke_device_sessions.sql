begin;

do $$ begin
  if not exists(select 1 from pg_catalog.pg_constraint
    where conrelid = 'auth.refresh_tokens'::regclass and confrelid = 'auth.sessions'::regclass
      and conname = 'refresh_tokens_session_id_fkey' and confdeltype = 'c') then
    raise exception 'Session refresh-token cascade is required';
  end if;
end; $$;

create function public.revoke_device_sessions(p_session_id uuid, p_others boolean, p_include_current boolean)
returns table(revoked_count integer, revoked_current boolean)
language plpgsql security definer set search_path = ''
as $$
declare
  caller_session uuid;
  epoch bigint := floor(extract(epoch from clock_timestamp()));
  methods jsonb := auth.jwt()->'amr';
begin
  perform public.assert_sync_session();
  select s.id into caller_session from auth.sessions s
    where s.id::text = auth.jwt()->>'session_id' and s.user_id = auth.uid() for update;
  if caller_session is null then raise sqlstate 'PT401' using message = 'Account session is no longer active'; end if;
  if coalesce(auth.jwt()->>'aal', '') <> 'aal2' or jsonb_typeof(methods) is distinct from 'array' then
    raise sqlstate 'PT403' using message = 'Reauthenticate before signing out devices';
  end if;
  if not exists(select 1 from jsonb_array_elements(methods) m
      where m->>'method' = 'password' and
        case when m->>'timestamp' ~ '^[0-9]{1,12}$' then (m->>'timestamp')::bigint else 0 end between epoch - 300 and epoch + 30)
    or not exists(select 1 from jsonb_array_elements(methods) m
      where m->>'method' = 'totp' and
        case when m->>'timestamp' ~ '^[0-9]{1,12}$' then (m->>'timestamp')::bigint else 0 end between epoch - 300 and epoch + 30) then
    raise sqlstate 'PT403' using message = 'Reauthenticate before signing out devices';
  end if;
  if p_others is null or p_include_current is null
    or (p_others and (p_session_id is not null or p_include_current))
    or (not p_others and p_session_id is null) then
    raise sqlstate 'PT400' using message = 'Invalid device selection';
  end if;
  if not p_others and not exists(select 1 from auth.sessions s where s.id = p_session_id and s.user_id = auth.uid()) then
    raise sqlstate 'PT404' using message = 'Selected session is unavailable';
  end if;
  delete from auth.sessions s where s.user_id = auth.uid() and
    ((p_others and s.id <> caller_session) or (not p_others and
      (s.id = p_session_id or (p_include_current and s.id = caller_session))));
  get diagnostics revoked_count = row_count;
  revoked_current := not exists(select 1 from auth.sessions s where s.id = caller_session and s.user_id = auth.uid());
  return next;
end; $$;
revoke all on function public.revoke_device_sessions(uuid, boolean, boolean) from public, anon;
grant execute on function public.revoke_device_sessions(uuid, boolean, boolean) to authenticated;

commit;
