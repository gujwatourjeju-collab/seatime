-- Measured values only. Provider: 기상청 날씨누리 연안 파고부이.
-- No browser-supplied URLs, station codes or writes enter this scheduled path.
create schema if not exists marine_jobs;
revoke all on schema marine_jobs from public, anon, authenticated;

create table public.marine_station_cache_v1 (
 id integer primary key check(id=1),
 observed_at timestamptz not null,
 payload jsonb not null
);
alter table public.marine_station_cache_v1 enable row level security;
revoke all on table public.marine_station_cache_v1 from public, anon, authenticated;
grant select on table public.marine_station_cache_v1 to anon, authenticated;
create policy marine_station_cache_public_read on public.marine_station_cache_v1 for select to anon, authenticated using (id=1);
create table marine_jobs.request_state (id boolean primary key default true check(id), request_id bigint not null);
create table marine_jobs.coastal_catalog (id text primary key, name text not null, basin text not null, unique(name, basin));

create function marine_jobs.ingest_page(raw text)
returns integer language plpgsql security invoker set search_path='' as $$
declare
 stamp_parts text[];
 stamp timestamptz;
 piece text; cells text[]; n integer;
 begun boolean := false; basin_name text; buoy_id text;
 wave numeric; temp numeric; period numeric; values_out jsonb := '[]'::jsonb;
begin
 if raw is null or length(raw)>500000 or position('파고부이 지점별 자료' in raw)=0
  or position('유의' in raw)=0 or position('파주기' in raw)=0 or position('수온' in raw)=0 then return 0; end if;
 stamp_parts:=regexp_match(raw,'data-tm="(20[0-9]{2})\.([0-9]{2})\.([0-9]{2})\.([0-9]{2})"');
 if stamp_parts is null then return 0; end if;
 begin
  stamp:=make_timestamptz(stamp_parts[1]::int,stamp_parts[2]::int,stamp_parts[3]::int,stamp_parts[4]::int,0,0,'Asia/Seoul');
 exception when datetime_field_overflow then return 0;
 end;
 if stamp>now()+interval '2 minutes' or stamp<now()-interval '90 minutes' then return 0; end if;
 for piece in select regexp_split_to_table(raw,'</tr[[:space:]]*>','i') loop
  select array_agg(trim(match[1]) order by ord) into cells
   from regexp_matches(piece,'<td[^>]*>\s*([^<]*?)\s*</td[[:space:]]*>','gi') with ordinality as t(match,ord);
  n:=coalesce(array_length(cells,1),0);
  if n=8 then
   if begun then exit; end if;
   if cells[1]<>(stamp_parts[3]::int::text||'일'||stamp_parts[4]||'시') and cells[1]<>(stamp_parts[3]||'일'||stamp_parts[4]||'시') then continue; end if;
   begun:=true;
  end if;
  if not begun or n<6 or n>8 then continue; end if;
  if n>=7 then basin_name:=cells[n-6]; end if;
  select id into buoy_id from marine_jobs.coastal_catalog where name=cells[n-5] and basin=basin_name;
  if buoy_id is null then continue; end if;
  wave:=case when cells[n-4] ~ '^[0-9]{1,2}(\.[0-9]{1,3})?$' then cells[n-4]::numeric end;
  temp:=case when cells[n] ~ '^-?[0-9]{1,2}(\.[0-9]{1,3})?$' then cells[n]::numeric end;
  period:=case when cells[n-1] ~ '^[0-9]{1,2}(\.[0-9]{1,3})?$' then cells[n-1]::numeric end;
  if wave not between 0 and 25 then wave:=null; end if;
  if temp not between -4 and 45 then temp:=null; end if;
  if period not between 1 and 35 then period:=null; end if;
  if wave is null and temp is null then continue; end if;
  values_out:=values_out||jsonb_build_array(jsonb_build_array(buoy_id,cells[n-5],basin_name,wave,temp,period));
 end loop;
 n:=jsonb_array_length(values_out);
 if n<5 then return 0; end if;
 insert into public.marine_station_cache_v1(id,observed_at,payload)
 values (1,stamp,jsonb_build_object('schema',1,'source','KMA','observedAt',stamp,'rows',values_out))
 on conflict(id) do update set observed_at=excluded.observed_at,payload=excluded.payload
 where marine_station_cache_v1.observed_at<=excluded.observed_at;
 return n;
end $$;
revoke all on function marine_jobs.ingest_page(text) from public, anon, authenticated;

create function marine_jobs.tick()
returns void language plpgsql security invoker set search_path='' as $$
declare previous_id bigint; next_id bigint; previous_body text;
begin
 if not pg_try_advisory_xact_lock(171202612162015::bigint) then return; end if;
 select request_id into previous_id from marine_jobs.request_state where id;
 select content into previous_body from net._http_response where id=previous_id and status_code=200 and not timed_out;
 if previous_body is not null then perform marine_jobs.ingest_page(previous_body); end if;
 next_id:=net.http_get(url:='https://www.weather.go.kr/w/wnuri-sfct/current/buoy-cosmos.do?stn=0&tm=&unit=km%2Fh',
   headers:='{"X-Requested-With":"XMLHttpRequest","Referer":"https://www.weather.go.kr/w/weather/ocean/buoy-cosmos.do"}'::jsonb,
   timeout_milliseconds:=10000);
 insert into marine_jobs.request_state(id,request_id) values(true,next_id)
 on conflict(id) do update set request_id=excluded.request_id;
end $$;
revoke all on function marine_jobs.tick() from public, anon, authenticated;

insert into marine_jobs.coastal_catalog(id,name,basin) values
('22496','장봉도','서해중부'),
('22472','자월도','서해중부'),
('22461','이작도','서해중부'),
('22444','신진도','서해중부'),
('22488','안면도','서해중부'),
('22487','천수만','서해중부'),
('22445','삽시도','서해중부'),
('22473','서천','서해중부'),
('22509','장안퇴','서해중부'),
('22525','볼음도','서해중부'),
('22526','녹도','서해중부'),
('22474','군산','서해남부'),
('22492','비안도','서해남부'),
('22504','위도','서해남부'),
('22497','변산','서해남부'),
('22475','영광','서해남부'),
('22494','낙월','서해남부'),
('22481','맹골수도','서해남부'),
('22500','조도','서해남부'),
('22503','불무도','서해남부'),
('22468','추자도','남해서부'),
('22477','노화도','남해서부'),
('22456','청산도','남해서부'),
('22478','고흥','남해서부'),
('22507','초도','남해서부'),
('22466','금오도','남해서부'),
('22498','남해','남해동부'),
('22501','사량도','남해동부'),
('22450','두미도','남해동부'),
('22499','연화도','남해동부'),
('22467','한산도','남해동부'),
('22484','잠도','남해동부'),
('22455','해금강','남해동부'),
('22460','다대포','남해동부'),
('22459','오륙도','남해동부'),
('22454','장안','남해동부'),
('22483','간절곶','동해남부'),
('22524','구룡포','동해남부'),
('22490','월포','동해남부'),
('22465','후포','동해남부'),
('22479','맹방','동해중부'),
('22451','연곡','동해중부'),
('22471','토성','동해중부'),
('22443','구암','동해중부'),
('22464','울릉읍','동해중부'),
('22442','혈암','동해중부'),
('22457','제주항','제주해상'),
('22486','협재','제주해상'),
('22505','영락','제주해상'),
('22476','가파도','제주해상'),
('22458','중문','제주해상'),
('22495','신산','제주해상'),
('22469','우도','제주해상'),
('22491','김녕','제주해상');
