import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const source = readFileSync('src/lib/dashboardAnalytics.ts', 'utf8')
const compiled = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } })
const lib = {}
new Function('exports', compiled.outputText)(lib)
const { chartData, compareToAverage, followerBalance, datesThrough, standoutPosts, monthlyPublicationCounts } = lib
const now = new Date('2026-12-15T12:00:00')
const post = (id, day, likes, extra = {}) => ({ id, publishedAt: day + 'T09:00:00', likes, comments:0, saves:0, shares:0, views:0, ...extra })
const items = [
  post('a','2026-11-19',99), post('b','2026-12-13',1,{comments:2, saves:2, shares:1}),
  post('c','2026-12-15',0), post('d','2026-12-16',95), post('e','2027-01-19',100),
]
test('el histórico y la media excluyen el futuro y las fechas no válidas', () => {
  const result = chartData([...items,post('x','invalid',80)], now, 'all', '2026-12-15')
  assert.deepEqual(result.months,['2026-12','2026-11'])
  assert.deepEqual(result.points.map(p=>p.post.id),['a','b','c'])
  assert.equal(result.average,35)
  assert.equal(chartData(items,now,'2026-11','2026-12-15').average,99)
})
test('intervalos inclusivos, mes, año y fecha de referencia independiente', () => {
  assert.deepEqual([1,3,7,14,21].map(n=>datesThrough('2027-01-02',n)),
    ['2027-01-02','2026-12-31','2026-12-27','2026-12-20','2026-12-13'])
  const result = chartData(items,now,'3','2026-12-15')
  assert.equal(result.points.length,2)
  assert.equal(result.average,3)
  assert.equal(chartData(items,now,'1','2026-12-13').average,6)
  assert.equal(chartData(items,now,'7','2026-11-03').average,null)
})
test('desviación con signo, igualdad y media nula o cero', () => {
  assert.deepEqual(compareToAverage(6,4),{difference:2,percent:50})
  assert.deepEqual(compareToAverage(1,4),{difference:-3,percent:-75})
  assert.deepEqual(compareToAverage(2,2),{difference:0,percent:0})
  assert.deepEqual(compareToAverage(0,0),{difference:0,percent:null})
  assert.equal(compareToAverage(2,null),null)
})
test('sin datos no equivale a cero y las sumas parciales se identifican', () => {
  const result = chartData([
    post('a','2026-12-13',null,{comments:null,saves:null,shares:null}),
    post('b','2026-12-13',0),post('c','2026-12-13',2,{saves:null}),
  ],now,'all','2026-12-15')
  assert.deepEqual(result.points.map(p=>p.total),[0,2])
  assert.equal(result.missing,1)
  assert.equal(result.partial,true)
  assert.equal(result.average,1)
})
test('el saldo exige lecturas distintas dentro del período y admite bajas y cero', () => {
  const readings = [{date:'2026-11-10',followers:41},{date:'2026-12-14',followers:34},{date:'2026-12-15',followers:34}]
  assert.equal(followerBalance(readings,'2026-12-15',1),null)
  assert.equal(followerBalance(readings,'2026-12-15',30).net,0)
  assert.equal(followerBalance(readings,'2026-12-15').net,-7)
})
test('el mes actual respeta el calendario local y excluye publicaciones futuras', () => {
  const months = monthlyPublicationCounts(items,now)
  assert.equal(months.length,12)
  assert.equal(months.at(-1).key,'2026-12')
  assert.equal(months.at(-1).count,2)
  assert.equal(monthlyPublicationCounts(items,new Date(2027,0,1)).at(-1).key,'2027-01')
})
test('las estrellas agrupan logros por publicación y respetan empates positivos', () => {
  const stars=standoutPosts([post('a','2026-11-10',3,{views:40,comments:1}),post('b','2026-12-10',3)])
  assert.equal(stars.length,2)
  assert.deepEqual(stars[0].reasons,['Más comentarios','Más visualizaciones','Más likes'])
  assert.deepEqual(stars[1].reasons,['Más likes'])
  assert.deepEqual(standoutPosts([post('z','2026-12-10',0)]),[])
})
