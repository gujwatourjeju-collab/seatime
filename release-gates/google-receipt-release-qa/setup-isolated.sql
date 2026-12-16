-- Isolated staging setup only; never include in the production migration stream.
begin;
do $$
begin
 if to_regclass('public.weather_stage_generations_v1') is null
 or to_regclass('public.account_delete_qa_records') is null
 or to_regclass('public.user_subscriptions') is not null then
  raise exception 'isolated staging schema required';
 end if;
end $$;
create table public.play_receipts_release_qa(
 receipt_hash text primary key check (receipt_hash ~ '^[0-9a-f]{64}$'),
 user_id uuid not null references auth.users(id) on delete cascade,
 environment text not null default 'test' check (environment='test'),
 package text not null default 'com.badangttae.app' check (package='com.badangttae.app'),
 product text not null check (product='pro_monthly'),
 expires_at timestamptz not null
);
alter table public.play_receipts_release_qa enable row level security;
revoke all on public.play_receipts_release_qa from public,anon,authenticated;
create function public.play_receipt_release_qa_claim(subject uuid, receipt_hash text, sku text, valid_until timestamptz)
 returns boolean language plpgsql security definer set search_path='' as $$
 declare count_rows integer;
 begin
  if $1 is null or $2 is null or $2 !~ '^[0-9a-f]{64}$' or $3 is distinct from 'pro_monthly'
  or $4 is null or $4<=now() or not exists (
   select 1 from auth.users a where a.id=$1 and a.raw_app_meta_data -> 'play_purchase_qa' = 'true'::jsonb
  ) then return false; end if;
  insert into public.play_receipts_release_qa as r(user_id,receipt_hash,product,expires_at)
  values($1,$2,$3,$4)
  on conflict on constraint play_receipts_release_qa_pkey do update set expires_at = greatest(r.expires_at,excluded.expires_at)
  where r.user_id = excluded.user_id and r.product = excluded.product;
  get diagnostics count_rows = row_count;
  return count_rows=1;
 end $$;
revoke all on function public.play_receipt_release_qa_claim(uuid,text,text,timestamptz) from public,anon,authenticated;
grant execute on function public.play_receipt_release_qa_claim(uuid,text,text,timestamptz) to service_role;
commit;
