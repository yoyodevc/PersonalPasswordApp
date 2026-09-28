begin;
insert into auth.users(id) values ('20000000-0000-4000-8000-000000000001');
insert into auth.sessions(id,user_id) values ('20000000-0000-4000-8000-000000000011','20000000-0000-4000-8000-000000000001');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"20000000-0000-4000-8000-000000000001","session_id":"20000000-0000-4000-8000-000000000011","role":"authenticated","aal":"aal2"}', true);
select public.commit_vault_snapshot('20000000-0000-4000-8000-000000000002', 0, decode('5050564c54303032' || repeat('a5', 144), 'hex'));
do $$ begin
  if (select count(*) from public.vault_snapshots) <> 1 then raise exception 'AAL2 read denied'; end if;
end; $$;
select set_config('request.jwt.claims', '{"sub":"20000000-0000-4000-8000-000000000001","session_id":"20000000-0000-4000-8000-000000000011","role":"authenticated","aal":"aal1"}', true);
do $$ begin
  if exists(select 1 from public.vault_snapshots) then raise exception 'AAL1 read accepted'; end if;
  begin
    perform public.commit_vault_snapshot('20000000-0000-4000-8000-000000000002', 1, decode('5050564c54303032' || repeat('5a', 144), 'hex'));
    raise exception 'AAL1 write accepted';
  exception when sqlstate 'PT403' then null;
  end;
  begin
    perform vault_private.commit_vault_snapshot('20000000-0000-4000-8000-000000000002', 1, decode('5050564c54303032' || repeat('5a', 144), 'hex'));
    raise exception 'Private helper bypass accepted';
  exception when insufficient_privilege then null;
  end;
end; $$;
select set_config('request.jwt.claims', '{"sub":"20000000-0000-4000-8000-000000000001","session_id":"20000000-0000-4000-8000-000000000011","role":"authenticated","aal":"aal2"}', true);
do $$ begin
  if not exists(select 1 from public.vault_snapshots where revision = 1 and envelope = decode('5050564c54303032' || repeat('a5', 144), 'hex')) then raise exception 'Denied write changed snapshot'; end if;
end; $$;
reset role;
rollback;
select 'PASS: AAL2 sync permitted; AAL1 read/write and private helper bypass denied; stored snapshot preserved; fixtures rolled back' as result;
