begin;

insert into auth.users (id) values
  ('18a00000-0000-4000-8000-000000000001'),
  ('18b00000-0000-4000-8000-000000000002');
insert into auth.sessions(id,user_id) values
  ('18000000-0000-4000-8000-000000000011','18a00000-0000-4000-8000-000000000001'),
  ('18000000-0000-4000-8000-000000000012','18b00000-0000-4000-8000-000000000002');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"18a00000-0000-4000-8000-000000000001","session_id":"18000000-0000-4000-8000-000000000011","role":"authenticated","aal":"aal2"}', true);

do $$
declare
  envelope bytea := decode('5050564c54303032' || repeat('a5', 144), 'hex');
  revision bigint;
begin
  revision := public.commit_vault_snapshot('18000000-0000-4000-8000-000000000001', 0, envelope);
  if revision <> 1 or (select count(*) from public.vault_snapshots) <> 1 then
    raise exception 'Initial write/read failed';
  end if;
  revision := public.commit_vault_snapshot('18000000-0000-4000-8000-000000000001', 1, envelope);
  if revision <> 2 then raise exception 'Conditional update failed'; end if;
  begin
    perform public.commit_vault_snapshot('18000000-0000-4000-8000-000000000001', 1, envelope);
    raise exception 'Stale write accepted';
  exception when sqlstate 'PT409' then null;
  end;
  begin
    perform public.commit_vault_snapshot('18000000-0000-4000-8000-000000000001', 0, envelope);
    raise exception 'Existing snapshot overwritten';
  exception when sqlstate 'PT409' then null;
  end;
  if not exists (select 1 from public.vault_snapshots s where s.revision = 2 and s.envelope = decode('5050564c54303032' || repeat('a5', 144), 'hex')) then
    raise exception 'Conflict changed stored bytes';
  end if;
  begin
    perform public.commit_vault_snapshot('18000000-0000-4000-8000-000000000001', 2,
      decode('5050564c54303032' || repeat('a5', 16777361), 'hex'));
    raise exception 'Oversized snapshot accepted';
  exception when sqlstate 'PT400' then null;
  end;
  begin
    perform public.commit_vault_snapshot('18000000-0000-4000-8000-000000000001', 2, convert_to('plaintext fixture', 'UTF8'));
    raise exception 'Plaintext accepted';
  exception when sqlstate 'PT400' then null;
  end;
  begin
    update public.vault_snapshots set revision = 9;
    raise exception 'Direct write bypass accepted';
  exception when insufficient_privilege then null;
  end;
end;
$$;

select set_config('request.jwt.claims', '{"sub":"18b00000-0000-4000-8000-000000000002","session_id":"18000000-0000-4000-8000-000000000012","role":"authenticated","aal":"aal2"}', true);
do $$
begin
  if exists (select 1 from public.vault_snapshots) then raise exception 'Cross-account read accepted'; end if;
  begin
    perform public.commit_vault_snapshot('18000000-0000-4000-8000-000000000001', 2, decode('5050564c54303032' || repeat('a5', 144), 'hex'));
    raise exception 'Cross-account update accepted';
  exception when sqlstate 'PT409' then null;
  end;
  perform public.commit_vault_snapshot('18000000-0000-4000-8000-000000000002', 0, decode('5050564c54303032' || repeat('5a', 144), 'hex'));
  if (select count(*) from public.vault_snapshots) <> 1 then raise exception 'Owner isolation failed'; end if;
end;
$$;

select set_config('request.jwt.claims', '{}', true);
do $$
begin
  if exists (select 1 from public.vault_snapshots) then raise exception 'Missing identity read accepted'; end if;
  begin
    perform public.commit_vault_snapshot('18000000-0000-4000-8000-000000000001', 0, decode('5050564c54303032' || repeat('a5', 144), 'hex'));
    raise exception 'Missing identity write accepted';
  exception when sqlstate 'PT401' then null;
  end;
end;
$$;

set local role anon;
do $$
begin
  begin
    perform 1 from public.vault_snapshots;
    raise exception 'Anonymous read accepted';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.commit_vault_snapshot('18000000-0000-4000-8000-000000000001', 0, decode('5050564c54303032' || repeat('a5', 144), 'hex'));
    raise exception 'Anonymous write accepted';
  exception when insufficient_privilege then null;
  end;
end;
$$;

reset role;
rollback;
select 'PASS: owner isolation, anonymous/missing identity denial, conditional writes, conflict preservation, size/format bounds, direct-write denial; fixtures rolled back' as result;
