import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.7'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const OBS_CODES = [
  'DT_0004', 'DT_0022', 'DT_0061', 'DT_0020', 'DT_0021',
  'DT_0050', 'DT_0067', 'DT_0025', 'DT_0051', 'DT_0018',
  'DT_0068', 'DT_0037', 'DT_0035', 'DT_0066', 'DT_0052',
  'DT_0032', 'DT_0065', 'DT_0038', 'DT_0036', 'DT_0060',
  'DT_0024',
  'DT_0014', 'DT_0031', 'DT_0062', 'DT_0063', 'DT_0054',
  'DT_0012', 'DT_0011', 'DT_0013',
]

// 실제 배포 시 Supabase Dashboard > Edge Functions > Secrets 에 KHOA_API_KEY로 등록하고
// 아래처럼 Deno.env.get('KHOA_API_KEY')로 불러올 것. (data.go.kr 조위예측 서비스키)
const API_KEY = Deno.env.get('KHOA_API_KEY') ?? "YOUR_KHOA_SERVICE_KEY_HERE"

function getDateStr(offset: number): string {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() + offset)
  return d.getFullYear().toString() +
    String(d.getMonth() + 1).padStart(2, '0') +
    String(d.getDate()).padStart(2, '0')
}

// ✅ 어제부터 한번에 250개 요청 → 날짜별로 쪼개서 저장
async function fetchAndParseAll(obsCode: string) {
  // ✅ 어제 날짜 직접 계산
  const yesterday = new Date()
  yesterday.setDate(yesterday.getDate() - 1)
  const startDate = yesterday.getFullYear().toString() +
    String(yesterday.getMonth() + 1).padStart(2, '0') +
    String(yesterday.getDate()).padStart(2, '0')

  // ✅ numOfRows=500으로 올려서 더 많은 날짜 확보
  const url = `https://apis.data.go.kr/1192136/tideFcstHghLw/GetTideFcstHghLwApiService?serviceKey=${API_KEY}&obsCode=${obsCode}&date=${startDate}&numOfRows=100&pageNo=1`
  const res = await fetch(url)
  const xml = await res.text()
  const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)]
  return items.map(m => {
    const get = (tag: string) => m[1].match(new RegExp(`<${tag}>(.*?)<\/${tag}>`))?.[1] ?? ''
    const extrSe = get('extrSe')
    const type = (extrSe === '1' || extrSe === '3') ? 'high' : 'low'
    const dtStr = get('predcDt')
    const time = dtStr.slice(11, 16)
    const itemDate = dtStr.slice(0, 10).replace(/-/g, '')
    return {
      obs_code: obsCode,
      forecast_date: itemDate,
      time,
      level: Math.round(parseFloat(get('predcTdlvVl'))),
      type,
    }
  }).filter(Boolean)
}
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { status: 200, headers: corsHeaders })
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SERVICE_ROLE_KEY')!
  )

  try {
    const body = await req.json().catch(() => ({}))
    const obsIndex = body.obsIndex ?? null
    const targets = obsIndex !== null
      ? [OBS_CODES[obsIndex]].filter(Boolean)
      : OBS_CODES

    let totalInserted = 0

    await Promise.all(targets.map(async (obsCode) => {
      const rows = await fetchAndParseAll(obsCode)
      if (rows.length === 0) return
      const { error } = await supabase
        .from('tide_forecast')
        .upsert(rows, { onConflict: 'obs_code,forecast_date,time' })
      if (error) console.error(`${obsCode} 오류:`, error.message)
      else totalInserted += rows.length
      console.log(`✅ ${obsCode}: ${rows.length}개`)
    }))

    return new Response(JSON.stringify({
      success: true,
      totalInserted,
      obsIndex,
      isDone: obsIndex !== null ? obsIndex + 1 >= OBS_CODES.length : true
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })

  } catch (error) {
    console.error('[에러]', error.message)
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 500
    })
  }
})
