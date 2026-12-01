import { useCallback } from 'react'
import { Link } from 'react-router'
import { PROPERTY_STATUSES, type PropertySummary } from '../../../../core/models/listing'
import { PROPERTY_STATUS_LABELS } from '../../../../shared/format/property'
import { Button } from '../../../../shared/ui/Button'
import { EmptyState } from '../../../../shared/ui/EmptyState'
import { ErrorMessage } from '../../../../shared/ui/ErrorMessage'
import { FilterSelect } from '../../../../shared/ui/FilterSelect'
import { Pagination } from '../../../../shared/ui/Pagination'
import { RowListSkeleton } from '../../../../shared/ui/RowListSkeleton'
import { AdminPropertyList } from '../components/AdminPropertyList'
import { useAdminProperties, useAgentNames } from '../useAdminProperties'

const UNKNOWN_AGENT = 'Agente sin nombre'

/**
 * Smart: las publicaciones de todos los agentes para que el admin las modere (ver, editar, pausar, volver a
 * publicar y eliminar borradores). Une el listado de listing con los nombres que da identity.
 */
export function AdminPropertiesPage() {
  const admin = useAdminProperties()
  const { agents, names } = useAgentNames()
  const { runTransition, removeDraft } = admin

  const agentName = useCallback(
    (agentId: string | null | undefined) => (agentId && names.get(agentId)) || UNKNOWN_AGENT,
    [names],
  )
  const editLink = useCallback(
    (property: PropertySummary) => (
      <Link to={`/admin/properties/${property.id}`}>{property.title}</Link>
    ),
    [],
  )
  const handleTransition = useCallback(
    (propertyId: string, transition: Parameters<typeof runTransition>[0]['transition']) =>
      runTransition({ propertyId, transition }),
    [runTransition],
  )

  const total = admin.page?.page.totalElements ?? 0
  const filtered = Boolean(admin.status || admin.agentId)

  return (
    <section className="page">
      <div className="page-header">
        <h1>Publicaciones</h1>
      </div>
      {admin.loading ? (
        <RowListSkeleton label="Cargando las publicaciones…" />
      ) : admin.error ? (
        <div className="stack">
          <ErrorMessage title="No se pudieron cargar las publicaciones" message={admin.error} />
          <Button variant="secondary" onClick={() => admin.retry()}>
            Reintentar
          </Button>
        </div>
      ) : (
        <>
          <div className="results-bar">
            <p className="results-count" role="status">
              {total === 1 ? '1 publicación' : `${total} publicaciones`}
            </p>
            <div className="action-bar">
              <label className="sort-select">
                Agente
                <select
                  className="select"
                  value={admin.agentId ?? ''}
                  onChange={(event) => admin.changeAgent(event.target.value || undefined)}
                >
                  <option value="">Todos</option>
                  {agents.map((agent) => (
                    <option key={agent.id} value={agent.id}>
                      {agent.fullName}
                    </option>
                  ))}
                </select>
              </label>
              <FilterSelect
                label="Estado"
                value={admin.status}
                options={PROPERTY_STATUSES}
                labels={PROPERTY_STATUS_LABELS}
                onChange={admin.changeStatus}
              />
            </div>
          </div>
          {admin.actionError && <ErrorMessage message={admin.actionError} />}
          {admin.page && admin.page.data.length > 0 ? (
            <>
              <AdminPropertyList
                properties={admin.page.data}
                agentName={agentName}
                editLink={editLink}
                pendingPropertyId={admin.pendingPropertyId}
                onTransition={handleTransition}
                onDelete={removeDraft}
              />
              <Pagination
                page={admin.page.page.number}
                totalPages={admin.page.page.totalPages}
                onPageChange={admin.goToPage}
              />
            </>
          ) : filtered ? (
            <EmptyState title="No hay publicaciones con esos filtros">
              Elige otro agente u otro estado.
            </EmptyState>
          ) : (
            <EmptyState title="Todavía no hay publicaciones">
              Cuando un agente cree una propiedad, va a aparecer aquí.
            </EmptyState>
          )}
        </>
      )}
    </section>
  )
}
