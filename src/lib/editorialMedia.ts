import { supabase } from './supabase'

export const bucket = 'editorial-files'

export async function uploadVisual(accountId: string, source: string | File, kind: 'image' | 'video') {
  const blob = typeof source === 'string' ? await fetch(source).then(result => {
    if (!result.ok) throw new Error('Archivo caducado')
    return result.blob()
  }) : source
  const types = kind === 'image' ? ['image/jpeg'] : ['video/mp4','video/quicktime']
  if (!types.includes(blob.type) || !blob.size) {
    const error = new Error('Para Instagram selecciona un JPEG, MP4 o MOV que coincida con el formato elegido.')
    error.name = 'VisualError'
    throw error
  }
  const path = accountId + '/' + crypto.randomUUID()
  const { error } = await supabase.storage.from(bucket).upload(path, blob, { contentType: blob.type })
  if (error) throw error
  return path
}
