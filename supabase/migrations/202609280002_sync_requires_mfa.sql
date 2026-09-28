begin;

create schema vault_private;
revoke all on schema vault_private from public, anon, authenticated;
alter function public.commit_vault_snapshot(uuid, bigint, bytea) set schema vault_private;
revoke all on function vault_private.commit_vault_snapshot(uuid, bigint, bytea) from public, anon, authenticated;

create policy sync_requires_mfa on public.vault_snapshots as restrictive
  for select to authenticated using ((select auth.jwt()->>'aal') = 'aal2');

create function public.commit_vault_snapshot(p_vault_id uuid, p_expected_revision bigint, p_envelope bytea)
returns bigint language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise sqlstate 'PT401' using message = 'Authentication required';
  end if;
  if coalesce(auth.jwt()->>'aal', '') <> 'aal2' then
    raise sqlstate 'PT403' using message = 'Complete MFA before syncing';
  end if;
  return vault_private.commit_vault_snapshot(p_vault_id, p_expected_revision, p_envelope);
end;
$$;

revoke all on function public.commit_vault_snapshot(uuid, bigint, bytea) from public, anon;
grant execute on function public.commit_vault_snapshot(uuid, bigint, bytea) to authenticated;

commit;
