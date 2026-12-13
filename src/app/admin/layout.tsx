import { adminAccess } from '@/lib/admin'
import './admin.css'
import Link from 'next/link'

export const dynamic = 'force-dynamic'
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { allowed, status, obsOnly } = await adminAccess('obs')
  if (!allowed) return <main className="admin-shell"><Link href="/" className="admin-brand"><img src="/chaparritaspng.png" alt="Chaparritas" />Gorritos D’or</Link><div className="admin-panel"><p className="admin-eyebrow">ACCESO PRIVADO</p><h1>{status === 401 ? 'Entra con tu cuenta de administrador' : status === 503 ? 'No pudimos verificar el acceso' : 'Esta sección es solo para administradores'}</h1><p>Los resultados y el estudio de publicaciones están reservados al equipo de los premios.</p><a className="admin-button primary" href={status === 401 ? '/auth/login' : '/'}>{status === 401 ? 'Conectar con Twitch' : 'Volver al inicio'}</a></div></main>
  return <main className="admin-shell"><header className="admin-header"><a href={obsOnly ? "/admin/presentation" : "/admin"} className="admin-brand"><img src="/chaparritaspng.png" alt="Chaparritas" /><span>Gorritos D’or<small>AWARDS / 2026 · ADMIN</small></span></a><nav>{!obsOnly && <><a href="/admin/instagram">Instagram</a><a href="/admin/live">Resultados en vivo</a><a href="/admin/votes">Votos a detalle</a></>}<a href="/admin/presentation">Presentación OBS</a><Link href="/">Inicio ↗</Link></nav></header>{children}</main>
}
