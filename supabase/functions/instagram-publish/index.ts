import { admin, headers, json, userFor } from '../_shared/drive.ts'

class PublicationError extends Error {}

const graph = 'https://graph.facebook.com/' + (Deno.env.get('META_GRAPH_VERSION') || 'v24.0')
const db = admin()
type Order = { content_id: string; account_id: string; authorized_by: string }

async function meta(token: string, route: string, params?: Record<string, string>) {
  const response = await fetch(graph + '/' + route, {
    method: params ? 'POST' : 'GET', headers: { Authorization: 'Bearer ' + token },
    body: params ? new URLSearchParams(params) : undefined, signal: AbortSignal.timeout(15000),
  })
  const result = await response.json()
  if (!response.ok || result.error) throw new PublicationError('Meta no confirmó la operación.')
  return result
}

async function prepare(owner: string, accountId: string, contentId: string) {
  const { data: account } = await db.from('instagram_accounts').select('instagram_user_id')
    .eq('id', accountId).eq('user_id', owner).eq('auth_provider','facebook').eq('connection_status','connected').single()
  if (!account?.instagram_user_id) throw new PublicationError('Conecta una cuenta avanzada de Instagram.')
  const { data: post } = await db.from('editorial_content').select('media_path,media_kind,description,updated_at')
    .eq('id', contentId).eq('account_id', accountId).eq('status','scheduled').single()
  if (!post?.media_path?.startsWith(accountId + '/')) throw new PublicationError('Abre la publicación y adjunta el archivo para Instagram.')
  if (!['image','video'].includes(post.media_kind) || post.description.length > 2200) throw new PublicationError('Revisa el formato y el texto.')
  const { data: credentials } = await db.from('instagram_connection_tokens').select('access_token').eq('account_id',accountId).single()
  if (!credentials?.access_token) throw new PublicationError('Falta la autorización de Meta.')
  const token = credentials.access_token
  const permissions = await meta(token,'me/permissions')
  if (!permissions.data?.some((p: {permission:string;status:string}) => p.permission === 'instagram_content_publish' && p.status === 'granted')) {
    throw new PublicationError('Vuelve a autorizar la cuenta con permiso de publicación en Meta.')
  }
  const { data } = await db.storage.from('editorial-files').createSignedUrl(post.media_path, 3600)
  if (!data?.signedUrl) throw new PublicationError('El archivo no está disponible.')
  return { token, post, url: data.signedUrl, instagramId: account.instagram_user_id }
}

async function send(order: Order) {
  let attempted = false
  try {
    const { token, post, url, instagramId } = await prepare(order.authorized_by, order.account_id, order.content_id)
    const container = await meta(token, instagramId + '/media', {
      caption: post.description,
      ...(post.media_kind === 'image' ? { image_url: url } : { media_type:'REELS', video_url: url }),
    })
    if (!container.id) throw new PublicationError('Sin contenedor')
    const deadline = Date.now() + 75000
    while (true) {
      const { status_code } = await meta(token, container.id + '?fields=status_code')
      if (status_code === 'FINISHED') break
      if (status_code !== 'IN_PROGRESS' || Date.now() >= deadline) throw new PublicationError('Formato o espera')
      await new Promise(resolve => setTimeout(resolve, 5000))
    }
    // Desde aquí, una respuesta perdida exige conciliación, nunca un reintento automático.
    attempted = true
    const publication = await meta(token, instagramId + '/media_publish', { creation_id: container.id })
    if (!publication.id) throw new PublicationError('Respuesta incierta')
    const { error } = await db.rpc('complete_publication', { item: order.content_id, media: publication.id })
    if (error) throw error
  } catch {
    const { error } = await db.from('publication_orders').update({ state: attempted ? 'review' : 'failed' })
      .eq('content_id', order.content_id).eq('state','sending')
    if (error) throw error
  }
}

Deno.serve(async request => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: headers(request) })
  if (request.method !== 'POST') return json(request, { error: 'Método no permitido.' }, 405)
  const secret = Deno.env.get('RADAR_PUBLISH_SECRET')
  if (!secret || Deno.env.get('RADAR_PUBLISH_ENABLED') !== 'true') {
    return json(request, { error: 'La publicación automática todavía no está habilitada.' }, 503)
  }
  if (request.headers.get('x-publication-secret') === secret) {
    const { data, error } = await db.rpc('claim_publication')
    if (error) return json(request,{error:'No se pudo consultar la agenda.'},500)
    if (data?.[0]) await send(data[0])
    return json(request, { processed: data?.length ?? 0 })
  }
  const user = await userFor(request)
  if (!user) return json(request, { error:'Sesión no válida.' }, 401)
  const { accountId, contentId, version, zone } = await request.json().catch(() => ({}))
  if (![accountId,contentId,version,zone].every(v => typeof v === 'string' && v)) return json(request,{error:'Solicitud incorrecta.'},400)
  try {
    const { post } = await prepare(user.id, accountId, contentId)
    if (post.updated_at !== version) return json(request, { error:'La publicación cambió. Revísala antes de autorizar.' },409)
    const { data, error } = await db.rpc('authorize_publication', {
      owner_id:user.id, account:accountId, item:contentId, version_at:version, zone,
    })
    if (error || data !== contentId) {
      const known = ['Programador inactivo','Renueva la autorización de Meta','Horario pasado, inexistente o ambiguo','Zona modificada','Orden existente']
      return json(request,{error: known.includes(error?.message ?? '') ? error!.message : 'Revisa la fecha y los permisos de la publicación.'},409)
    }
    return json(request,{authorized:data})
  } catch (error) {
    return json(request, { error: error instanceof PublicationError ? error.message : 'No se pudo validar la publicación.' }, 400)
  }
})
