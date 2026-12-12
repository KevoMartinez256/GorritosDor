'use client'
import { useEffect, useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import { checkVideoFile, MAX_SHOW_VIDEO_BYTES, MAX_SHOW_VIDEO_MB } from '@/lib/show-media'
import type { Category } from '@/lib/admin-types'
import type { ShowConfig, ShowMode, ShowState } from '@/lib/show-types'

type VideoTarget = 'idle' | 'category' | 'thanks' | 'commercial'
type UploadStatus = {
  field: string
  file: string
  phase: 'checking' | 'preparing' | 'uploading' | 'success' | 'error'
  message: string
}

export default function Control({ categories }: { categories: Category[] }) {
  const [state, setState] = useState<ShowState | null>(null)
  const [config, setConfig] = useState<ShowConfig>({ idle: '', videos: {} })
  const [index, setIndex] = useState(0)
  const [origin, setOrigin] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('Cargando el control…')
  const [uploadStatus, setUploadStatus] = useState<UploadStatus | null>(null)
  const [rotateConfirmed, setRotateConfirmed] = useState(false)
  const [winnerConfirmed, setWinnerConfirmed] = useState(false)
  const [volume, setVolume] = useState(100)
  const category = categories[index]
  const slides = /^(serie|evento)$/i.test(category?.name.trim() ?? '')
  const link = state && origin ? `${origin}/show#${state.token}` : ''
  const dirty = !!state && JSON.stringify(config) !== JSON.stringify(state.config)
  async function refresh() {
    const res = await fetch('/api/admin/show', { cache: 'no-store' })
    const data = await res.json()
    if (!res.ok) throw new Error(data.error)
    setState(data)
    setConfig(data.config)
    setUploadStatus(null)
    setVolume(data.config.volume ?? 100)
    return data as ShowState
  }
  useEffect(() => {
    setOrigin(location.origin)
    void refresh().then(() => setMessage('Control conectado. La vista previa está silenciada.')).catch(e => setMessage(e.message))
  }, [])
  async function command(body: Record<string, unknown>) {
    if (!state) return
    setBusy(true)
    try {
      const res = await fetch('/api/admin/show', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, revision: state.revision }) })
      const data = await res.json()
      if (!res.ok) {
        if (res.status === 409) await refresh()
        throw new Error(data.error)
      }
      setState(data)
      if (body.action === 'config') {
        setConfig(data.config)
        setUploadStatus(null)
      }
      if (body.action === 'audio') {
        setVolume(data.config.volume ?? 100)
        setConfig(current => ({ ...current, volume: data.config.volume, muted: data.config.muted }))
      }
      setMessage(body.action === 'scene' ? 'Escena enviada a OBS.' : 'Cambios guardados.')
      setWinnerConfirmed(false)
      setRotateConfirmed(false)
    } catch (e) { setMessage(e instanceof Error ? e.message : 'No se pudo enviar. Actualiza el control para comprobar el estado.') }
    finally { setBusy(false) }
  }
  function scene(mode: ShowMode, newSnapshot = false) { void command({ action: 'scene', mode, categoryId: category.id, newSnapshot }) }
  function videoField(target: VideoTarget, commercialId?: string) {
    if (target === 'idle') return target
    return `${target}:${target === 'commercial' ? commercialId : category.id}`
  }
  async function upload(file: File, target: VideoTarget, commercialId?: string) {
    if (busy || !state) return
    const categoryId = category.id
    const field = videoField(target, commercialId)
    const updateUpload = (phase: UploadStatus['phase'], message: string) => {
      setUploadStatus({ field, file: file.name, phase, message })
    }
    setBusy(true)
    updateUpload('checking', 'Comprobando el video…')
    try {
      if (file.size > MAX_SHOW_VIDEO_BYTES) throw new Error(`El archivo supera el límite de ${MAX_SHOW_VIDEO_MB} MB del panel.`)
      await checkVideoFile(file)
      updateUpload('preparing', 'Preparando la subida…')
      const res = await fetch('/api/admin/show/upload', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: file.type, size: file.size }), signal: AbortSignal.timeout(30_000) })
      const data = await res.json().catch(() => null)
      if (!res.ok || !data?.path || !data?.token || !data?.url) {
        throw new Error(data?.error || 'El servidor no pudo preparar la subida. Vuelve a intentarlo.')
      }
      const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false, autoRefreshToken: false } })
      updateUpload('uploading', 'Subiendo a Storage… Mantén esta página abierta.')
      const { error } = await db.storage.from('awards-media').uploadToSignedUrl(data.path, data.token, file, { contentType: file.type })
      if (error) {
        if (/\b413\b|too large|size limit|maximum allowed size|entity too large/i.test(`${error.message} ${'statusCode' in error ? error.statusCode : ''}`)) {
          throw new Error('El archivo supera el límite de Supabase Storage. Revisa el límite global y el del bucket awards-media.')
        }
        throw new Error(error.message)
      }
      setConfig(current => target === 'idle' ? { ...current, idle: data.url }
        : target === 'commercial' ? { ...current, commercials: current.commercials?.map(c => c.id === commercialId ? { ...c, url: data.url } : c) }
        : target === 'thanks' ? { ...current, thanks: { ...current.thanks, [categoryId]: data.url } }
        : { ...current, videos: { ...current.videos, [categoryId]: data.url } })
      updateUpload('success', 'Video subido. Pulsa «Guardar videos» para aplicarlo.')
    } catch (e) {
      const detail = e instanceof Error && e.name === 'TimeoutError'
        ? 'El servidor tardó demasiado en responder. Inténtalo de nuevo.'
        : e instanceof Error ? e.message : 'Inténtalo de nuevo.'
      updateUpload('error', `No se pudo subir el video. ${detail}`)
    }
    finally { setBusy(false) }
  }
  function videoInput(label: string, target: VideoTarget, commercialId?: string) {
    const field = videoField(target, commercialId)
    const current = uploadStatus?.field === field ? uploadStatus : null
    const pending = current && ['checking', 'preparing', 'uploading'].includes(current.phase)
    const statusId = `upload-status-${field}`
    return <>
      <input aria-label={label} aria-describedby={statusId} type="file" accept="video/mp4,video/webm" disabled={busy || !state} onChange={e => {
        const file = e.currentTarget.files?.[0]
        e.currentTarget.value = ''
        if (file) void upload(file, target, commercialId)
      }} />
      <div id={statusId} role="status" aria-atomic="true">
        {current && <p style={{ overflowWrap: 'anywhere', color: current.phase === 'error' ? '#ffb4a8' : undefined }}>
          <strong>{current.file}</strong> · {current.message}
        </p>}
      </div>
      {pending && <progress aria-label={current.message} style={{ width: '100%' }} />}
    </>
  }
  if (!category) return <p>No hay categorías disponibles.</p>
  return <><p className="admin-eyebrow">04 / DIRECCIÓN DE LA GALA</p><h1>El escenario,<br /><em>a tu ritmo.</em></h1>
    <p role="status" className="admin-panel">{message}</p>
    <div className="studio-grid"><section className="admin-panel studio-settings">
      <h2>Control de escenas</h2><label>Categoría<select disabled={busy} value={index} onChange={e => { setIndex(Number(e.target.value)); setWinnerConfirmed(false) }}>{categories.map((c, i) => <option value={i} key={c.id}>{String(i + 1).padStart(2, '0')} · {c.name}</option>)}</select></label>
      <label>Volumen en OBS · {volume}%<input type="range" min="0" max="100" step="1" value={volume} disabled={busy || !state} onChange={e => setVolume(Number(e.target.value))} /></label>
      <button className="admin-button" disabled={busy || !state || volume === (state.config.volume ?? 100)} onClick={() => void command({ action: 'audio', volume, muted: state?.config.muted ?? false })}>Aplicar volumen</button>
      <button className="admin-button" aria-pressed={state?.config.muted ?? false} disabled={busy || !state} onClick={() => void command({ action: 'audio', volume, muted: !(state?.config.muted ?? false) })}>{state?.config.muted ? 'Activar sonido' : 'Silenciar video'}</button>
      <p>El audio se aplica a todos los videos, incluidos agradecimientos y comerciales. La vista previa está silenciada.</p>
      <p>La selección prepara la categoría. Los botones la muestran en OBS.</p>
      <button className="admin-button" disabled={busy || !state} onClick={() => scene('idle')}>01 · Idle / espera</button>
      <button className="admin-button" disabled={busy || !state} onClick={() => scene('category')}>02 · Mostrar categoría</button>
      {slides ? <button className="admin-button primary" disabled={busy || !state} onClick={() => void command({ action: 'scene', mode: 'category', mediaKind: 'slides', categoryId: category.id })}>03 · Presentar proyectos y creadores</button>
        : <button className="admin-button" disabled={busy || !state?.config.videos[category.id] || dirty} onClick={() => scene('video')}>03 · Reproducir nominados desde el inicio</button>}
      <p>{slides ? 'Cada proyecto aparece durante 8 segundos. Al terminar vuelve al idle.' : 'Al terminar el video, la pantalla vuelve al idle automáticamente.'}</p>
      <button className="admin-button primary" disabled={busy || !state} onClick={() => scene('results')}>04 · Mostrar porcentajes</button>
      <label style={{ display: 'flex', gap: 10, alignItems: 'center' }}><input style={{ width: 'auto' }} type="checkbox" checked={winnerConfirmed} onChange={e => setWinnerConfirmed(e.target.checked)} />Listo para revelar {category.name}</label>
      <button className="admin-button primary" disabled={busy || !state || !winnerConfirmed} onClick={() => scene('winner')}>05 · Revelar ganador</button>
      <button className="admin-button" disabled={busy || dirty || !state?.config.thanks?.[category.id]} onClick={() => void command({ action: 'scene', mode: 'video', mediaKind: 'thanks', categoryId: category.id })}>06 · Reproducir agradecimiento</button>
      <p>Mostrar porcentajes prepara las barras en 0 %. Revelar ganador inicia 8 segundos de suspenso y termina con los porcentajes reales del mismo corte. Con la votación abierta se indica líder provisional. Los empates se muestran juntos.</p>
      <button className="admin-button" disabled={busy || !state} onClick={() => { if (confirm('¿Tomar un nuevo corte y preparar las barras en 0 % en OBS?')) scene('results', true) }}>Tomar nuevo corte y preparar porcentajes</button>
      <button className="admin-button" disabled={busy} onClick={() => { if (!dirty || confirm('¿Descartar los enlaces sin guardar y actualizar el control?')) void refresh().then(() => setMessage('Control actualizado.')).catch(e => setMessage(e.message)) }}>Actualizar control</button>
    </section><section className="admin-panel">
      <h2>Vista previa · audio silenciado</h2>
      {link && <iframe title="Vista previa OBS" src={`${origin}/show?preview=1#${state!.token}`} style={{ width: '100%', aspectRatio: '16 / 9', border: 0, borderRadius: 16 }} allow="autoplay; fullscreen" />}
      <p>Última orden enviada: <strong>{state?.payload.mode ?? '—'}</strong>{state?.payload.category ? ` · ${state.payload.category.name}` : ''}</p>
      <h2>Enlace privado para OBS</h2>
      <p>Agrega una fuente «Navegador» de 1920 × 1080 y pega este enlace. Activa «Controlar audio mediante OBS» para mezclar el sonido. Usa MP4 H.264/AAC o WebM compatible con tu navegador.</p>
      <input aria-label="Enlace OBS" readOnly value={link} style={{ width: '100%', padding: 12 }} />
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', margin: '18px 0' }}><button className="admin-button" disabled={!link} onClick={() => void navigator.clipboard.writeText(link).then(() => setMessage('Enlace copiado. Compártelo con quien maneje OBS.')).catch(() => setMessage('Selecciona y copia el enlace del campo.'))}>Copiar enlace</button><a className="admin-button" href={link || undefined} target="_blank" rel="noreferrer">Abrir pantalla ↗</a></div>
      <p>Quien tenga el enlace podrá ver la escena proyectada. En un navegador normal puede ser necesario pulsar «Activar reproducción y audio».</p>
      <label><input type="checkbox" checked={rotateConfirmed} onChange={e => setRotateConfirmed(e.target.checked)} /> Quiero invalidar el enlace anterior</label><button className="admin-button" disabled={busy || !state || !rotateConfirmed} onClick={() => void command({ action: 'rotate' })}>Generar nuevo enlace</button>
    </section></div>
    <section className="admin-panel studio-settings" style={{ marginTop: 24 }}><h2>Videos de la premiación</h2><p>Sube MP4 o WebM de hasta {MAX_SHOW_VIDEO_MB} MB, según el límite de Storage. También puedes pegar un enlace de YouTube o una URL HTTPS directa.</p>
      <label>Idle general<input disabled={busy} value={config.idle} placeholder="Enlace de YouTube o https://…/idle.mp4" onChange={e => setConfig({ ...config, idle: e.target.value })} /></label>
      {videoInput('Subir idle', 'idle')}
      {!slides && <><label>Video de {category.name}<input disabled={busy} value={config.videos[category.id] ?? ''} placeholder="Enlace de YouTube o https://…/nominados.mp4" onChange={e => setConfig({ ...config, videos: { ...config.videos, [category.id]: e.target.value } })} /></label>
      {videoInput('Subir video de nominados', 'category')}</>}
      <label>Agradecimiento de {category.name}<input disabled={busy} value={config.thanks?.[category.id] ?? ''} placeholder="Enlace de YouTube o https://…/agradecimiento.mp4" onChange={e => setConfig({ ...config, thanks: { ...config.thanks, [category.id]: e.target.value } })} /></label>
      {videoInput('Subir agradecimiento', 'thanks')}
      <p>Selecciona arriba la categoría del ganador ausente y guarda su video. Se reproduce únicamente al pulsar «Reproducir agradecimiento».</p>
      <h2>Comerciales</h2>
      <p>Añade los comerciales que necesites. Guarda los cambios antes de reproducir; al terminar regresan al idle.</p>
      {(config.commercials ?? []).map((commercial, i) => <fieldset key={commercial.id} style={{ border: '1px solid #34545c', padding: 18, borderRadius: 12 }}>
        <legend>Comercial {i + 1}</legend>
        <label>Nombre<input disabled={busy} maxLength={120} value={commercial.name} onChange={e => setConfig({ ...config, commercials: config.commercials?.map(c => c.id === commercial.id ? { ...c, name: e.target.value } : c) })} /></label>
        <label>Video<input disabled={busy} value={commercial.url} placeholder="Enlace de YouTube o https://…/comercial.mp4" onChange={e => setConfig({ ...config, commercials: config.commercials?.map(c => c.id === commercial.id ? { ...c, url: e.target.value } : c) })} /></label>
        {videoInput(`Subir video de ${commercial.name}`, 'commercial', commercial.id)}
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 12 }}>
          <button className="admin-button primary" disabled={busy || dirty || !state?.config.commercials?.find(c => c.id === commercial.id)?.url} onClick={() => void command({ action: 'scene', mode: 'video', mediaKind: 'commercial', commercialId: commercial.id })}>Reproducir comercial</button>
          <button className="admin-button" disabled={busy} onClick={() => { if (confirm(`¿Quitar ${commercial.name} de la lista?`)) setConfig({ ...config, commercials: config.commercials?.filter(c => c.id !== commercial.id) }) }}>Quitar de la lista</button>
        </div>
      </fieldset>)}
      <button className="admin-button" disabled={busy || !state} onClick={() => setConfig({ ...config, commercials: [...(config.commercials ?? []), { id: crypto.randomUUID(), name: `Comercial ${(config.commercials?.length ?? 0) + 1}`, url: '' }] })}>+ Añadir comercial</button>
      <button className="admin-button primary" disabled={busy || !state || !dirty} onClick={() => void command({ action: 'config', config })}>Guardar videos{dirty ? ' · cambios pendientes' : ''}</button>
      <p>Videos configurados: {categories.filter(c => config.videos[c.id]).length} / {categories.length}. Si todavía no tienes idle, aparece la portada animada de los premios.</p>
    </section></>
}
