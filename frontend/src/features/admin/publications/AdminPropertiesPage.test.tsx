import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { AdminUser } from '../../../core/models/identity'
import {
  currentUser,
  jsonResponse,
  routeFetch,
  sentBodies,
  sessionRoutes,
} from '../../../test/http'
import { detail, page, PROPERTY_ID, summary } from '../../../test/listingFixtures'
import { renderApp } from '../../../test/renderApp'
import { availableAdminActions } from './adminActions'

const AGENT_ID = '8a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d'
const DRAFT_ID = '9b8c7d6e-5f40-4a3b-8c2d-1e0f9a8b7c6d'
const adminSession = {
  ...currentUser,
  id: '11111111-1111-4111-8111-111111111111',
  firstName: 'Admin',
  lastName: 'Demo',
  fullName: 'Admin Demo',
  roles: ['ADMIN' as const],
}
const carla: AdminUser = {
  id: AGENT_ID,
  email: 'agente@demo.test',
  firstName: 'Carla',
  lastName: 'Agente',
  fullName: 'Carla Agente',
  roles: ['AGENT'],
  active: true,
  registeredAt: '2026-10-16T14:30:00Z',
}
const agentsPage = {
  data: [carla],
  page: { number: 1, size: 100, totalElements: 1, totalPages: 1 },
}
const published = summary({ agentId: AGENT_ID })
const draft = summary({
  id: DRAFT_ID,
  title: 'Borrador de prueba',
  status: 'DRAFT',
  agentId: AGENT_ID,
})

function routes(extra: Record<string, Parameters<typeof routeFetch>[0][string]> = {}) {
  return {
    ...sessionRoutes(adminSession),
    'GET /api/v1/users': () => jsonResponse(200, agentsPage),
    'GET /api/v1/properties': () => jsonResponse(200, page([published, draft])),
    ...extra,
  }
}

function listRequests(fetchMock: ReturnType<typeof routeFetch>): URLSearchParams[] {
  return fetchMock.mock.calls
    .map(([url]) => new URL(String(url)))
    .filter((url) => url.pathname === '/api/v1/properties')
    .map((url) => url.searchParams)
}

const rowOf = (title: string) =>
  screen.getByRole('link', { name: title }).closest('li') as HTMLElement

describe('admin publications', () => {
  it('lists the publications of every agent with the agent name', async () => {
    const fetchMock = routeFetch(routes())

    renderApp('/admin/properties')

    expect(
      await screen.findByRole('link', { name: 'Casa con jardín en Equipetrol' }),
    ).toHaveAttribute('href', `/admin/properties/${PROPERTY_ID}`)
    expect(
      within(rowOf('Casa con jardín en Equipetrol')).getByText('Agente: Carla Agente'),
    ).toBeVisible()
    expect(screen.getByText('2 publicaciones')).toBeInTheDocument()
    expect(listRequests(fetchMock)[0].get('scope')).toBe('all')
    expect(screen.getByRole('link', { name: 'Publicaciones' })).toHaveAttribute(
      'href',
      '/admin/properties',
    )
  })

  it('filters by agent', async () => {
    const fetchMock = routeFetch(routes())
    const user = userEvent.setup()
    renderApp('/admin/properties')
    await screen.findByRole('link', { name: 'Borrador de prueba' })

    await user.selectOptions(await screen.findByLabelText('Agente'), 'Carla Agente')

    await waitFor(() => expect(listRequests(fetchMock).at(-1)?.get('agentId')).toBe(AGENT_ID))
  })

  it('pauses a published listing of another agent', async () => {
    const fetchMock = routeFetch(
      routes({ [`POST /api/v1/properties/${PROPERTY_ID}/pause`]: () => jsonResponse(204) }),
    )
    const user = userEvent.setup()
    renderApp('/admin/properties')
    await screen.findByRole('link', { name: 'Casa con jardín en Equipetrol' })

    await user.click(screen.getByRole('button', { name: 'Pausar: Casa con jardín en Equipetrol' }))

    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(
          ([url, init]) =>
            init?.method === 'POST' && String(url).endsWith(`/properties/${PROPERTY_ID}/pause`),
        ),
      ).toBe(true),
    )
  })

  it('deletes a draft only after confirming', async () => {
    const fetchMock = routeFetch(
      routes({ [`DELETE /api/v1/properties/${DRAFT_ID}`]: () => jsonResponse(204) }),
    )
    const user = userEvent.setup()
    renderApp('/admin/properties')
    await screen.findByRole('link', { name: 'Borrador de prueba' })

    await user.click(screen.getByRole('button', { name: 'Eliminar: Borrador de prueba' }))
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'DELETE')).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Sí, eliminar' }))

    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'DELETE')).toBe(true),
    )
  })

  it('corrects the data of a listing', async () => {
    const fetchMock = routeFetch(
      routes({
        [`GET /api/v1/properties/${PROPERTY_ID}`]: () => jsonResponse(200, detail()),
        [`PUT /api/v1/properties/${PROPERTY_ID}`]: () => jsonResponse(204),
      }),
    )
    const user = userEvent.setup()
    renderApp(`/admin/properties/${PROPERTY_ID}`)

    const title = await screen.findByLabelText('Título')
    expect(await screen.findByText(/Agente: Carla Agente/)).toBeInTheDocument()
    await user.clear(title)
    await user.type(title, 'Título corregido')
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    expect(await screen.findByText('Cambios guardados.')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'PUT', `/api/v1/properties/${PROPERTY_ID}`)).toEqual([
      expect.objectContaining({
        title: 'Título corregido',
        price: { amount: 1285000, currency: 'BOB' },
        location: expect.objectContaining({ zone: 'Equipetrol', address: 'Calle 7 Oeste #120' }),
      }),
    ])
  })
})

describe('admin actions by status', () => {
  it('offers only what the admin may do', () => {
    expect(availableAdminActions('DRAFT').map((action) => action.label)).toEqual([
      'Publicar',
      'Eliminar',
    ])
    expect(availableAdminActions('PUBLISHED').map((action) => action.label)).toEqual(['Pausar'])
    expect(availableAdminActions('PAUSED').map((action) => action.label)).toEqual([
      'Volver a publicar',
    ])
    expect(availableAdminActions('RESERVED')).toEqual([])
    expect(availableAdminActions('SOLD')).toEqual([])
  })
})
