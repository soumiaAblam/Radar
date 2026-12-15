import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function json(body: Record<string, unknown>, status = 200, origin = '') {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': origin, ...corsHeaders },
  })
}

async function sha256(value: string) {
  const bytes = new TextEncoder().encode(value)
  const hash = await crypto.subtle.digest('SHA-256', bytes)
  return [...new Uint8Array(hash)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

Deno.serve(async (request) => {
  const appOrigin = Deno.env.get('APP_ORIGIN') ?? ''
  const requestOrigin = request.headers.get('Origin') ?? ''
  const allowedOrigin = requestOrigin === appOrigin || requestOrigin === 'https://radar-git-feature-radar-evolucion-integral-ablam1.vercel.app' || requestOrigin === 'http://localhost:5173' || requestOrigin === 'http://127.0.0.1:5173'
    ? requestOrigin
    : appOrigin

  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: { 'Access-Control-Allow-Origin': allowedOrigin, ...corsHeaders } })
  }

  if (request.method !== 'POST') {
    return json({ error: 'Método no permitido.' }, 405, allowedOrigin)
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const metaAppId = Deno.env.get('META_APP_ID')
  const redirectUri = Deno.env.get('META_REDIRECT_URL')

  if (!supabaseUrl || !serviceRoleKey || !metaAppId || !redirectUri || !appOrigin) {
    return json({ error: 'Falta configurar la función de Instagram.' }, 500, allowedOrigin)
  }

  const authorization = request.headers.get('Authorization')
  const accessToken = authorization?.replace(/^Bearer\s+/i, '')

  if (!accessToken) {
    return json({ error: 'Necesitas una sesión de RADAR para conectar una cuenta.' }, 401, allowedOrigin)
  }

  const admin = createClient(supabaseUrl, serviceRoleKey)
  const { data: userData, error: userError } = await admin.auth.getUser(accessToken)

  if (userError || !userData.user) {
    return json({ error: 'La sesión de RADAR ya no es válida.' }, 401, allowedOrigin)
  }

  const isDemoAccount = userData.user.email?.toLowerCase() === (Deno.env.get('DEMO_ACCOUNT_EMAIL') ?? 'demo@demo.com').toLowerCase()
  let accountId: string | undefined
  let connectionIntent = 'standard'
  try {
    const body = await request.json() as { connectionIntent?: string; accountId?: string }
    accountId = body.accountId
    if (body.connectionIntent === 'additional_advanced') connectionIntent = 'additional_advanced'
  } catch {
    // El flujo normal no necesita cuerpo.
  }

  if (isDemoAccount && connectionIntent !== 'additional_advanced') {
    return json({ error: 'Para Retorika_Academy usa el enlace exclusivo de su propietaria. Las cuentas extra deben iniciarse como conexión avanzada.' }, 403, allowedOrigin)
  }

  if (accountId) {
    const { data: target, error } = await admin.from('instagram_accounts').select('username')
      .eq('user_id', userData.user.id).eq('id', accountId).eq('auth_provider', 'facebook').maybeSingle()
    if (error || !target || target.username.toLowerCase() === 'retorika_academy') {
      return json({ error: 'Cuenta no disponible.' }, 403, allowedOrigin)
    }
  }
  const state = `${crypto.randomUUID()}${crypto.randomUUID().replaceAll('-', '')}`
  const { error: stateError } = await admin.from('instagram_oauth_states').insert({
    user_id: userData.user.id,
    target_account_id: accountId ?? null,
    state_hash: await sha256(state),
    connection_intent: connectionIntent,
    expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
  })

  if (stateError) {
    return json({ error: 'No se ha podido preparar la autorización de Instagram.' }, 500, allowedOrigin)
  }

  const version = Deno.env.get('META_GRAPH_VERSION') ?? 'v24.0'
  const parameters = new URLSearchParams({
    client_id: metaAppId,
    redirect_uri: redirectUri,
    response_type: 'code',
    state,
    scope: 'instagram_basic,instagram_manage_insights,pages_show_list,pages_read_engagement,business_management' + (Deno.env.get('RADAR_PUBLISH_ENABLED') === 'true' ? ',instagram_content_publish' : ''),
    auth_type: 'rerequest',
    return_scopes: 'true',
  })
  const loginConfigurationId = Deno.env.get('META_LOGIN_CONFIGURATION_ID')

  if (loginConfigurationId) {
    parameters.set('config_id', loginConfigurationId)
  }

  return json({ authorizationUrl: `https://www.facebook.com/${version}/dialog/oauth?${parameters.toString()}` }, 200, allowedOrigin)
})
