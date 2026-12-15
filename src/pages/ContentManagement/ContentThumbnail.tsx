import Icon from '../../components/Icon'
import { bucket } from '../../lib/editorialMedia'
import { useEffect, useState } from 'react'
import { ensureDemoSession, supabase } from '../../lib/supabase'
import type { ContentItem } from '../../lib/contentManagement'

const cache = new Map<string, Promise<string | null>>()

export default function ContentThumbnail({ item, accountId }: { item: ContentItem; accountId: string }) {
  const [media, setMedia] = useState<{ path: string; url: string }>()
  const signed = media && item.media_path === media.path ? media.url : null
  useEffect(() => {
    let active = true
    const path = item.media_path
    if (path?.startsWith(accountId + '/')) {
      void supabase.storage.from(bucket).createSignedUrl(path, 600).then(({ data }) => {
        if (active && data) setMedia({ path, url: data.signedUrl })
      })
    }
    return () => { active = false }
  }, [accountId, item.media_path])
  const [failedManual, setFailedManual] = useState(false)
  const [preview, setPreview] = useState<string | null>(null)
  useEffect(() => { setFailedManual(false); setPreview(null) }, [item.id, item.thumbnail_url, item.drive_file_id])
  useEffect(() => {
    if (item.media_path || (item.thumbnail_url && !failedManual) || !item.drive_file_id) return
    let active = true
    const key = `${accountId}:${item.id}:${item.drive_file_id}:${item.drive_url}`
    let pending = cache.get(key)
    if (!pending) {
      pending = ensureDemoSession().then(async () => {
        const { data, error } = await supabase.functions.invoke('drive-thumbnail', { body: { accountId, contentId: item.id } })
        return !error && typeof data?.thumbnail === 'string' && /^data:image\/(jpeg|png|webp|gif);base64,/.test(data.thumbnail) ? data.thumbnail as string : null
      }).catch(() => null)
      if (cache.size >= 300) cache.delete(cache.keys().next().value!)
      cache.set(key, pending)
    }
    void pending.then((value) => { if (active) setPreview(value) })
    return () => { active = false }
  }, [accountId, item.id, item.drive_file_id, item.drive_url, item.thumbnail_url, failedManual, item.media_path])
  if (item.media_path) return <span className="cm-thumb">{signed ? item.media_kind === 'image' ?
    <img alt="" src={signed}/> : <video src={signed} preload="metadata" muted playsInline/> :
    <Icon name={item.media_kind === 'image' ? 'post' : 'video'}/>}</span>
  const source = item.thumbnail_url && !failedManual ? item.thumbnail_url : preview
  return <span className="cm-thumb">{source ? <img src={source} alt="" loading="lazy" onError={() => { if (source === item.thumbnail_url) setFailedManual(true); else setPreview(null) }} /> : <span role="img" aria-label="Vista previa no disponible"><Icon name={item.media_kind === 'image' ? 'post' : 'video'}/></span>}</span>
}
