import { memo } from 'react'
import type { ReactNode } from 'react'

interface AppFooterProps {
  brand: ReactNode
  /** Los enlaces los pone el container: este componente no conoce el router. */
  links: ReactNode
  /** Botón de la tarjeta "¿Buscas casa?". */
  searchAction: ReactNode
  /** Botón de la tarjeta "¿Eres agente?". */
  publishAction: ReactNode
  year: number
}

/**
 * Dumb: pie oscuro como el "Footer" del template "Rent & Buy": dos tarjetas rosadas con una acción cada una
 * y, debajo, la marca, los enlaces del catálogo y las zonas.
 */
export const AppFooter = memo(function AppFooter({
  brand,
  links,
  searchAction,
  publishAction,
  year,
}: AppFooterProps) {
  return (
    <footer className="app-footer">
      <div className="app-footer__ctas">
        <section className="footer-cta" aria-labelledby="footer-cta-search">
          <div className="footer-cta__text">
            <h2 id="footer-cta-search" className="footer-cta__title">
              ¿Buscas casa?
            </h2>
            <p>Filtra por zona, precio y características, y pide una visita al agente.</p>
          </div>
          {searchAction}
        </section>
        <section className="footer-cta" aria-labelledby="footer-cta-publish">
          <div className="footer-cta__text">
            <h2 id="footer-cta-publish" className="footer-cta__title">
              ¿Eres agente?
            </h2>
            <p>Publica tus propiedades y recibe las solicitudes de visita en tu panel.</p>
          </div>
          {publishAction}
        </section>
      </div>
      <div className="app-footer__inner">
        <div className="app-footer__about">
          {brand}
          <p>
            Casas y departamentos en venta y alquiler en Santa Cruz de la Sierra. Busca por zona,
            guarda tus favoritas y pide una visita al agente.
          </p>
        </div>
        <div className="app-footer__column">
          <h2 className="app-footer__heading">Explorar</h2>
          <nav aria-label="Pie de página" className="app-footer__links">
            {links}
          </nav>
        </div>
        <div className="app-footer__column">
          <h2 className="app-footer__heading">Zonas</h2>
          <p className="app-footer__text">Centro · Norte · Equipetrol · Las Palmas · Urubó</p>
        </div>
      </div>
      <p className="app-footer__legal">
        © {year} Plataforma Inmobiliaria · Proyecto de Ingeniería Web 3, NUR
      </p>
    </footer>
  )
})
