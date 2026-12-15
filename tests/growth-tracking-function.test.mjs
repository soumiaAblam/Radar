import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

function harness({ account = { id: 'a' }, status = 200, evidenceId = 'goal:a', title = 'Revisar contenido' } = {}) {
  let handler, calls = 0
  const chain = { select: () => chain, eq: () => chain, maybeSingle: async () => ({ data: account, error: null }) }
  const admin = { auth: { getUser: async () => ({ data: { user: { id: 'u' } }, error: null }) }, from: () => chain }
  const env = { SUPABASE_URL: 'https://example.test', SUPABASE_SERVICE_ROLE_KEY: 'test', GEMINI_API_KEY: 'test' }
  const analysis = { summary: 'Revisa tus objetivos', recommendations: [{ title, evidenceId, hypothesis: 'Puede mejorar' }], tasks: [{ title, description: 'Revisar la agenda', priority: 'alta', evidenceId, recommendedDate: '2026-12-15' }] }
  const fetcher = async () => { calls++; return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(analysis) }] } }] }), { status }) }
  const compiled = ts.transpileModule(readFileSync('supabase/functions/instagram-growth-tracking/index.ts', 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText
  new Function('require', 'Deno', 'fetch', 'exports', compiled)(() => ({ createClient: () => admin }), { env: { get: (name) => env[name] }, serve: (fn) => { handler = fn } }, fetcher, {})
  return { request: (auth = 'Bearer x') => handler(new Request('https://example.test', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(auth ? { Authorization: auth } : {}) }, body: JSON.stringify({ accountId: 'a', today: '2026-12-15', facts: [{ id: 'goal:a', evidence: 'Progreso observado' }] }) })), calls: () => calls }
}
test('genera seguimiento con una referencia verificable', async () => { const h = harness(); const response = await h.request(); assert.equal(response.status, 200); assert.equal((await response.json()).analysis.tasks.length, 1) })
test('rechaza solicitudes sin sesión o sin cuenta autorizada', async () => { const noSession = harness(); assert.equal((await noSession.request('')).status, 401); assert.equal(noSession.calls(), 0); const noAccount = harness({ account: null }); assert.equal((await noAccount.request()).status, 404); assert.equal(noAccount.calls(), 0) })
test('rechaza referencias inventadas y cifras generadas por IA', async () => { assert.equal((await harness({ evidenceId: 'inventado' }).request()).status, 502); assert.equal((await harness({ title: 'Mejora 35%' }).request()).status, 502) })
test('comunica un límite de cuota sin inventar resultados', async () => { const response = await harness({ status: 429 }).request(); assert.equal(response.status, 502); assert.match((await response.json()).error, /cuota/i) })
