import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
const code = ts.transpileModule(readFileSync('src/lib/dashboardAiAnalysis.ts', 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText
const api = {}; new Function('exports', 'require', code)(api, () => ({}))
test('mes actual compara solo días completos equivalentes', () => { const r = api.analysisRanges('this_month', '2026-12-15'); assert.deepEqual([r.start, r.end, r.previousStart, r.previousEnd, r.comparableDays], ['2026-12-01', '2026-12-14', '2026-11-01', '2026-11-14', 14]) })
test('meses de distinta duración usan solo días comunes', () => { const r = api.analysisRanges('last_month', '2026-04-15'); assert.deepEqual([r.start, r.end, r.previousStart, r.previousEnd, r.comparableEnd, r.comparableDays], ['2026-03-01', '2026-03-31', '2026-02-01', '2026-02-28', '2026-03-28', 28]) })
test('lunes no compara una semana incompleta con una semana completa', () => { const r = api.analysisRanges('this_week', '2026-12-14'); assert.equal(r.end, null); assert.equal(r.comparableDays, 0); assert.equal(r.previousEnd, null) })
test('calcula promedios sin transformar métricas ausentes en cero', () => { const post = (date, views) => ({ id: date, title: 'Post', publishedAt: `${date}T12:00:00Z`, format: 'reel', views, likes: null, comments: null, saves: null, shares: null, source: 'instagram' }); const d = api.analysisDataset([post('2026-12-14', 100), post('2026-12-13', null), post('2026-12-15', 900)], [], '7_days', '2026-12-15'); assert.equal(d.selected.count, 2); assert.equal(d.selected.viewsPerPost, 100); assert.equal(d.selected.savesPerPost, null); assert.equal(d.range.end, '2026-12-14') })
