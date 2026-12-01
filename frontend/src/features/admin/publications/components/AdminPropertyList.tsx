import { memo, useState } from 'react'
import type { ReactNode } from 'react'
import type { PropertySummary, PropertyTransition } from '../../../../core/models/listing'
import {
  formatPrice,
  OPERATION_LABELS,
  PROPERTY_TYPE_LABELS,
} from '../../../../shared/format/property'
import { Button } from '../../../../shared/ui/Button'
import { PropertyStatusBadge } from '../../../agent/properties-admin/components/PropertyStatusBadge'
import { availableAdminActions } from '../adminActions'

interface AdminPropertyListProps {
  properties: PropertySummary[]
  /** Nombre del agente de cada publicación; si no se conoce, se muestra "Agente sin nombre". */
  agentName: (agentId: string | null | undefined) => string
  /** El enlace a editar: lo arma el container, este componente no conoce las rutas. */
  editLink: (property: PropertySummary) => ReactNode
  pendingPropertyId: string | null
  onTransition: (propertyId: string, transition: PropertyTransition) => void
  onDelete: (propertyId: string) => void
}

/** Dumb: las publicaciones de todos los agentes, con su agente, estado y lo que el admin puede hacer. */
export const AdminPropertyList = memo(function AdminPropertyList({
  properties,
  agentName,
  editLink,
  pendingPropertyId,
  onTransition,
  onDelete,
}: AdminPropertyListProps) {
  return (
    <ul className="row-list" aria-label="Publicaciones">
      {properties.map((property) => (
        <li key={property.id} className="card row-card">
          <div className="row-card__head">
            <div>
              <h2 className="row-card__title">{editLink(property)}</h2>
              <p className="row-card__meta">
                {PROPERTY_TYPE_LABELS[property.propertyType]} en{' '}
                {OPERATION_LABELS[property.operationType].toLowerCase()} · {property.zone}
              </p>
              <p className="row-card__meta">Agente: {agentName(property.agentId)}</p>
              <p className="row-card__price">
                {formatPrice(property.price, property.operationType)}
              </p>
            </div>
            <PropertyStatusBadge status={property.status} />
          </div>
          <AdminActions
            property={property}
            busy={pendingPropertyId === property.id}
            onTransition={onTransition}
            onDelete={onDelete}
          />
        </li>
      ))}
    </ul>
  )
})

interface AdminActionsProps {
  property: PropertySummary
  busy: boolean
  onTransition: (propertyId: string, transition: PropertyTransition) => void
  onDelete: (propertyId: string) => void
}

/** Eliminar no tiene vuelta atrás: pide confirmar en la misma fila. */
function AdminActions({ property, busy, onTransition, onDelete }: AdminActionsProps) {
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const actions = availableAdminActions(property.status)
  if (actions.length === 0) return null

  if (confirmingDelete) {
    return (
      <div className="confirm-bar">
        <p>Eliminar el borrador &quot;{property.title}&quot; y sus fotos no se puede deshacer.</p>
        <div className="action-bar">
          <Button
            disabled={busy}
            onClick={() => {
              setConfirmingDelete(false)
              onDelete(property.id)
            }}
          >
            Sí, eliminar
          </Button>
          <Button variant="secondary" onClick={() => setConfirmingDelete(false)}>
            No, volver
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="action-bar">
      {actions.map((action) => (
        <Button
          key={action.kind === 'delete' ? 'delete' : action.transition}
          variant="secondary"
          disabled={busy}
          aria-label={`${action.label}: ${property.title}`}
          onClick={() =>
            action.kind === 'delete'
              ? setConfirmingDelete(true)
              : onTransition(property.id, action.transition)
          }
        >
          {action.label}
        </Button>
      ))}
    </div>
  )
}
