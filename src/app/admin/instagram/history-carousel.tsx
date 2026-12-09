'use client'

import { useEffect, useRef, useState } from 'react'
import type { Category } from '@/lib/admin-types'

const winners = [
  { login: 'don_kevo_', name: 'don_kevo_', awards: 7 },
  { login: 'esmehsv', name: 'Esmehsv', awards: 3 },
  { login: 'luakatt_', name: 'luakatt_', awards: 2 },
  { login: 'thekrisrules', name: 'TheKrisRules', awards: 3 },
  { login: 'soyphirio', name: 'SoyPhirio', awards: 2, photo: '/nominees/2026/soyphirio-creador.png' },
  { login: 'alfonsolucionez', name: 'AlfonSolucioneZ', awards: 2 },
]

const coverQuestions: Record<number, string> = {
  0: '¿Quiénes tienen más Gorritos de Oro?',
  3: '¿Qué serie ganó dos años consecutivos?',
  4: '¿Qué creador ganó dos años consecutivos?',
  6: '¿Cuántos votos hacen historia?',
  8: '¿Quién acumula más nominaciones?',
}
const filenames = ['premiados-1-portada', 'premiados-2-dato', 'paradise-2-dato', 'paradise-1-portada', 'soyphirio-1-portada', 'soyphirio-2-dato', 'votos-1-portada', 'votos-2-dato', 'don-kevo-1-portada', 'don-kevo-2-dato', 'gracias-por-votar']

function loadImage(source: string): Promise<HTMLImageElement | null> {
  return new Promise(resolve => {
    const image = new Image()
    const timeout = setTimeout(() => resolve(null), 15000)
    image.onload = () => { clearTimeout(timeout); resolve(image) }
    image.onerror = () => { clearTimeout(timeout); resolve(null) }
    image.src = source
  })
}

function text(context: CanvasRenderingContext2D, value: string, x: number, y: number, size: number, width = 940, serif = false) {
  do { context.font = `${size--}px ${serif ? 'Georgia' : 'Arial'}` }
  while (context.measureText(value).width > width && size > 12)
  context.fillText(value, x, y)
}

function portrait(context: CanvasRenderingContext2D, image: HTMLImageElement, x: number, y: number, width: number, height: number) {
  const scale = Math.max(width / image.width, height / image.height)
  context.drawImage(image, x + (width - image.width * scale) / 2, y + (height - image.height * scale) / 2, image.width * scale, image.height * scale)
}

export default function HistoryCarousel({ categories, year }: { categories: Category[]; year: string }) {
  const [slide, setSlide] = useState(10)
  const [blur, setBlur] = useState(3)
  const [opacity, setOpacity] = useState(35)
  const [preview, setPreview] = useState('')
  const [busy, setBusy] = useState(true)
  const [warning, setWarning] = useState('')
  const [retry, setRetry] = useState(0)
  const cache = useRef(new Map<string, HTMLImageElement>())

  useEffect(() => {
    let cancelled = false
    async function render() {
      setBusy(true)
      setWarning('')
      try {
        async function image(source: string) {
          if (cache.current.has(source)) return cache.current.get(source)!
          const loaded = await loadImage(source)
          if (loaded) cache.current.set(source, loaded)
          return loaded
        }
        const nominees = [...new Map(categories.flatMap(category => category.nominees).filter(nominee => nominee.avatar_url).map(nominee => [nominee.avatar_url, nominee])).values()]
        const [photos, faces, logo, paradise] = await Promise.all([
          Promise.all(nominees.map(nominee => image(nominee.avatar_url!.startsWith('/nominees/') ? nominee.avatar_url! : `/api/admin/portrait/${nominee.id}`))),
          Promise.all(winners.map(winner => image(winner.photo || `/nominees/2026/history/${winner.login}.png`))),
          image('/chaparritaspng.png'),
          slide === 2 ? Promise.all([
            image('/nominees/2026/history/paradise3.jpg'),
            image('/nominees/2026/history/paradise4.png'),
          ]) : Promise.resolve([]),
        ])
        const flags = slide === 10 ? await Promise.all(['mx', 'co', 've', 'ar', 'cl'].map(code => image(`/campaign/flags/${code}.png`))) : []
        if (cancelled) return
        const canvas = document.createElement('canvas')
        canvas.width = 1080
        canvas.height = 1350
        const context = canvas.getContext('2d')!
        context.fillStyle = '#061c24'
        context.fillRect(0, 0, 1080, 1350)
        const available = photos.filter((photo): photo is HTMLImageElement => !!photo)
        context.save()
        context.filter = `blur(${blur}px)`
        context.globalAlpha = opacity / 100
        for (let index = 0; index < 48 && available.length; index++) {
          const x = index % 6 * 196 - 60 + Math.floor(index / 6) % 2 * 35
          const y = Math.floor(index / 6) * 184 - 35
          context.save()
          context.beginPath()
          context.roundRect(x, y, 178, 164, 14)
          context.clip()
          portrait(context, available[index % available.length], x, y, 178, 164)
          context.restore()
        }
        context.restore()
        const shade = context.createLinearGradient(0, 0, 0, 1350)
        shade.addColorStop(0, '#061c2470')
        shade.addColorStop(.5, '#061c24cc')
        shade.addColorStop(1, '#061c24ef')
        context.fillStyle = shade
        context.fillRect(0, 0, 1080, 1350)
        context.strokeStyle = '#eed5a060'
        context.strokeRect(28, 28, 1024, 1294)
        if (logo) {
          const scale = Math.min(66 / logo.width, 84 / logo.height)
          context.drawImage(logo, 60, 55, logo.width * scale, logo.height * scale)
        }
        context.textAlign = 'center'
        context.fillStyle = '#eed5a0'
        text(context, 'Gorritos D’or', 540, 110, 66, 760, true)
        context.fillStyle = '#a9c7ca'
        text(context, `A W A R D S  /  ${year}`, 540, 153, 20)

        if (slide === 10) {
          context.fillStyle = '#78d7d1'
          text(context, 'VOTACIONES CERRADAS', 540, 270, 26)
          context.fillStyle = '#eed5a0'
          text(context, 'MUCHAS GRACIAS', 540, 390, 75, 960, true)
          text(context, 'POR VOTAR', 540, 490, 92, 960, true)
          context.fillStyle = '#f1f4ee'
          text(context, 'Tu elección ya es parte de nuestra historia.', 540, 555, 28)
          context.fillStyle = '#eed5a0'
          text(context, 'Nos vemos el 12 de diciembre', 540, 655, 44, 960, true)
          context.fillStyle = '#a9c7ca'
          text(context, 'SÁBADO · 2026 · GALA EN VIVO', 540, 705, 25)
          const times = [
            ['México · CDMX', '19:00'], ['Colombia', '20:00'],
            ['Venezuela', '21:00'], ['Argentina', '22:00'], ['Chile · Santiago', '22:00'],
          ]
          times.forEach(([country, time], i) => {
            const y = 755 + i * 82
            context.fillStyle = i === 0 ? '#214550' : '#12313bee'
            context.beginPath(); context.roundRect(145, y, 790, 70, 14); context.fill()
            if (flags[i]) context.drawImage(flags[i]!, 170, y + 13, 66, 44)
            context.textAlign = 'left'
            context.fillStyle = '#f1f4ee'
            text(context, country, 260, y + 46, 29, 455)
            context.textAlign = 'right'
            context.fillStyle = '#eed5a0'
            text(context, time, 900, y + 48, 38, 150, true)
          })
          context.textAlign = 'center'
          context.fillStyle = '#eed5a0'
          text(context, 'La comunidad eligió. Ahora toca celebrar.', 540, 1220, 29)
        } else if (coverQuestions[slide]) {
          context.fillStyle = '#78d7d1'
          text(context, 'LAS VOTACIONES SIGUEN ABIERTAS', 540, 490, 27)
          context.fillStyle = '#eed5a0'
          text(context, 'NO TE OLVIDES', 540, 625, 94, 940, true)
          text(context, 'DE VOTAR', 540, 750, 116, 940, true)
          context.fillStyle = '#f1f4ee'
          text(context, 'Tu elección también hace historia.', 540, 840, 32)
          context.fillStyle = '#eed5a0'
          text(context, coverQuestions[slide], 540, 1020, 34, 940, true)
          text(context, 'Desliza y descubre el dato curioso →', 540, 1080, 27)
          context.fillStyle = '#a9c7ca'
          text(context, 'Vota hasta el 11 de diciembre · 19:00 h CDMX', 540, 1205, 23)
        } else if (slide === 1) {
          context.fillStyle = '#78d7d1'
          text(context, 'UN DATO CURIOSO', 540, 225, 23)
          context.fillStyle = '#eed5a0'
          text(context, 'Los más premiados', 540, 290, 64, 940, true)
          context.fillStyle = '#a9c7ca'
          text(context, 'Gorritos de Oro acumulados en ediciones anteriores', 540, 332, 23)
          // Each row is one award total. People with equal totals share the same row.
          const rows = [
            { indexes: [0], y: 365, width: 310, height: 260 },
            { indexes: [1, 3], y: 645, width: 310, height: 220 },
            { indexes: [2, 4, 5], y: 885, width: 300, height: 235 },
          ]
          for (const row of rows) {
            const gap = 12
            const left = (1080 - row.indexes.length * row.width - (row.indexes.length - 1) * gap) / 2
            row.indexes.forEach((index, column) => {
              const winner = winners[index]
              const x = left + column * (row.width + gap)
              context.fillStyle = '#12313bee'
              context.beginPath()
              context.roundRect(x, row.y, row.width, row.height, 18)
              context.fill()
              context.strokeStyle = '#eed5a070'
              context.stroke()
              const size = row.indexes.length > 2 ? 100 : 112
              context.save()
              context.beginPath()
              context.arc(x + row.width / 2, row.y + 20 + size / 2, size / 2, 0, Math.PI * 2)
              context.clip()
              if (faces[index]) portrait(context, faces[index]!, x + (row.width - size) / 2, row.y + 20, size, size)
              else {
                context.fillStyle = '#eed5a0'
                text(context, winner.name.slice(0, 2).toUpperCase(), x + row.width / 2, row.y + 85, 38, size)
              }
              context.restore()
              context.fillStyle = '#f1f4ee'
              text(context, winner.name, x + row.width / 2, row.y + size + 50, 27, row.width - 16)
              context.fillStyle = '#eed5a0'
              text(context, `${winner.awards} Gorritos`, x + row.width / 2, row.y + row.height - 22, 30, row.width - 16, true)
            })
          }
          context.fillStyle = '#eed5a0'
          text(context, '¿Quién sumará otro este año? Tú eliges.', 540, 1190, 32, 940, true)
          context.fillStyle = '#f1f4ee'
          text(context, 'Las votaciones siguen abiertas.', 540, 1230, 24)
        } else if (slide === 2) {
          context.fillStyle = '#78d7d1'
          text(context, 'UN DATO CURIOSO', 540, 240, 24)
          context.fillStyle = '#eed5a0'
          text(context, 'Paradise hizo historia', 540, 320, 66, 940, true)
          context.fillStyle = '#f1f4ee'
          text(context, 'La única serie en ganar el Gorrito a', 540, 395, 32)
          text(context, 'Mejor Serie de Contenido', 540, 442, 38)
          context.fillStyle = '#eed5a0'
          text(context, 'dos años consecutivos.', 540, 496, 43, 940, true)
          paradise.forEach((photo, index) => {
            const x = 70 + index * 480
            context.save()
            context.beginPath()
            context.roundRect(x, 560, 460, 430, 22)
            context.clip()
            context.fillStyle = '#12313b'
            context.fillRect(x, 560, 460, 430)
            if (photo) {
              const scale = Math.min(420 / photo.width, 340 / photo.height)
              context.drawImage(photo, x + (460 - photo.width * scale) / 2, 580 + (340 - photo.height * scale) / 2, photo.width * scale, photo.height * scale)
            } else {
              context.fillStyle = '#a9c7ca'
              text(context, 'Imagen pendiente', x + 230, 760, 26, 420)
            }
            context.fillStyle = '#eed5a0'
            text(context, index === 0 ? 'PARADISE III' : 'PARADISE IV', x + 230, 963, 32, 420, true)
            context.restore()
            context.strokeStyle = '#eed5a060'
            context.beginPath()
            context.roundRect(x, 560, 460, 430, 22)
            context.stroke()
          })
          context.fillStyle = '#eed5a0'
          text(context, '¿Se vendrá el tercero?', 540, 1100, 64, 940, true)
          context.fillStyle = '#f1f4ee'
          text(context, 'Tú eliges. No te olvides de votar.', 540, 1180, 30)
        } else if (slide === 7) {
          context.fillStyle = '#78d7d1'
          text(context, 'UN DATO CURIOSO', 540, 240, 24)
          context.fillStyle = '#eed5a0'
          text(context, 'Cada voto hace historia', 540, 325, 62, 940, true)
          context.fillStyle = '#f1f4ee'
          text(context, 'Votos sumados entre todas las categorías', 540, 390, 29)
          const editions = [
            { label: 'PRIMERA EDICIÓN', total: 'Más de 150', y: 460 },
            { label: 'SEGUNDA EDICIÓN', total: '290', y: 730 },
          ]
          for (const edition of editions) {
            context.fillStyle = '#12313bee'
            context.beginPath()
            context.roundRect(150, edition.y, 780, 230, 22)
            context.fill()
            context.strokeStyle = '#eed5a060'
            context.stroke()
            context.fillStyle = '#78d7d1'
            text(context, edition.label, 540, edition.y + 48, 24)
            context.fillStyle = '#eed5a0'
            text(context, edition.total, 540, edition.y + 145, 86, 730, true)
            context.fillStyle = '#f1f4ee'
            text(context, 'votos', 540, edition.y + 195, 30)
          }
          context.fillStyle = '#eed5a0'
          text(context, '¿Cuántos habrá en la tercera?', 540, 1080, 53, 940, true)
          context.fillStyle = '#f1f4ee'
          text(context, 'Suma tu voto a esta edición.', 540, 1170, 32)
        } else {
          const isPhirio = slide === 5
          const face = faces[isPhirio ? 4 : 0]
          context.fillStyle = '#78d7d1'
          text(context, 'UN DATO CURIOSO', 540, 240, 24)
          context.fillStyle = '#eed5a0'
          text(context, isPhirio ? 'SoyPhirio va por el tercero' : 'Don Kevo, el más nominado', 540, 325, 62, 940, true)
          context.save()
          context.beginPath()
          context.roundRect(340, 385, 400, 400, 25)
          context.clip()
          context.fillStyle = '#12313b'
          context.fillRect(340, 385, 400, 400)
          if (face) portrait(context, face, 340, 385, 400, 400)
          else {
            context.fillStyle = '#eed5a0'
            text(context, isPhirio ? 'SP' : 'DK', 540, 610, 85, 380)
          }
          context.restore()
          context.fillStyle = '#f1f4ee'
          text(context, isPhirio ? 'Phirio · SoyPhirio' : 'Don Kevo · don_kevo_', 540, 840, 34)
          if (isPhirio) {
            text(context, 'Ha ganado Creador de Contenido', 540, 915, 35)
            context.fillStyle = '#eed5a0'
            text(context, 'dos años consecutivos.', 540, 975, 43, 940, true)
            text(context, '¿Se vendrá el tercero?', 540, 1090, 64, 940, true)
          } else {
            const stats = [{ x: 310, total: '12', label: 'NOMINACIONES' }, { x: 770, total: '7', label: 'GORRITOS GANADOS' }]
            for (const stat of stats) {
              context.fillStyle = '#eed5a0'
              text(context, stat.total, stat.x, 980, 100, 400, true)
              context.fillStyle = '#78d7d1'
              text(context, stat.label, stat.x, 1030, 25, 400)
            }
            context.fillStyle = '#eed5a0'
            text(context, '¿Sumará otro este año?', 540, 1120, 52, 940, true)
          }
          context.fillStyle = '#f1f4ee'
          text(context, 'Tú eliges. No te olvides de votar.', 540, 1200, 30)
        }
        context.fillStyle = '#a9c7ca'
        text(context, 'gorritos-dor.vercel.app', 540, 1285, 25)
        setPreview(canvas.toDataURL('image/png'))
        if (photos.some(photo => !photo) || faces.some(face => !face) || paradise.some(photo => !photo) || !logo) setWarning('Algunas fotos no cargaron. Puedes volver a cargar las imágenes.')
      } catch {
        if (!cancelled) { setPreview(''); setWarning('No se pudo generar la imagen. Intenta de nuevo.') }
      } finally {
        if (!cancelled) setBusy(false)
      }
    }
    void render()
    return () => { cancelled = true }
  }, [categories, year, slide, blur, opacity, retry])

  return <div className="studio-grid"><section className="admin-panel studio-settings">
    <label>Imagen del carrusel<select value={slide} onChange={event => setSlide(Number(event.target.value))}>
      <optgroup label="Cierre de votaciones"><option value={10}>Gracias por votar · Horarios de la gala</option></optgroup>
      <optgroup label="Los más premiados">
        <option value={0}>1 · Portada — Los más premiados</option>
        <option value={1}>2 · Dato — Los más premiados</option>
      </optgroup>
      <optgroup label="Paradise">
        <option value={3}>1 · Portada — Paradise</option>
        <option value={2}>2 · Dato — Paradise</option>
      </optgroup>
      <optgroup label="SoyPhirio · Dos años consecutivos">
        <option value={4}>1 · Portada — SoyPhirio</option>
        <option value={5}>2 · Dato — SoyPhirio</option>
      </optgroup>
      <optgroup label="Votos de las primeras ediciones">
        <option value={6}>1 · Portada — Votos</option>
        <option value={7}>2 · Dato — Votos</option>
      </optgroup>
      <optgroup label="Don Kevo · El más nominado">
        <option value={8}>1 · Portada — Don Kevo</option>
        <option value={9}>2 · Dato — Don Kevo</option>
      </optgroup>
    </select></label>
    <label>Difuminado del fondo<input type="range" min={0} max={12} value={blur} onChange={event => setBlur(Number(event.target.value))} /></label>
    <label>Intensidad de las fotos<input type="range" min={10} max={80} value={opacity} onChange={event => setOpacity(Number(event.target.value))} /></label>
    <p>Publicación vertical · 1080 × 1350. Cada dato tiene su propia portada. Descarga la portada y el dato del mismo tema para publicarlos juntos.</p>
    <p>Historial proporcionado por la organización. don_kevo_ tiene 7, Esmehsv y TheKrisRules tienen 3 cada uno, y luakatt_, SoyPhirio y AlfonSolucioneZ tienen 2 cada uno.</p>
    <button className="admin-button primary" disabled={busy || !preview} onClick={() => {
      const link = document.createElement('a')
      link.href = preview
      const filename = filenames[slide]
      link.download = `gorritos-${year}-${filename}.png`
      link.click()
    }}>Descargar PNG ↓</button>
    <button className="admin-button" disabled={busy} onClick={() => { cache.current.clear(); setRetry(value => value + 1) }}>Volver a cargar imágenes</button>
    <p role="status">{warning || (busy ? 'Preparando imagen…' : '')}</p>
  </section><section className="studio-preview" aria-busy={busy}>{preview && <img src={preview} alt={`Vista previa · ${filenames[slide]}`} style={{opacity: busy ? .4 : 1}} />}</section></div>
}
