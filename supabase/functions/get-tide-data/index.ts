import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function shiftDate(yyyymmdd: string, delta: number): string {
  const y = parseInt(yyyymmdd.slice(0,4))
  const m = parseInt(yyyymmdd.slice(4,6)) - 1
  const d = parseInt(yyyymmdd.slice(6,8))
  const dt = new Date(y, m, d)
  dt.setDate(dt.getDate() + delta)
  return dt.getFullYear().toString() +
    String(dt.getMonth()+1).padStart(2,'0') +
    String(dt.getDate()).padStart(2,'0')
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
    const { obsCode, date, isToday } = await req.json()
    const cleanDate = String(date).replace(/[^0-9]/g, '')

    let result = []

    if (isToday) {
      const prevDate = shiftDate(cleanDate, -1)
      const nextDate = shiftDate(cleanDate, +1)

      const { data, error } = await supabase
        .from('tide_forecast')
        .select('*')
        .eq('obs_code', obsCode)
        .in('forecast_date', [prevDate, cleanDate, nextDate])
        .order('forecast_date', { ascending: true })
        .order('time', { ascending: true })

      if (error) throw new Error(error.message)

      const prevItems  = (data || []).filter(d => d.forecast_date === prevDate)
      const todayItems = (data || []).filter(d => d.forecast_date === cleanDate)
      const nextItems  = (data || []).filter(d => d.forecast_date === nextDate)

      result = [
        ...prevItems.slice(-2).map(d => ({ ...d, isYesterday: true })),
        ...todayItems,
        ...nextItems.slice(0, 2).map(d => ({ ...d, isNextDay: true })),
      ]

    } else {
      const { data, error } = await supabase
        .from('tide_forecast')
        .select('*')
        .eq('obs_code', obsCode)
        .eq('forecast_date', cleanDate)
        .order('time', { ascending: true })

      if (error) throw new Error(error.message)
      result = data || []
    }

    // 앱이 기대하는 필드명으로 변환
    const formatted = result.map(d => ({
      time: d.time,
      date: d.forecast_date,
      level: d.level,
      type: d.type,
      isYesterday: d.isYesterday || false,
      isNextDay: d.isNextDay || false,
    }))

    return new Response(JSON.stringify({ result: { data: formatted } }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })

  } catch (error) {
    console.error('[에러]', error.message)
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 400
    })
  }
})
