import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

function harness({ account = { id: 'a', instagram_user_id: 'ig', auth_provider: 'facebook' }, fail = false } = {}) {
  let handler, calls = 0
  const admin = { auth: { getUser: async () => ({ data: { user: { id: 'owner' } }, error: null }) }, from(table) {
    const chain = { select: () => chain, eq: () => chain, maybeSingle: async () => ({ data: table === 'instagram_accounts' ? account : { access_token: 'secret', expires_at: null }, error: null }) }
    return chain
  } }
  const env = { SUPABASE_URL: 'https://test.example', SUPABASE_SERVICE_ROLE_KEY: 'test', APP_ORIGIN: 'https://radar.example' }
  const fetcher = async (url) => { calls++; const metric = url.searchParams.get('metric'); return new Response(JSON.stringify(fail ? { error: { code: 100 } } : { data: [{ name: metric, total_value: { breakdowns: [{ results: [{ dimension_values: ['Madrid'], value: 42 }] }] } }] }), { status: fail ? 400 : 200 }) }
  const source = readFileSync('supabase/functions/instagram-audience-insights/index.ts', 'utf8')
  const compiled = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } })
  new Function('require', 'Deno', 'fetch', 'exports', compiled.outputText)(() => ({ createClient: () => admin }), { env: { get: (name) => env[name] }, serve: (fn) => { handler = fn } }, fetcher, {})
  return { request: (auth = 'Bearer test') => handler(new Request('https://test.example', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(auth ? { Authorization: auth } : {}) }, body: JSON.stringify({ accountId: 'a' }) })), calls: () => calls }
}
test('consulta grupos y dimensiones de manera agregada', async () => { const h = harness(); const response = await h.request(); const body = await response.json(); assert.equal(response.status, 200); assert.equal(h.calls(), 12); assert.equal(body.entries.length, 12); assert.deepEqual(body.entries[0].values, [{ label: 'Madrid', value: 42 }]); assert.ok(!JSON.stringify(body).includes('secret')) })
test('una métrica rechazada queda no disponible, no como cero', async () => { const body = await (await harness({ fail: true }).request()).json(); assert.equal(body.entries[0].values, null); assert.equal(body.entries[0].errorCode, 100) })
test('rechaza sesiones ausentes y cuentas no accesibles', async () => { const noSession = harness(); assert.equal((await noSession.request('')).status, 401); assert.equal(noSession.calls(), 0); const noAccount = harness({ account: null }); assert.equal((await noAccount.request()).status, 404); assert.equal(noAccount.calls(), 0) })
