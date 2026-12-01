import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router'
import { errorMessage } from '../../../core/api/problem'
import { propertiesApi } from '../../../core/api/propertiesApi'
import { usersApi } from '../../../core/api/usersApi'
import {
  PROPERTY_STATUSES,
  type PropertyStatus,
  type PropertyTransition,
} from '../../../core/models/listing'
import { parsePageParam } from '../../../shared/format/pageParam'

/** Los agentes del filtro y de los nombres: alcanza con una página grande (identity admite hasta 100). */
const AGENTS_PAGE_SIZE = 100

function parseStatus(value: string | null): PropertyStatus | undefined {
  return PROPERTY_STATUSES.find((status) => status === value)
}

/**
 * Los agentes, para el filtro y para mostrar el nombre de cada publicación. listing solo guarda el agentId:
 * el nombre lo da identity, y lo junta el frontend (los servicios no se llaman entre sí).
 */
export function useAgentNames() {
  const result = useQuery({
    queryKey: ['admin-agents'],
    queryFn: ({ signal }) =>
      usersApi.list({ role: 'AGENT', page: 1, size: AGENTS_PAGE_SIZE }, signal),
    staleTime: 60_000,
  })
  const agents = useMemo(() => result.data?.data ?? [], [result.data])
  const names = useMemo(() => new Map(agents.map((agent) => [agent.id, agent.fullName])), [agents])
  return { agents, names }
}

/** Facade de "Publicaciones" del admin: estado, agente y página viven en la URL. */
export function useAdminProperties() {
  const queryClient = useQueryClient()
  const [search, setSearch] = useSearchParams()
  const status = parseStatus(search.get('status'))
  const agentId = search.get('agent') ?? undefined
  const page = parsePageParam(search.get('page'))

  const result = useQuery({
    queryKey: ['admin-properties', status, agentId, page],
    queryFn: ({ signal }) => propertiesApi.listAll({ status, agentId, page }, signal),
    placeholderData: keepPreviousData,
  })

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['admin-properties'] }),
      queryClient.invalidateQueries({ queryKey: ['catalog'] }),
    ])

  const transition = useMutation({
    mutationFn: ({
      propertyId,
      transition,
    }: {
      propertyId: string
      transition: PropertyTransition
    }) => propertiesApi.transition(propertyId, transition),
    onSuccess: refresh,
  })
  const remove = useMutation({
    mutationFn: (propertyId: string) => propertiesApi.removeDraft(propertyId),
    onSuccess: refresh,
  })

  const setFilters = useCallback(
    (next: { status?: PropertyStatus; agent?: string; page?: number }) =>
      setSearch({
        ...(next.status ? { status: next.status } : {}),
        ...(next.agent ? { agent: next.agent } : {}),
        ...(next.page && next.page > 1 ? { page: String(next.page) } : {}),
      }),
    [setSearch],
  )

  const actionError = transition.error ?? remove.error
  return {
    status,
    agentId,
    changeStatus: useCallback(
      (next: PropertyStatus | undefined) => setFilters({ status: next, agent: agentId }),
      [setFilters, agentId],
    ),
    changeAgent: useCallback(
      (next: string | undefined) => setFilters({ status, agent: next }),
      [setFilters, status],
    ),
    goToPage: useCallback(
      (next: number) => setFilters({ status, agent: agentId, page: next }),
      [setFilters, status, agentId],
    ),
    page: result.data,
    loading: result.isPending,
    error: result.isError ? errorMessage(result.error) : undefined,
    retry: result.refetch,
    runTransition: transition.mutate,
    removeDraft: remove.mutate,
    pendingPropertyId: transition.isPending
      ? transition.variables.propertyId
      : remove.isPending
        ? remove.variables
        : null,
    actionError: actionError ? errorMessage(actionError) : undefined,
  }
}
