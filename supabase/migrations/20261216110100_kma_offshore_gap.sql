-- Separate official offshore feed, used only when nearby coastal data is absent.
create table public.marine_offshore_cache_v1 (
 id integer primary key check(id=1), observed_at timestamptz not null, payload jsonb not null
);
alter table public.marine_offshore_cache_v1 enable row level security;
revoke all on table public.marine_offshore_cache_v1 from public, anon, authenticated;
grant select on table public.marine_offshore_cache_v1 to anon, authenticated;
create policy marine_offshore_cache_read on public.marine_offshore_cache_v1 for select to anon, authenticated using (id=1);
create table marine_jobs.offshore_request_state (id boolean primary key default true check(id), request_id bigint not null);

create function marine_jobs.ingest_offshore(raw text)
returns integer language plpgsql security invoker set search_path='' as $$
declare source jsonb; t text[]; stamp timestamptz; r jsonb; a jsonb:='[]'; n integer;
 bname text; identifier text; w numeric; v numeric; p numeric;
begin
 if raw is null or length(raw)>300000 then return 0; end if;
 begin source:=raw::jsonb; exception when invalid_text_representation then return 0; end;
 if source->>'isSuccess' is distinct from 'true' or source->>'stn' is distinct from '0' or jsonb_typeof(source->'data') is distinct from 'array' then return 0; end if;
 if jsonb_array_length(source->'data')>100 then return 0; end if;
 t:=regexp_match(source->>'tm','^(20[0-9][0-9])\.([0-9]{2})\.([0-9]{2})\.([0-9]{2}):([0-9]{2})$');
 if t is null then return 0; end if;
 begin stamp:=make_timestamptz(t[1]::int,t[2]::int,t[3]::int,t[4]::int,t[5]::int,0,'Asia/Seoul');
 exception when datetime_field_overflow then return 0; end;
 if stamp>now()+interval '2 minutes' or stamp<now()-interval '90 minutes' then return 0; end if;
 for r in select value from jsonb_array_elements(source->'data') loop
  if jsonb_typeof(r) is distinct from 'array' then continue; end if;
  n:=jsonb_array_length(r);
  if n not in (14,15) or r->>(n-14) not in ('10분','30분','60분') then continue; end if;
  bname:=r->>(n-13);
  identifier:=case bname when '칠발도' then '22102' when '신안' then '22183' else null end;
  if identifier is null then continue; end if;
  w:=case when r->>(n-4)~'^[0-9]{1,2}(\.[0-9]{1,3})?$' then (r->>(n-4))::numeric end;
  v:=case when r->>(n-6)~'^-?[0-9]{1,2}(\.[0-9]{1,3})?$' then (r->>(n-6))::numeric end;
  p:=case when r->>(n-2)~'^[0-9]{1,2}(\.[0-9]{1,3})?$' then (r->>(n-2))::numeric end;
  if w not between 0 and 25 then w:=null; end if;
  if v not between -4 and 45 then v:=null; end if;
  if p not between 1 and 35 then p:=null; end if;
  if w is null and v is null then continue; end if;
  a:=a||jsonb_build_array(jsonb_build_array(identifier,bname,'서해남부',w,v,p));
 end loop;
 n:=jsonb_array_length(a);if n=0 then return 0; end if;
 insert into public.marine_offshore_cache_v1(id,observed_at,payload) values (1,stamp,jsonb_build_object('schema',1,'source','KMA','observedAt',stamp,'rows',a))
 on conflict(id) do update set observed_at=excluded.observed_at,payload=excluded.payload where marine_offshore_cache_v1.observed_at<=excluded.observed_at;
 return n;
end $$;
revoke all on function marine_jobs.ingest_offshore(text) from public, anon, authenticated;

create function marine_jobs.tick_offshore()
returns void language plpgsql security invoker set search_path='' as $$
declare prev bigint; next_id bigint; body text;
begin
 if not pg_try_advisory_xact_lock(171202612162115::bigint) then return; end if;
 select request_id into prev from marine_jobs.offshore_request_state where id;
 select content into body from net._http_response where id=prev and status_code=200 and not timed_out;
 if body is not null then perform marine_jobs.ingest_offshore(body); end if;
 next_id:=net.http_get(url:='https://www.weather.go.kr/w/weather/ocean/buoy-obs-data.do?stn=0&tm=&unit=km%2Fh',
 headers:='{"X-Requested-With":"XMLHttpRequest","Referer":"https://www.weather.go.kr/w/weather/ocean/buoy-obs.do"}'::jsonb,timeout_milliseconds:=10000);
 insert into marine_jobs.offshore_request_state(id,request_id) values(true,next_id)
 on conflict(id) do update set request_id=excluded.request_id;
end $$;
revoke all on function marine_jobs.tick_offshore() from public, anon, authenticated;
select cron.schedule('badangttae-kma-offshore-v1','2,17,32,47 * * * *','select marine_jobs.tick_offshore();');
