import type { PropertyStatus, PropertyTransition } from '../../../core/models/listing'

export type AdminAction =
  | { kind: 'transition'; transition: PropertyTransition; label: string }
  | { kind: 'delete'; label: string }

/**
 * Qué puede hacer el admin con una publicación según su estado (contrato de listing 0.5.0). Es solo para no
 * mostrar botones imposibles: las reglas las hace cumplir el servicio. Reservar, vender y alquilar son del agente.
 */
export function availableAdminActions(status: PropertyStatus): AdminAction[] {
  switch (status) {
    case 'DRAFT':
      return [
        { kind: 'transition', transition: 'publish', label: 'Publicar' },
        { kind: 'delete', label: 'Eliminar' },
      ]
    case 'PAUSED':
      return [{ kind: 'transition', transition: 'publish', label: 'Volver a publicar' }]
    case 'PUBLISHED':
      return [{ kind: 'transition', transition: 'pause', label: 'Pausar' }]
    case 'RESERVED':
    case 'SOLD':
    case 'RENTED':
      return []
  }
}
