import { admin, headers, json, userFor } from '../_shared/drive.ts'

Deno.serve(async request => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: headers(request) })
  if (request.method !== 'POST') return json(request, { error: 'Método no permitido' }, 405)
  const user = await userFor(request)
  if (!user) return json(request, { error: 'Sesión caducada' }, 401)
  const { target, operation } = await request.json().catch(() => ({}))
  if (!target || !['delete', 'unlink'].includes(operation)) return json(request, { error: 'Acción incorrecta' }, 400)
  const { data, error } = await admin().rpc('manage_instagram_account', { owner_id: user.id, target, operation })
  if (error || data !== target) return json(request, { error: 'Cuenta no disponible' }, 403)
  return json(request, { id: target })
})
