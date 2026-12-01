import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useParams } from 'react-router'
import { errorMessage } from '../../../../core/api/problem'
import { propertiesApi } from '../../../../core/api/propertiesApi'
import type { EditPropertyRequest } from '../../../../core/models/listing'
import { Button } from '../../../../shared/ui/Button'
import { ErrorMessage } from '../../../../shared/ui/ErrorMessage'
import { ArrowLeftIcon } from '../../../../shared/ui/icons'
import { LoadingState } from '../../../../shared/ui/LoadingState'
import { PropertyStatusBadge } from '../../../agent/properties-admin/components/PropertyStatusBadge'
import { AdminPropertyForm } from '../components/AdminPropertyForm'
import { useAgentNames } from '../useAdminProperties'

/** Smart: el admin corrige los datos de una publicación de cualquier agente. */
export function AdminPropertyEditPage() {
  const { propertyId = '' } = useParams()
  const queryClient = useQueryClient()
  const { names } = useAgentNames()

  const detail = useQuery({
    queryKey: ['admin-property', propertyId],
    queryFn: ({ signal }) => propertiesApi.get(propertyId, signal),
  })
  const save = useMutation({
    mutationFn: (request: EditPropertyRequest) => propertiesApi.update(propertyId, request),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-property', propertyId] }),
        queryClient.invalidateQueries({ queryKey: ['admin-properties'] }),
        queryClient.invalidateQueries({ queryKey: ['catalog'] }),
        queryClient.invalidateQueries({ queryKey: ['catalog-property', propertyId] }),
      ]),
  })

  const property = detail.data
  const visible = property?.status === 'PUBLISHED' || property?.status === 'RESERVED'

  return (
    <section className="page">
      <Link to="/admin/properties" className="back-link">
        <ArrowLeftIcon className="back-link__icon" />
        Volver a publicaciones
      </Link>
      {detail.isPending ? (
        <LoadingState label="Cargando la publicación…" />
      ) : detail.isError || !property ? (
        <div className="stack">
          <ErrorMessage
            title="No se pudo cargar la publicación"
            message={errorMessage(detail.error)}
          />
          <Button variant="secondary" onClick={() => detail.refetch()}>
            Reintentar
          </Button>
        </div>
      ) : (
        <div className="stack">
          <div className="page-header">
            <div>
              <h1>{property.title}</h1>
              <p className="row-card__meta">
                Agente: {names.get(property.agentId) ?? 'Agente sin nombre'}
                {visible && (
                  <>
                    {' · '}
                    <Link to={`/properties/${property.id}`}>Ver en el catálogo</Link>
                  </>
                )}
              </p>
            </div>
            <PropertyStatusBadge status={property.status} />
          </div>
          {save.isSuccess && (
            <p className="notice notice--success" role="status">
              Cambios guardados.
            </p>
          )}
          {save.isError && <ErrorMessage message={errorMessage(save.error)} />}
          <AdminPropertyForm
            key={property.updatedAt}
            property={property}
            saving={save.isPending}
            onSave={save.mutate}
          />
        </div>
      )}
    </section>
  )
}
