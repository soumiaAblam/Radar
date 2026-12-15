import { supabase } from '../../lib/supabase'
import type { PublicationRecord } from '../../types/publication'

export type MediaMap = Record<string, Pick<PublicationRecord, 'mediaUrl' | 'thumbnailUrl'>>

export async function loadMedia(account: string, ids: string[], signal: AbortSignal): Promise<MediaMap> {
  const { data,error } = await supabase.from('media_metrics')
    .select('id,media_url,thumbnail_url').eq('account_id',account).in('id',ids).abortSignal(signal)
  if (error && !['42703','PGRST204'].includes(error.code)) throw error
  const result: MediaMap = Object.fromEntries(ids.map(id => [id, {mediaUrl:null,thumbnailUrl:null}]))
  for (const row of data ?? []) result[row.id] = {mediaUrl:row.media_url ?? null,thumbnailUrl:row.thumbnail_url ?? null}
  return result
}
