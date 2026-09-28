begin;

create table public.vault_snapshots (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  vault_id uuid not null,
  revision bigint not null check (revision between 1 and 9007199254740991),
  envelope bytea not null check (
    octet_length(envelope) between 152 and 16777368
    and substring(envelope from 1 for 8) = decode('5050564c54303032', 'hex')
  ),
  updated_at timestamptz not null default now()
);

alter table public.vault_snapshots enable row level security;
revoke all on public.vault_snapshots from public, anon, authenticated;
grant select on public.vault_snapshots to authenticated;
create policy owner_read on public.vault_snapshots for select to authenticated
  using (owner_id = (select auth.uid()));

create function public.commit_vault_snapshot(
  p_vault_id uuid,
  p_expected_revision bigint,
  p_envelope bytea
) returns bigint
language plpgsql security definer set search_path = ''
as $$
declare
  owner uuid := auth.uid();
  next_revision bigint;
begin
  if owner is null then
    raise sqlstate 'PT401' using message = 'Authentication required';
  end if;
  if p_vault_id is null or p_expected_revision is null
    or p_expected_revision < 0 or p_expected_revision >= 9007199254740991
    or p_envelope is null or octet_length(p_envelope) not between 152 and 16777368
    or substring(p_envelope from 1 for 8) <> decode('5050564c54303032', 'hex') then
    raise sqlstate 'PT400' using message = 'Invalid encrypted snapshot';
  end if;
  if p_expected_revision = 0 then
    insert into public.vault_snapshots (owner_id, vault_id, revision, envelope)
      values (owner, p_vault_id, 1, p_envelope)
      on conflict (owner_id) do nothing
      returning revision into next_revision;
  else
    update public.vault_snapshots
      set vault_id = p_vault_id, revision = revision + 1,
        envelope = p_envelope, updated_at = now()
      where owner_id = owner and revision = p_expected_revision
      returning revision into next_revision;
  end if;
  if next_revision is null then
    raise sqlstate 'PT409' using message = 'Snapshot revision conflict';
  end if;
  return next_revision;
end;
$$;

revoke all on function public.commit_vault_snapshot(uuid, bigint, bytea) from public, anon;
grant execute on function public.commit_vault_snapshot(uuid, bigint, bytea) to authenticated;

commit;
