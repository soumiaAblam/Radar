import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const source = readFileSync('supabase/functions/instagram-publish/index.ts','utf8').replace(/^import .*\n/,'')
const {outputText} = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None } })

// El handler no tiene acceso ni a las credenciales ni a la red del equipo.
function fixture({ enabled=true, permission=true, worker=false, kind='image', uncertain=false, stale=false }={}) {
  const calls = [], writes = []
  const env = { RADAR_PUBLISH_SECRET:'test', RADAR_PUBLISH_ENABLED:String(enabled) }
  const tables = {
    instagram_accounts: {instagram_user_id:'ig'},
    instagram_connection_tokens: {access_token:'example'},
    editorial_content: {media_path:'account/file', media_kind:kind, description:'Caption', updated_at:stale?'old':'v1'},
  }
  const db = {
    storage:{from:()=>({createSignedUrl:async()=>({data:{signedUrl:'https://example.test/asset'}})})},
    from(table) {
      return {
        select(){return this},eq(){return this},
        update(data){writes.push(data.state);return this},
        single(){return {data:tables[table]}},
      }
    },
    rpc(name,args) {
      writes.push(name)
      if(name==='claim_publication') return {data:[{account_id:'account',content_id:'content',authorized_by:'user'}]}
      if(name==='authorize_publication')return {data:args.item}
      return {data:null}
    },
  }
  const fakeFetch=async (url,options)=>{
    const endpoint = url.split('/').at(-1).split('?')[0]
    calls.push({endpoint,body:options.body})
    if(endpoint==='permissions')return Response.json({data:permission?[{permission:'instagram_content_publish',status:'granted'}]:[]})
    if(endpoint==='media')return Response.json({id:'container'})
    if(endpoint==='container')return Response.json({status_code:'FINISHED'})
    if(endpoint==='media_publish' && uncertain)throw Error('Respuesta perdida')
    if(endpoint==='media_publish')return Response.json({id:'result'})
    throw Error('Solicitud inesperada')
  }
  let handler
  const deno={env:{get:key=>env[key]},serve:callback=>{handler=callback}}
  new Function('Deno','admin','headers','json','userFor','fetch',outputText)(
    deno,()=>db,()=>({}),(_request,body,status=200)=>({body,status}),async()=>({id:'user'}),fakeFetch,
  )
  const run=()=>handler(new Request('https://example.test',{method:'POST',
    headers:worker?{'x-publication-secret':'test'}:{},
    body:JSON.stringify({accountId:'account',contentId:'content',version:'v1',zone:'Europe/Madrid'})}))
  return {run,calls,writes}
}

test('sin programador configurado no se ofrece una autorización ficticia',async()=>{
  const f=fixture({enabled:false})
  assert.equal((await f.run()).status,503)
  assert.deepEqual(f.writes,[])
})
test('autorizar valida permisos y versión, persiste y no ejecuta la publicación',async()=>{
  const f=fixture()
  assert.equal((await f.run()).body.authorized,'content')
  assert.deepEqual(f.writes,['authorize_publication'])
  assert.deepEqual(f.calls.map(c=>c.endpoint),['permissions'])
  for(const settings of [{permission:false},{stale:true}]){
    const denied=fixture(settings)
    assert.ok((await denied.run()).status>=400)
    assert.deepEqual(denied.writes,[])
  }
})
test('solo el trabajador publica imágenes o vídeos tras confirmar el contenedor',async()=>{
  for(const kind of ['image','video']){
    const f=fixture({worker:true,kind})
    await f.run()
    assert.deepEqual(f.calls.map(c=>c.endpoint),['permissions','media','container','media_publish'])
    assert.equal(f.calls[1].body.get(kind+'_url'),'https://example.test/asset')
    assert.equal(f.calls[3].body.get('creation_id'),'container')
    assert.deepEqual(f.writes,['claim_publication','complete_publication'])
  }
})
test('la incertidumbre tras enviar requiere revisión y no se reintenta',async()=>{
  const f=fixture({worker:true,uncertain:true})
  await f.run()
  assert.deepEqual(f.writes,['claim_publication','review'])
  assert.equal(f.calls.filter(c=>c.endpoint==='media_publish').length,1)
  const denied=fixture({worker:true,permission:false})
  await denied.run()
  assert.deepEqual(denied.writes,['claim_publication','failed'])
})
