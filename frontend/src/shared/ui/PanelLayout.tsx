import type { ReactNode } from 'react'

interface PanelLayoutProps {
  /** Nombre del panel, arriba del menú ("Panel de agente", "Administración"). */
  title: string
  /** Etiqueta accesible del menú: la usan los lectores de pantalla y los tests. */
  navLabel: string
  /** Los enlaces los pone el container: este componente no conoce el router. */
  nav: ReactNode
  children: ReactNode
}

/**
 * Dumb: panel con menú lateral y contenido (estilo TailAdmin). En pantallas chicas el menú pasa
 * arriba y se desliza de costado.
 */
export function PanelLayout({ title, navLabel, nav, children }: PanelLayoutProps) {
  return (
    <div className="panel">
      <aside className="panel__sidebar">
        <p className="panel__title">{title}</p>
        <p className="panel__group" aria-hidden="true">
          Menú
        </p>
        <nav className="panel__nav" aria-label={navLabel}>
          {nav}
        </nav>
      </aside>
      <div className="panel__content">{children}</div>
    </div>
  )
}
