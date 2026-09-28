begin;

create function public.list_device_sessions()
returns table(session_id uuid, device_label text, last_activity timestamptz, is_current boolean)
language plpgsql security definer set search_path = ''
as $$ begin
  perform public.assert_sync_session();
  if coalesce(auth.jwt()->>'aal', '') <> 'aal2' then
    raise sqlstate 'PT403' using message = 'Complete MFA before viewing devices';
  end if;
  return query
    select s.id,
      case
        when s.user_agent ilike '%android%' then 'Android'
        when s.user_agent ilike '%iphone%' or s.user_agent ilike '%ipad%' then 'iPhone / iPad'
        when s.user_agent ilike '%windows%' then 'Windows'
        when s.user_agent ilike '%macintosh%' or s.user_agent ilike '%mac os%' then 'Mac'
        when s.user_agent ilike '%linux%' then 'Linux'
        else 'Account session'
      end,
      greatest(s.created_at, s.updated_at, s.refreshed_at at time zone 'UTC'),
      s.id::text = auth.jwt()->>'session_id'
    from auth.sessions s
    where s.user_id = auth.uid() and (s.not_after is null or s.not_after > now())
    order by (s.id::text = auth.jwt()->>'session_id') desc,
      greatest(s.created_at, s.updated_at, s.refreshed_at at time zone 'UTC') desc nulls last, s.id;
end; $$;
revoke all on function public.list_device_sessions() from public, anon;
grant execute on function public.list_device_sessions() to authenticated;

commit;
