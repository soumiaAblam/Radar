import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const source = readFileSync('src/lib/publicationAnalytics.ts','utf8')
const lib = {}
const {outputText} = ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}})
new Function('exports',outputText)(lib)
const filters = {format:'all', topic:'all', period:'all', sort:'views'}
const post = (id,views,format='reel') => ({id,views,format,topic:'Consejos',title:'Tema '+id,engagement:0,saves:0})

test('filtra la muestra completa antes de paginar y ordena con ausentes al final',()=>{
  const all = Array.from({length:600},(_,id)=>post(id,id))
  all.push(post(601,NaN))
  const sorted = lib.filterAndSortPublications(all,filters)
  assert.equal(sorted[0].views,599)
  assert.equal(sorted.at(-2).views,0)
  assert.ok(Number.isNaN(sorted.at(-1).views))
  assert.equal(lib.filterAndSortPublications(all,{...filters,search:'TEMA 555'})[0].id,555)
})
test('conserva empates y excluye tasas sin denominador',()=>{
  const all = [post(1,0),post(2,30),post(3,30),post(4,5),post(5,NaN)]
  assert.deepEqual(lib.publicationRanking(all,'views').map(item=>item.rank),[1,1,3])
  assert.deepEqual(lib.engagementSample(all).map(item=>item.id),[2,3,4])
  assert.equal(lib.calculateEngagement({likes:1,comments:1,saves:3,shares:1,views:200}),3)
})
test('los máximos comparan medias de grupos repetidos y omiten empates',()=>{
  const rows = [post(1,0),post(2,10),post(3,5,'image'),post(4,5,'image'),post(5,999,'carousel')]
  const byFormat = row => row.format
  assert.equal(lib.leadingGroup(rows,byFormat,'views'),null)
  rows[0].views=2
  assert.deepEqual(lib.leadingGroup(rows,byFormat,'views'),{label:'reel',count:2,average:6})
  assert.equal(lib.leadingGroup(rows.slice(0,2),byFormat,'views'),null)
})

test('busca en títulos y temas sin tildes y conserva la ñ', () => {
  const rows = [{...post(1,20), title:'Cómo enseñar', topic:'Comunicación'}]
  for (const search of ['COMO', 'comunicacion', 'enseñar']) {
    assert.equal(lib.filterAndSortPublications(rows, {...filters, search}).length, 1)
  }
  assert.equal(lib.filterAndSortPublications(rows, {...filters, search:'ensenar'}).length, 0)
})
