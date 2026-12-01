import { memo } from 'react'
import type { ReactNode } from 'react'
import { HeroSkyline } from './HeroSkyline'

interface CatalogHeroProps {
  title: string
  lead: string
  /** El buscador lo pone el container. */
  children: ReactNode
  /** Atajos debajo del buscador (casas, departamentos…): los arma el container. */
  shortcuts?: ReactNode
}

/**
 * Dumb: portada del catálogo como el "Hero banner" del template "Rent & Buy": ciudad de noche de fondo,
 * título blanco a la izquierda y el buscador en una tarjeta blanca a la derecha.
 */
export const CatalogHero = memo(function CatalogHero({
  title,
  lead,
  children,
  shortcuts,
}: CatalogHeroProps) {
  return (
    <div className="catalog-hero">
      <HeroSkyline />
      <div className="catalog-hero__inner">
        <div className="catalog-hero__text">
          <p className="catalog-hero__eyebrow">Casas y departamentos en Santa Cruz</p>
          <h1 className="catalog-hero__title">{title}</h1>
          <p className="catalog-hero__lead">{lead}</p>
        </div>
        <div className="catalog-hero__search">
          {children}
          {shortcuts && <div className="catalog-hero__shortcuts">{shortcuts}</div>}
        </div>
      </div>
    </div>
  )
})
