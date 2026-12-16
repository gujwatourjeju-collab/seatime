-- Manual isolated staging setup, NOT a repository production migration.
-- These guards intentionally refuse every DB besides the existing deletion fixture project schema.
begin;
do $$
begin
 if not exists(select 1 from storage.buckets where id='account-delete-qa' and public=false)
 or to_regclass('public.account_delete_qa_records') is null or to_regclass('public.weather_stage_generations_v1') is null
 or to_regclass('public.tide_logs') is not null then raise exception 'isolated fixture database required'; end if;
end
$$;
-- No client can change the test bucket while the adapter is enabled. Provision correctly
-- owned synthetic fixtures beforehand; no new write permissions granted.
create policy "release qa freezes fixture bucket inserts" on storage.objects
 as restrictive for insert to anon,authenticated with check(bucket_id <> 'account-delete-qa');
create policy "release qa freezes fixture bucket updates" on storage.objects
 as restrictive for update to anon,authenticated using(bucket_id <> 'account-delete-qa') with check(bucket_id <> 'account-delete-qa');
create policy "release qa freezes fixture bucket deletes" on storage.objects
 as restrictive for delete to anon,authenticated using(bucket_id <> 'account-delete-qa');
create function public.account_delete_release_qa_manifest(target uuid, session_id uuid)
 returns jsonb language sql stable security definer set search_path='' as $$
 select case when not exists(
   select 1 from auth.sessions as s where s.id=$2 and s.user_id=$1
   and s.created_at >= now() - interval '10 minutes'
   and (s.not_after is null or s.not_after>now())
 ) then null::jsonb else coalesce(
  (select jsonb_agg(to_jsonb(o)) from (
   select a.bucket_id,a.name,a.owner_id,a.owner from storage.objects a
   where a.owner_id=$1::text or a.owner=$1 order by a.bucket_id,a.name limit 51
  ) as o),'[]'::jsonb) end
$$;
revoke all on function public.account_delete_release_qa_manifest(uuid,uuid) from public,anon,authenticated;
grant execute on function public.account_delete_release_qa_manifest(uuid,uuid) to service_role;
commit;
