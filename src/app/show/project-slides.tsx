'use client'
import { useEffect, useState } from 'react'
import type { Category } from '@/lib/admin-types'
import './project-slides.css'

const studio = ['Chaparritas Studios', '/chaparritaspng.png']
const base = '/nominees/2026/'
const kevo = ['Don_Kevo_', base + 'history/don_kevo_.png']
const projects: [RegExp, string[][]][] = [
  [/paradise/i, [kevo, studio]],
  [/chapamon/i, [['ElNaiti_', base + 'history/elnaiti_.png'], studio]],
  [/bingo/i, [['elhalehhh', base + 'authors/elhalehhh.jpg'], ['daliavisionn', base + 'authors/daliavisionn.jpg']]],
  [/hardcore/i, [['ekcorp', base + 'authors/ekcorp_1.jpg']]],
  [/valorant/i, [kevo, studio]],
  [/summer/i, [['cylantrox', base + 'authors/cylantrox.png']]],
  [/uhc/i, [['AnnCovers', base + 'authors/anncoveers.png']]],
  [/horror/i, [['brisu_sama', base + 'authors/brisu_sama.png']]],
]

export default function ProjectSlides({ category, start, offset, finish }: {
  category: Category; start?: string; offset: number; finish: () => void
}) {
  const count = category.nominees.length
  const [epoch] = useState(() => Date.parse(start || '') || Date.now() + offset)
  const [index, setIndex] = useState(() => Math.max(0, Math.floor((Date.now() + offset - epoch) / 8000)))
  useEffect(() => {
    if (index >= count) { finish(); return }
    const timer = window.setTimeout(() => setIndex(i => i + 1), Math.max(0, epoch + (index + 1) * 8000 - Date.now() - offset))
    return () => window.clearTimeout(timer)
  }, [index, count, epoch, offset, finish])
  const project = category.nominees[index]
  if (!project) return null
  const people = projects.find(([pattern]) => pattern.test(project.display_name))?.[1]
    ?? (project.ext?.credits ?? []).map(c => [c.name, ''])
  return <>
    <header className="show-brand"><img src="/chaparritaspng.png" alt="" /><span>Gorritos D’or<small>AWARDS / 2026</small></span></header>
    <div className="project-deck" key={project.id}>
      <div className="project-art">{project.avatar_url && <img src={project.avatar_url} alt="" />}</div>
      <div className="project-copy">
        <div>{category.name}　 /　 0{index + 1} DE 0{count}</div>
        <h1>{project.display_name}</h1>
        <div>{people.length > 1 ? 'CREADORES' : 'CREADOR'}</div>
        {people.map(([name, src]) => <strong key={name}>{src && <img src={src} alt="" onError={e => { e.currentTarget.hidden = true }} />}{name}</strong>)}
      </div>
    </div>
    <div className="project-steps">{category.nominees.map((n,i) => <span key={n.id} className={i === index ? 'current' : ''} />)}</div>
  </>
}
