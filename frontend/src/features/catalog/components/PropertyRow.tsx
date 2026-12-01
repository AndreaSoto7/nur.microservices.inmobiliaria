import { memo, useState } from 'react'
import { Link } from 'react-router'
import { gatewayUrl } from '../../../core/config'
import type { PropertySummary } from '../../../core/models/listing'
import {
  formatPrice,
  OPERATION_LABELS,
  PROPERTY_TYPE_LABELS,
} from '../../../shared/format/property'
import { AreaIcon, BathIcon, BedIcon, HouseIcon, PinIcon } from '../../../shared/ui/icons'
import { rowId } from '../catalogView'

interface PropertyRowProps {
  property: PropertySummary
  /** A dónde lleva la fila: lo decide el container, este componente no conoce las rutas. */
  href: string
  /** Se enciende junto con su marcador del mapa. */
  active: boolean
  onActivate: (propertyId: string | null) => void
}

/**
 * Dumb: una propiedad del catálogo como tarjeta del template "Rent & Buy": foto con las etiquetas encima,
 * título, zona, precio en rojo y una fila con dormitorios, baños y superficie.
 */
export const PropertyRow = memo(function PropertyRow({
  property,
  href,
  active,
  onActivate,
}: PropertyRowProps) {
  // Si la foto no carga, se muestra el mismo aviso que sin foto en vez de una imagen rota.
  const [imageFailed, setImageFailed] = useState(false)
  const specs = specsOf(property)

  return (
    <article
      id={rowId(property.id)}
      className={active ? 'property-row is-active' : 'property-row'}
      onMouseEnter={() => onActivate(property.id)}
      onMouseLeave={() => onActivate(null)}
      onFocus={() => onActivate(property.id)}
      onBlur={() => onActivate(null)}
    >
      <Link to={href} className="property-row__link">
        <div className="property-row__media">
          {property.coverImageUrl && !imageFailed ? (
            <img
              src={gatewayUrl(property.coverImageUrl)}
              alt={property.title}
              loading="lazy"
              onError={() => setImageFailed(true)}
            />
          ) : (
            <div className="media-placeholder" aria-hidden="true">
              <HouseIcon className="media-placeholder__icon" />
              Sin foto
            </div>
          )}
          <span className="property-row__tags">
            {property.status === 'RESERVED' && <span className="badge">Reservada</span>}
            <span className="property-row__tag">
              {PROPERTY_TYPE_LABELS[property.propertyType]} en{' '}
              {OPERATION_LABELS[property.operationType].toLowerCase()}
            </span>
          </span>
        </div>
        <div className="property-row__body">
          <h2 className="property-row__title">{property.title}</h2>
          <p className="property-row__zone">
            <PinIcon className="property-row__zone-icon" />
            {property.zone}
          </p>
          <p className="property-row__price">
            {formatPrice(property.price, property.operationType)}
          </p>
          {specs.length > 0 && (
            <ul className="property-row__specs" aria-label="Características">
              {specs.map(({ key, text, Icon }) => (
                <li key={key}>
                  <Icon className="property-row__spec-icon" />
                  {text}
                </li>
              ))}
            </ul>
          )}
        </div>
      </Link>
    </article>
  )
})

interface Spec {
  key: string
  text: string
  Icon: typeof BedIcon
}

function specsOf(property: PropertySummary): Spec[] {
  const specs: Spec[] = []
  if (property.bedrooms != null)
    specs.push({
      key: 'bedrooms',
      text: plural(property.bedrooms, 'dormitorio', 'dormitorios'),
      Icon: BedIcon,
    })
  if (property.bathrooms != null)
    specs.push({
      key: 'bathrooms',
      text: plural(property.bathrooms, 'baño', 'baños'),
      Icon: BathIcon,
    })
  if (property.areaM2 != null)
    specs.push({ key: 'area', text: `${property.areaM2} m²`, Icon: AreaIcon })
  return specs
}

function plural(count: number, singular: string, pluralForm: string): string {
  return `${count} ${count === 1 ? singular : pluralForm}`
}
