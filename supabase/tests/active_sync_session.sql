begin;
insert into auth.users(id) values
  ('22000000-0000-4000-8000-000000000001'),
  ('22000000-0000-4000-8000-000000000002');
insert into auth.sessions(id,user_id) values
  ('22000000-0000-4000-8000-000000000011','22000000-0000-4000-8000-000000000001'),
  ('22000000-0000-4000-8000-000000000012','22000000-0000-4000-8000-000000000002');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"22000000-0000-4000-8000-000000000001","session_id":"22000000-0000-4000-8000-000000000011","aal":"aal2","role":"authenticated"}',true);
select public.assert_sync_session();
select public.commit_vault_snapshot('22000000-0000-4000-8000-000000000021',0,decode('5050564c54303032'||repeat('a5',144),'hex'));
do $$ begin
  if (select count(*) from public.vault_snapshots) <> 1 then raise exception 'Active session read denied'; end if;
end; $$;
select set_config('request.jwt.claims','{"sub":"22000000-0000-4000-8000-000000000001","session_id":"22000000-0000-4000-8000-000000000012","aal":"aal2","role":"authenticated"}',true);
do $$ begin
  begin perform public.assert_sync_session(); raise exception 'Cross-account session accepted';
  exception when sqlstate 'PT401' then null; end;
end; $$;
reset role;
delete from auth.sessions where id = '22000000-0000-4000-8000-000000000011';
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"22000000-0000-4000-8000-000000000001","session_id":"22000000-0000-4000-8000-000000000011","aal":"aal2","role":"authenticated"}',true);
do $$ begin
  if exists(select 1 from public.vault_snapshots) then raise exception 'Revoked session read accepted'; end if;
  begin
    perform public.commit_vault_snapshot('22000000-0000-4000-8000-000000000021',1,decode('5050564c54303032'||repeat('5a',144),'hex'));
    raise exception 'Revoked session write accepted';
  exception when sqlstate 'PT401' then null; end;
end; $$;
reset role;
do $$ begin
  if not exists(select 1 from public.vault_snapshots where revision = 1) then raise exception 'Revocation removed encrypted data'; end if;
end; $$;
rollback;
select 'PASS: active session allowed; cross-account and revoked sessions denied; encrypted vault preserved; fixtures rolled back' as result;
