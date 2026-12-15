import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
const code = ts.transpileModule(readFileSync('src/lib/growthPlan.ts', 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText
const api = {}; new Function('exports', 'require', code)(api, () => ({ madridDay: (date = new Date()) => date.toISOString().slice(0, 10) }))
const post = (date, format = 'reel', source = 'instagram') => ({ id: `${date}-${format}`, publishedAt: `${date}T12:00:00Z`, format, source })
test('define semana de lunes a domingo y días completos', () => { const r = api.planRange('week', '2026-12-17'); assert.deepEqual([r.start, r.end, r.completedDays, r.remainingDays], ['2026-12-14', '2026-12-20', 3, 4]) })
test('no inventa objetivos cuando falta historial en alguno de los períodos', () => { assert.deepEqual(api.historicSuggestions([post('2026-12-10')], 'week', '2026-12-17'), []) })
test('propone valores observados sin inventar porcentajes ni historias', () => { const posts = [post('2026-12-10'), post('2026-12-03'), post('2026-11-26'), post('2026-11-19')]; const suggestions = api.historicSuggestions(posts, 'week', '2026-12-17'); assert.deepEqual(suggestions.find((g) => g.metric === 'reel').samples, [1, 1, 1, 1]); assert.equal(suggestions.find((g) => g.metric === 'reel').recommended, 1); assert.ok(!suggestions.some((g) => g.metric === 'story')) })
test('cuenta días únicos y excluye publicaciones manuales', () => { const posts = [post('2026-12-15', 'reel'), post('2026-12-15', 'carousel'), post('2026-12-16', 'reel', 'manual')]; assert.equal(api.observed(posts, 'active_days', '2026-12-14', '2026-12-20'), 1); assert.equal(api.observed(posts, 'reel', '2026-12-14', '2026-12-20'), 1) })
test('no proyecta datos manuales puntuales y permite metas superadas', () => { const r = api.planRange('week', '2026-12-17'); const goal = { target: 10, mode: 'manual' }; assert.equal(api.goalState(goal, 5, r).forecast, null); assert.equal(api.goalState(goal, 11, r).status, 'Objetivo superado'); assert.equal(api.goalState(goal, null, r).status, 'Datos insuficientes') })
test('proyecta solo con días completos y distingue ritmo', () => { const r = api.planRange('week', '2026-12-17'); const state = api.goalState({ target: 7, mode: 'auto' }, 4, r, 3); assert.equal(state.status, 'Según lo previsto'); assert.equal(state.forecast, 7) })
