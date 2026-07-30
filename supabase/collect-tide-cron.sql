-- collect-tide 매일 자동 실행 (한국시간 00:05 = UTC 15:05)
SELECT cron.schedule(
  'collect-tide-daily',
  '5 15 * * *',
  $$
  SELECT net.http_post(
    url := 'https://raykkfvchlfsjtlkbpji.supabase.co/functions/v1/collect-tide'::text,
    headers := '{"Authorization": "Bearer YOUR_SERVICE_ROLE_KEY_HERE", "Content-Type": "application/json"}'::jsonb,
    body := '{}'::jsonb
  );
  $$
);
