import { memo } from 'react'
import { gatewayUrl } from '../../../core/config'
import { CloseIcon, PinIcon } from '../../../shared/ui/icons'
import type { ZoneCount } from '../catalogView'

interface ZoneChipsProps {
  /** Zonas de los resultados que se ven, con cuántas propiedades tiene cada una. */
  zones: ZoneCount[]
  /** Lo que se buscó en el campo Zona, si se buscó algo. */
  activeZone?: string
  onPick: (zone: string) => void
  onClear: () => void
}

/**
 * Dumb: atajos para filtrar por una zona de los resultados (círculos con la foto de una propiedad de la zona,
 * como "Explore our listings" del template), o quitar el filtro de zona.
 */
export const ZoneChips = memo(function ZoneChips({
  zones,
  activeZone,
  onPick,
  onClear,
}: ZoneChipsProps) {
  if (activeZone) {
    return (
      <div className="zone-filter">
        <button type="button" className="zone-filter__chip" onClick={onClear}>
          Zona: {activeZone}
          <CloseIcon className="zone-filter__icon" />
          <span className="visually-hidden">(quitar filtro)</span>
        </button>
      </div>
    )
  }
  if (zones.length < 2) return null
  return (
    <section className="zone-picker" aria-labelledby="zone-picker-title">
      <h2 id="zone-picker-title" className="zone-picker__title">
        Explora por zona
      </h2>
      <div className="zone-chips" role="group" aria-label="Filtrar por zona">
        {zones.map(({ zone, count, coverImageUrl }) => (
          <button key={zone} type="button" className="zone-chip" onClick={() => onPick(zone)}>
            <span className="zone-chip__photo" aria-hidden="true">
              {coverImageUrl ? (
                <img src={gatewayUrl(coverImageUrl)} alt="" loading="lazy" />
              ) : (
                <PinIcon className="zone-chip__pin" />
              )}
            </span>
            <span className="zone-chip__name">{zone}</span>
            <span className="zone-chip__count">
              {count === 1 ? '1 propiedad' : `${count} propiedades`}
            </span>
          </button>
        ))}
      </div>
    </section>
  )
})
