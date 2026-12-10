import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const groups = { followers: 'follower_demographics', engaged: 'engaged_audience_demographics', reached: 'reached_audience_demographics' } as const
const breakdowns = ['age', 'gender', 'city', 'country'] as const

Deno.serve(async (request) => {
  const origin = request.headers.get('Origin') ?? ''
  const appOrigin = Deno.env.get('APP_ORIGIN') ?? ''
  const allowedOrigin = origin === appOrigin || origin === 'http://localhost:5173' || origin === 'http://127.0.0.1:5173' ? origin : appOrigin
  const headers = { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': allowedOrigin, 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' }
  const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers })
  if (request.method === 'OPTIONS') return new Response('ok', { headers })
  if (request.method !== 'POST') return reply({ error: 'Método no permitido.' }, 405)
  const bearer = request.headers.get('Authorization')?.match(/^Bearer\s+(.+)$/i)?.[1]
  const url = Deno.env.get('SUPABASE_URL'), key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!bearer || !url || !key) return reply({ error: 'No se ha podido validar la sesión.' }, 401)
  const { accountId } = await request.json().catch(() => ({}))
  if (typeof accountId !== 'string' || !accountId) return reply({ error: 'Selecciona una cuenta de Instagram.' }, 400)
  const admin = createClient(url, key)
  const { data: userData, error: userError } = await admin.auth.getUser(bearer)
  if (userError || !userData.user) return reply({ error: 'La sesión ha caducado.' }, 401)
  const { data: account, error: accountError } = await admin.from('instagram_accounts').select('id, instagram_user_id, auth_provider').eq('id', accountId).eq('user_id', userData.user.id).eq('connection_status', 'connected').maybeSingle()
  if (accountError || !account?.instagram_user_id) return reply({ error: 'La cuenta conectada no está disponible.' }, 404)
  const { data: token, error: tokenError } = await admin.from('instagram_connection_tokens').select('access_token, expires_at').eq('account_id', account.id).maybeSingle()
  if (tokenError || !token?.access_token || (token.expires_at && new Date(token.expires_at) <= new Date())) return reply({ error: 'La autorización de Instagram no está disponible o ha caducado.' }, 401)
  const host = account.auth_provider === 'instagram' ? 'graph.instagram.com' : 'graph.facebook.com'
  const version = Deno.env.get('META_GRAPH_VERSION') ?? 'v24.0'
  const entries = await Promise.all(Object.entries(groups).flatMap(([group, metric]) => breakdowns.map(async (breakdown) => {
    try {
      const endpoint = new URL(`https://${host}/${version}/${account.instagram_user_id}/insights`)
      endpoint.searchParams.set('metric', metric)
      endpoint.searchParams.set('period', 'lifetime')
      endpoint.searchParams.set('metric_type', 'total_value')
      endpoint.searchParams.set('timeframe', 'this_month')
      endpoint.searchParams.set('breakdown', breakdown)
      endpoint.searchParams.set('access_token', token.access_token)
      const response = await fetch(endpoint)
      const payload = await response.json()
      if (!response.ok) return { group, breakdown, values: null, errorCode: typeof payload?.error?.code === 'number' ? payload.error.code : null }
      const result = payload?.data?.find((item: { name?: string }) => item.name === metric)
      const rows = result?.total_value?.breakdowns?.flatMap((item: { results?: Array<{ dimension_values?: string[]; value?: unknown }> }) => item.results ?? [])
      if (!Array.isArray(rows) || !rows.length) return { group, breakdown, values: null, errorCode: null }
      const values = rows.filter((row) => typeof row.dimension_values?.[0] === 'string' && typeof row.value === 'number' && Number.isFinite(row.value) && row.value >= 0).map((row) => ({ label: row.dimension_values[0], value: row.value })).sort((a, b) => b.value - a.value)
      return { group, breakdown, values: values.length ? values : null, errorCode: null }
    } catch { return { group, breakdown, values: null, errorCode: null } }
  })))
  return reply({ timeframe: 'this_month', fetchedAt: new Date().toISOString(), entries })
})
