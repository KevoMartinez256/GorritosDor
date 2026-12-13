import { adminAccess } from '@/lib/admin'
import { MAX_SHOW_VIDEO_BYTES, MAX_SHOW_VIDEO_MB } from '@/lib/show-media'
export async function POST(request: Request) {
  const { supabase, allowed, status } = await adminAccess('obs')
  const headers = { 'Cache-Control': 'private, no-store' }
  if (!allowed) return Response.json({ error: 'Acceso no autorizado' }, { status, headers })
  const body = await request.json().catch(() => null)
  if (!body || !['video/mp4', 'video/webm'].includes(body.type) || !Number.isInteger(body.size) || body.size <= 0) {
    return Response.json({ error: 'Selecciona un archivo MP4 o WebM válido.' }, { status: 400, headers })
  }
  if (body.size > MAX_SHOW_VIDEO_BYTES) {
    return Response.json({ error: `El panel admite videos de hasta ${MAX_SHOW_VIDEO_MB} MB. Para archivos mayores, pega un enlace HTTPS directo.` }, { status: 413, headers })
  }
  const path = `2026/${crypto.randomUUID()}.${body.type === 'video/mp4' ? 'mp4' : 'webm'}`
  const { data, error } = await supabase.storage.from('awards-media').createSignedUploadUrl(path)
  if (error) {
    console.error('No se pudo preparar la subida a awards-media', error)
    return Response.json({ error: 'No se pudo preparar la subida. Revisa que el bucket awards-media exista y permita subir archivos.' }, { status: 503, headers })
  }
  const { data: publicUrl } = supabase.storage.from('awards-media').getPublicUrl(path)
  return Response.json({ path, token: data.token, url: publicUrl.publicUrl }, { headers })
}
