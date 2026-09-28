begin;

create function vault_private.sync_session_active() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from auth.sessions
    where id::text = auth.jwt()->>'session_id' and user_id = auth.uid()
      and (not_after is null or not_after > now())
  );
$$;
revoke all on function vault_private.sync_session_active() from public, anon;
grant execute on function vault_private.sync_session_active() to authenticated;

create policy sync_requires_active_session on public.vault_snapshots as restrictive
  for select to authenticated using ((select vault_private.sync_session_active()));

create function public.assert_sync_session() returns void
language plpgsql security definer set search_path = ''
as $$ begin
  if not vault_private.sync_session_active() then
    raise sqlstate 'PT401' using message = 'Account session is no longer active';
  end if;
end; $$;
revoke all on function public.assert_sync_session() from public, anon;
grant execute on function public.assert_sync_session() to authenticated;

create or replace function public.commit_vault_snapshot(p_vault_id uuid, p_expected_revision bigint, p_envelope bytea)
returns bigint language plpgsql security definer set search_path = ''
as $$ begin
  perform public.assert_sync_session();
  if coalesce(auth.jwt()->>'aal', '') <> 'aal2' then
    raise sqlstate 'PT403' using message = 'Complete MFA before syncing';
  end if;
  return vault_private.commit_vault_snapshot(p_vault_id, p_expected_revision, p_envelope);
end; $$;

commit;
