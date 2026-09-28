begin;
insert into auth.users(id) values ('22050000-0000-4000-8000-000000000001'), ('22050000-0000-4000-8000-000000000002');
insert into auth.sessions(id,user_id) values
  ('22050000-0000-4000-8000-000000000011','22050000-0000-4000-8000-000000000001'),
  ('22050000-0000-4000-8000-000000000012','22050000-0000-4000-8000-000000000001'),
  ('22050000-0000-4000-8000-000000000013','22050000-0000-4000-8000-000000000001'),
  ('22050000-0000-4000-8000-000000000014','22050000-0000-4000-8000-000000000002');
insert into auth.refresh_tokens(user_id,token,revoked,session_id) values
  ('22050000-0000-4000-8000-000000000001','task22-rollback-current-token',false,'22050000-0000-4000-8000-000000000011'),
  ('22050000-0000-4000-8000-000000000001','task22-rollback-selected-token',false,'22050000-0000-4000-8000-000000000012'),
  ('22050000-0000-4000-8000-000000000001','task22-rollback-other-token',false,'22050000-0000-4000-8000-000000000013'),
  ('22050000-0000-4000-8000-000000000002','task22-rollback-foreign-token',false,'22050000-0000-4000-8000-000000000014');
set local role authenticated;
select set_config('request.jwt.claims',jsonb_build_object('sub','22050000-0000-4000-8000-000000000001','session_id','22050000-0000-4000-8000-000000000011','aal','aal2','role','authenticated','amr',jsonb_build_array(
  jsonb_build_object('method','password','timestamp',floor(extract(epoch from clock_timestamp()))),
  jsonb_build_object('method','totp','timestamp',floor(extract(epoch from clock_timestamp())))))::text,true);
select public.commit_vault_snapshot('22050000-0000-4000-8000-000000000021',0,decode('5050564c54303032'||repeat('a5',144),'hex'));
do $$
declare base jsonb := auth.jwt(); bad jsonb; epoch bigint := floor(extract(epoch from clock_timestamp())); result record;
begin
  for bad in select value from jsonb_array_elements(jsonb_build_array(
    'null'::jsonb, '{}'::jsonb,
    jsonb_build_array(jsonb_build_object('method','password','timestamp',epoch - 301),jsonb_build_object('method','totp','timestamp',epoch)),
    jsonb_build_array(jsonb_build_object('method','password','timestamp',epoch),jsonb_build_object('method','totp','timestamp',epoch - 301)),
    jsonb_build_array(jsonb_build_object('method','token_refresh','timestamp',epoch),jsonb_build_object('method','totp','timestamp',epoch)),
    jsonb_build_array(jsonb_build_object('method','password','timestamp',epoch + 600),jsonb_build_object('method','totp','timestamp',epoch)),
    jsonb_build_array(jsonb_build_object('method','password','timestamp','invalid'),jsonb_build_object('method','totp','timestamp',epoch))
  )) loop
    perform set_config('request.jwt.claims',(base || jsonb_build_object('amr',bad))::text,true);
    begin perform public.revoke_device_sessions('22050000-0000-4000-8000-000000000012',false,false); raise exception 'Invalid reauthentication accepted'; exception when sqlstate 'PT403' then null; end;
  end loop;
  perform set_config('request.jwt.claims',(base || '{"aal":"aal1"}'::jsonb)::text,true);
  begin perform public.revoke_device_sessions('22050000-0000-4000-8000-000000000012',false,false); raise exception 'AAL1 revocation accepted'; exception when sqlstate 'PT403' then null; end;
  perform set_config('request.jwt.claims',base::text,true);
  begin perform public.revoke_device_sessions('22050000-0000-4000-8000-000000000014',false,false); raise exception 'Foreign session revoked'; exception when sqlstate 'PT404' then null; end;
  begin perform public.revoke_device_sessions(null,true,true); raise exception 'Ambiguous scope accepted'; exception when sqlstate 'PT400' then null; end;
  select * into result from public.revoke_device_sessions('22050000-0000-4000-8000-000000000012',false,false);
  if result.revoked_count <> 1 or result.revoked_current then raise exception 'Selected-session result incorrect'; end if;
  perform set_config('request.jwt.claims',(base || '{"session_id":"22050000-0000-4000-8000-000000000012"}'::jsonb)::text,true);
  if exists(select 1 from public.vault_snapshots) then raise exception 'Revoked session read accepted'; end if;
  begin perform public.commit_vault_snapshot('22050000-0000-4000-8000-000000000021',1,decode('5050564c54303032'||repeat('5a',144),'hex')); raise exception 'Revoked session write accepted'; exception when sqlstate 'PT401' then null; end;
  begin perform public.revoke_device_sessions(null,true,false); raise exception 'Revoked session mutated devices'; exception when sqlstate 'PT401' then null; end;
  perform set_config('request.jwt.claims',base::text,true);
  select * into result from public.revoke_device_sessions(null,true,false);
  if result.revoked_count <> 1 or result.revoked_current then raise exception 'Other-session result incorrect'; end if;
  perform public.assert_sync_session();
end; $$;
reset role;
do $$ begin
  if exists(select 1 from auth.refresh_tokens where session_id in ('22050000-0000-4000-8000-000000000012','22050000-0000-4000-8000-000000000013')) then raise exception 'Revoked refresh credentials retained'; end if;
  if not exists(select 1 from auth.refresh_tokens where session_id = '22050000-0000-4000-8000-000000000011') then raise exception 'Current refresh credential removed by others scope'; end if;
end; $$;
insert into auth.sessions(id,user_id) values ('22050000-0000-4000-8000-000000000015','22050000-0000-4000-8000-000000000001');
insert into auth.refresh_tokens(user_id,token,revoked,session_id) values ('22050000-0000-4000-8000-000000000001','task22-rollback-prior-current-token',false,'22050000-0000-4000-8000-000000000015');
set local role authenticated;
do $$ declare result record; begin
  select * into result from public.revoke_device_sessions('22050000-0000-4000-8000-000000000015',false,true);
  if result.revoked_count <> 2 or not result.revoked_current then raise exception 'Current-device reauthentication sessions retained'; end if;
  begin perform public.assert_sync_session(); raise exception 'Revoked current session accepted'; exception when sqlstate 'PT401' then null; end;
end; $$;
set local role anon;
do $$ begin
  begin perform public.revoke_device_sessions(null,true,false); raise exception 'Anonymous revocation accepted'; exception when insufficient_privilege then null; end;
end; $$;
reset role;
do $$ begin
  if exists(select 1 from auth.refresh_tokens where user_id = '22050000-0000-4000-8000-000000000001') then raise exception 'Owner refresh credentials retained'; end if;
  if not exists(select 1 from auth.sessions where id = '22050000-0000-4000-8000-000000000014') or not exists(select 1 from auth.refresh_tokens where session_id = '22050000-0000-4000-8000-000000000014') then raise exception 'Foreign credentials changed'; end if;
  if not exists(select 1 from public.vault_snapshots where owner_id = '22050000-0000-4000-8000-000000000001' and revision = 1) then raise exception 'Device revocation erased ciphertext'; end if;
end; $$;
rollback;
select 'PASS: recent primary/TOTP and owner gates; one/other/current scopes; old JWT denied; refresh-row cascade; foreign credentials and ciphertext preserved; fixtures rolled back' as result;
