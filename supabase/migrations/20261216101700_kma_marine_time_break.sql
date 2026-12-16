create or replace function marine_jobs.ingest_page(raw text)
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
   from regexp_matches(regexp_replace(piece,'<br[[:space:]]*/?[[:space:]]*>','','gi'),'<td[^>]*>\s*([^<]*?)\s*</td[[:space:]]*>','gi') with ordinality as t(match,ord);
  n:=coalesce(array_length(cells,1),0);
  if n=8 then
   if begun then exit; end if;
   if regexp_replace(cells[1],'(^|일)0([0-9])','\1\2','g')<>(stamp_parts[3]::int::text||'일'||stamp_parts[4]::int::text||'시') then continue; end if;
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
