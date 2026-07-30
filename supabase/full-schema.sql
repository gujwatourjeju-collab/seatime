-- ═══ 바당때 새 Supabase 프로젝트 전체 스키마 ═══
-- 기존 프로젝트(raykkfvchlfsjtlkbpji) pause 먹통으로 인한 재구성.
-- Supabase Dashboard > SQL Editor 에서 새 프로젝트에 그대로 실행하세요.

-- ═══ 1. custom_points (커스텀 관측 포인트) ═══
CREATE TABLE IF NOT EXISTS custom_points (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  nearest_station TEXT,
  obs TEXT,
  scale DOUBLE PRECISION DEFAULT 1,
  time_corr INTEGER DEFAULT 0,
  region TEXT,
  type TEXT DEFAULT 'single',
  created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE custom_points ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own custom points"
  ON custom_points FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_custom_points_user ON custom_points (user_id);

-- ═══ 2. favorites (즐겨찾기 관측소) ═══
CREATE TABLE IF NOT EXISTS favorites (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  station TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(user_id, station)
);

ALTER TABLE favorites ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own favorites"
  ON favorites FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ═══ 3. tide_logs (출조 기록) ═══
CREATE TABLE IF NOT EXISTS tide_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  station TEXT,
  level TEXT,
  time TEXT,
  date TEXT,
  tide_name TEXT,
  status TEXT,
  timeleft TEXT,
  current TEXT,
  weather TEXT,
  tide_context TEXT,
  high_level INTEGER DEFAULT 0,
  low_level INTEGER DEFAULT 0,
  memo TEXT,
  point TEXT,
  photo_url TEXT,
  saved_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE tide_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own tide logs"
  ON tide_logs FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_tide_logs_user ON tide_logs (user_id, saved_at DESC);

-- ═══ 4. user_subscriptions (PRO 구독 상태) ═══
CREATE TABLE IF NOT EXISTS user_subscriptions (
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  plan TEXT NOT NULL DEFAULT 'free',
  source TEXT,
  google_token TEXT,
  expires_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE user_subscriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own subscription"
  ON user_subscriptions FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Service role can manage all subscriptions"
  ON user_subscriptions FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- ═══ 5. RPC: get_user_plan ═══
CREATE OR REPLACE FUNCTION get_user_plan(p_user_id UUID)
RETURNS TEXT
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN EXISTS (
      SELECT 1 FROM user_subscriptions
      WHERE user_id = p_user_id
        AND plan = 'pro'
        AND (expires_at IS NULL OR expires_at > now())
    ) THEN 'pro'
    ELSE 'free'
  END;
$$;

GRANT EXECUTE ON FUNCTION get_user_plan(UUID) TO authenticated, anon;

-- ═══ 6. RPC: upsert_push_subscription ═══
CREATE OR REPLACE FUNCTION upsert_push_subscription(
  p_user_id UUID,
  p_endpoint TEXT,
  p_keys_p256dh TEXT,
  p_keys_auth TEXT
)
RETURNS VOID
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  INSERT INTO push_subscriptions (user_id, endpoint, keys_p256dh, keys_auth, updated_at)
  VALUES (p_user_id, p_endpoint, p_keys_p256dh, p_keys_auth, now())
  ON CONFLICT (user_id) DO UPDATE
    SET endpoint = EXCLUDED.endpoint,
        keys_p256dh = EXCLUDED.keys_p256dh,
        keys_auth = EXCLUDED.keys_auth,
        updated_at = now();
$$;

GRANT EXECUTE ON FUNCTION upsert_push_subscription(UUID, TEXT, TEXT, TEXT) TO authenticated;

-- ═══ 7. push_subscriptions / push_alarms (기존 push-setup.sql과 동일) ═══
CREATE TABLE IF NOT EXISTS push_subscriptions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL UNIQUE,
  endpoint TEXT NOT NULL,
  keys_p256dh TEXT NOT NULL,
  keys_auth TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE push_subscriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own push subscriptions"
  ON push_subscriptions FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Service role can read all subscriptions"
  ON push_subscriptions FOR SELECT
  TO service_role
  USING (true);

CREATE TABLE IF NOT EXISTS push_alarms (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  alarm_key TEXT NOT NULL,
  alert_at TIMESTAMPTZ NOT NULL,
  title TEXT DEFAULT '바당때',
  body TEXT NOT NULL,
  sent BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(user_id, alarm_key)
);

ALTER TABLE push_alarms ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own push alarms"
  ON push_alarms FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Service role can manage all alarms"
  ON push_alarms FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

CREATE INDEX IF NOT EXISTS idx_push_alarms_alert ON push_alarms (alert_at) WHERE sent = false;
CREATE INDEX IF NOT EXISTS idx_push_alarms_user ON push_alarms (user_id);

-- ═══ 8. Storage bucket: photo (출조 기록 사진, public read) ═══
INSERT INTO storage.buckets (id, name, public)
VALUES ('photo', 'photo', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Anyone can view photos"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'photo');

CREATE POLICY "Authenticated users can upload own photos"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'photo' AND (storage.foldername(name))[1] = auth.uid()::text);

-- ═══ 9. pg_cron: 매 1분마다 send-push-alarm 호출 ═══
-- 아래 URL의 <PROJECT_REF>와 헤더의 서비스 롤 키를 새 프로젝트 값으로 교체 후 실행하세요.
-- SELECT cron.schedule(
--   'send-push-alarms',
--   '* * * * *',
--   $$
--   SELECT net.http_post(
--     url := 'https://<PROJECT_REF>.supabase.co/functions/v1/send-push-alarm'::text,
--     headers := '{"Authorization": "Bearer YOUR_SERVICE_ROLE_KEY_HERE", "Content-Type": "application/json"}'::jsonb,
--     body := '{}'::jsonb
--   );
--   $$
-- );
