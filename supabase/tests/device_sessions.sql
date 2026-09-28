begin;
insert into auth.users(id) values ('22040000-0000-4000-8000-000000000001'), ('22040000-0000-4000-8000-000000000002');
insert into auth.sessions(id,user_id,user_agent,created_at,refreshed_at,not_after) values
  ('22040000-0000-4000-8000-000000000011','22040000-0000-4000-8000-000000000001','Android fixture','2026-09-28T00:00:00Z','2026-09-28T01:00:00',null),
  ('22040000-0000-4000-8000-000000000012','22040000-0000-4000-8000-000000000001','Windows fixture','2026-09-28T00:00:00Z',null,null),
  ('22040000-0000-4000-8000-000000000013','22040000-0000-4000-8000-000000000002','Other owner private agent','2026-09-28T00:00:00Z',null,null),
  ('22040000-0000-4000-8000-000000000014','22040000-0000-4000-8000-000000000001','Expired fixture','2026-09-28T00:00:00Z',null,now() - interval '1 minute');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"22040000-0000-4000-8000-000000000001","session_id":"22040000-0000-4000-8000-000000000011","aal":"aal2","role":"authenticated"}',true);
do $$ begin
  if (select count(*) from public.list_device_sessions()) <> 2 then raise exception 'Owner sessions incorrect'; end if;
  if not exists(select 1 from public.list_device_sessions() where session_id = '22040000-0000-4000-8000-000000000011' and is_current and device_label = 'Android' and last_activity = '2026-09-28T01:00:00Z') then raise exception 'Current device metadata incorrect'; end if;
  if exists(select 1 from public.list_device_sessions() where session_id = '22040000-0000-4000-8000-000000000012' and is_current) then raise exception 'Other session marked current'; end if;
end; $$;
select set_config('request.jwt.claims','{"sub":"22040000-0000-4000-8000-000000000002","session_id":"22040000-0000-4000-8000-000000000013","aal":"aal2","role":"authenticated"}',true);
do $$ begin
  if (select count(*) from public.list_device_sessions()) <> 1 or exists(select 1 from public.list_device_sessions() where session_id <> '22040000-0000-4000-8000-000000000013') then raise exception 'Cross-account device listing accepted'; end if;
end; $$;
select set_config('request.jwt.claims','{"sub":"22040000-0000-4000-8000-000000000001","session_id":"22040000-0000-4000-8000-000000000011","aal":"aal1","role":"authenticated"}',true);
do $$ begin
  begin perform public.list_device_sessions(); raise exception 'AAL1 device listing accepted'; exception when sqlstate 'PT403' then null; end;
end; $$;
select set_config('request.jwt.claims','{"sub":"22040000-0000-4000-8000-000000000001","session_id":"22040000-0000-4000-8000-000000000013","aal":"aal2","role":"authenticated"}',true);
do $$ begin
  begin perform public.list_device_sessions(); raise exception 'Foreign session accepted'; exception when sqlstate 'PT401' then null; end;
end; $$;
set local role anon;
do $$ begin
  begin perform public.list_device_sessions(); raise exception 'Anonymous device listing accepted'; exception when insufficient_privilege then null; end;
end; $$;
rollback;
select 'PASS: owner device metadata and current marker; expired/foreign sessions excluded; AAL1/anonymous denial; fixtures rolled back' as result;
