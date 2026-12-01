import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { Lead } from '../../../core/models/visit'
import {
  agentUser,
  jsonResponse,
  problem,
  routeFetch,
  sentBodies,
  sessionRoutes,
} from '../../../test/http'
import { detail, PROPERTY_ID } from '../../../test/listingFixtures'
import { renderApp } from '../../../test/renderApp'

const LEAD_ID = '7c1f2a3b-4d5e-4f6a-8b7c-9d0e1f2a3b4c'
const LIST = 'GET /api/v1/leads'
const CLOSE = `/api/v1/leads/${LEAD_ID}/close`
const FOLLOW_UP = `/api/v1/leads/${LEAD_ID}/follow-ups`

function lead(overrides: Partial<Lead> = {}): Lead {
  return {
    id: LEAD_ID,
    propertyId: PROPERTY_ID,
    clientId: '8a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d',
    status: 'OPEN',
    openedAt: '2026-10-16T14:30:00Z',
    ...overrides,
  }
}
const listOf = (items: Lead[]) =>
  jsonResponse(200, {
    data: items,
    page: { number: 1, size: 20, totalElements: items.length, totalPages: 1 },
  })
const base = () => ({
  ...sessionRoutes(agentUser),
  [`GET /api/v1/properties/${PROPERTY_ID}`]: () => jsonResponse(200, detail({ title: 'Mi casa' })),
})

describe('AgentLeadsPage', () => {
  it('shows the property and status of each lead', async () => {
    routeFetch({ ...base(), [LIST]: () => listOf([lead()]) })

    renderApp('/agent/leads')

    const row = await screen.findByRole('listitem')
    expect(await within(row).findByRole('link', { name: 'Mi casa' })).toBeInTheDocument()
    expect(within(row).getByText('Abierta')).toBeInTheDocument()
  })

  it('shows who the lead is with, with links to write and call', async () => {
    routeFetch({
      ...base(),
      [LIST]: () =>
        listOf([
          lead({
            client: {
              name: 'Diego Interesado',
              email: 'diego@example.com',
              phone: '+591 7123-4567',
            },
          }),
        ]),
    })

    renderApp('/agent/leads')

    const row = await screen.findByRole('listitem')
    expect(within(row).getByText('Diego Interesado')).toBeInTheDocument()
    expect(within(row).getByRole('link', { name: 'diego@example.com' })).toHaveAttribute(
      'href',
      'mailto:diego@example.com',
    )
    expect(within(row).getByRole('link', { name: '+591 7123-4567' })).toHaveAttribute(
      'href',
      'tel:+59171234567',
    )
  })

  it('says so when the client never left contact data', async () => {
    routeFetch({ ...base(), [LIST]: () => listOf([lead()]) })

    renderApp('/agent/leads')

    expect(await screen.findByText('Interesado sin datos de contacto')).toBeInTheDocument()
  })

  it.each([
    ['WON', 'Ganada'],
    ['LOST', 'Perdida'],
  ] as const)(
    'a lead closed as %s says %s and only offers to read its notes',
    async (outcome, label) => {
      routeFetch({
        ...base(),
        [LIST]: () =>
          listOf([lead({ status: 'CLOSED', outcome, closedAt: '2026-10-17T14:30:00Z' })]),
      })

      renderApp('/agent/leads')

      const row = await screen.findByRole('listitem')
      expect(within(row).getByText(label)).toBeInTheDocument()
      expect(
        within(row)
          .getAllByRole('button')
          .map((button) => button.textContent),
      ).toEqual(['Ver notas'])
    },
  )

  it('records a follow-up note and confirms it was saved', async () => {
    const fetchMock = routeFetch({
      ...base(),
      [LIST]: () => listOf([lead()]),
      [`POST ${FOLLOW_UP}`]: () => jsonResponse(201, { id: 'nota-1' }),
    })
    const user = userEvent.setup()
    renderApp('/agent/leads')

    await user.click(await screen.findByRole('button', { name: /^Agregar nota/ }))
    await user.type(screen.getByLabelText('Nota'), '  Pidió más detalles  ')
    await user.click(screen.getByRole('button', { name: 'Guardar nota' }))

    expect(await screen.findByText('Nota guardada.')).toBeInTheDocument()
    expect(screen.queryByLabelText('Nota')).not.toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', FOLLOW_UP)).toEqual([{ note: 'Pidió más detalles' }])
    const call = fetchMock.mock.calls.find(([url]) => String(url).endsWith('/follow-ups'))
    expect(call?.[1]?.headers).toHaveProperty('Idempotency-Key')
  })

  it('if the note fails, says so in the row and keeps what was written', async () => {
    routeFetch({
      ...base(),
      [LIST]: () => listOf([lead()]),
      [`POST ${FOLLOW_UP}`]: () =>
        jsonResponse(409, problem(409, 'LEAD_NOT_OPEN', 'La oportunidad ya está cerrada.')),
    })
    const user = userEvent.setup()
    renderApp('/agent/leads')

    await user.click(await screen.findByRole('button', { name: /^Agregar nota/ }))
    await user.type(screen.getByLabelText('Nota'), 'Hola')
    await user.click(screen.getByRole('button', { name: 'Guardar nota' }))

    const row = screen.getByRole('listitem')
    expect(await within(row).findByRole('alert')).toHaveTextContent('ya está cerrada')
    expect(within(row).getByLabelText('Nota')).toHaveValue('Hola')
  })

  it('closes as won with a note and warns that the reservation comes later', async () => {
    let closed = false
    const fetchMock = routeFetch({
      ...base(),
      [LIST]: () => listOf([closed ? lead({ status: 'CLOSED', outcome: 'WON' }) : lead()]),
      [`POST ${CLOSE}`]: () => {
        closed = true
        return jsonResponse(200, { id: LEAD_ID, status: 'CLOSED', outcome: 'WON' })
      },
    })
    const user = userEvent.setup()
    renderApp('/agent/leads')

    await user.click(await screen.findByRole('button', { name: /^Cerrar oportunidad/ }))
    await user.click(screen.getByRole('radio', { name: 'Ganada' }))
    await user.type(screen.getByLabelText('Nota (opcional)'), 'Confirmó')
    await user.click(screen.getByRole('button', { name: 'Confirmar cierre' }))

    await waitFor(() =>
      expect(within(screen.getByRole('listitem')).getByText('Ganada')).toBeInTheDocument(),
    )
    expect(screen.getByText(/queda reservada en unos instantes/)).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', CLOSE)).toEqual([{ outcome: 'WON', note: 'Confirmó' }])
  })

  it('closing as lost does not promise a reservation and omits the empty note', async () => {
    let closed = false
    const fetchMock = routeFetch({
      ...base(),
      [LIST]: () => listOf([closed ? lead({ status: 'CLOSED', outcome: 'LOST' }) : lead()]),
      [`POST ${CLOSE}`]: () => {
        closed = true
        return jsonResponse(200, { id: LEAD_ID, status: 'CLOSED', outcome: 'LOST' })
      },
    })
    const user = userEvent.setup()
    renderApp('/agent/leads')

    await user.click(await screen.findByRole('button', { name: /^Cerrar oportunidad/ }))
    await user.click(screen.getByRole('radio', { name: 'Perdida' }))
    await user.click(screen.getByRole('button', { name: 'Confirmar cierre' }))

    await waitFor(() =>
      expect(within(screen.getByRole('listitem')).getByText('Perdida')).toBeInTheDocument(),
    )
    expect(screen.queryByText(/queda reservada/)).not.toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', CLOSE)).toEqual([{ outcome: 'LOST' }])
  })

  it('requires choosing the outcome before closing', async () => {
    const fetchMock = routeFetch({ ...base(), [LIST]: () => listOf([lead()]) })
    const user = userEvent.setup()
    renderApp('/agent/leads')

    await user.click(await screen.findByRole('button', { name: /^Cerrar oportunidad/ }))
    await user.click(screen.getByRole('button', { name: 'Confirmar cierre' }))

    expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith('/close'))).toBe(false)
  })

  it('filters by status and explains the empty result', async () => {
    const fetchMock = routeFetch({ ...base(), [LIST]: () => listOf([]) })
    const user = userEvent.setup()
    renderApp('/agent/leads')

    expect(await screen.findByText('Todavía no tienes oportunidades')).toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText('Estado'), 'CLOSED')

    expect(await screen.findByText('No tienes oportunidades en estado Cerrada')).toBeInTheDocument()
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes('status=CLOSED'))).toBe(true)
  })

  it('shows the error and allows retrying when the list does not load', async () => {
    let attempts = 0
    routeFetch({
      ...base(),
      [LIST]: () => {
        attempts += 1
        return attempts === 1
          ? jsonResponse(503, problem(503, 'GATEWAY_SERVICE_UNAVAILABLE', 'No disponible.'))
          : listOf([])
      },
    })
    const user = userEvent.setup()
    renderApp('/agent/leads')

    expect(await screen.findByRole('alert')).toHaveTextContent('No disponible.')
    await user.click(screen.getByRole('button', { name: 'Reintentar' }))

    expect(await screen.findByText('Todavía no tienes oportunidades')).toBeInTheDocument()
  })

  it('shows the follow-up notes when asked, oldest first', async () => {
    routeFetch({
      ...base(),
      [LIST]: () => listOf([lead()]),
      [`GET ${FOLLOW_UP}`]: () =>
        jsonResponse(200, {
          data: [
            {
              id: 'n1',
              leadId: LEAD_ID,
              note: 'Llamé al cliente.',
              createdAt: '2026-10-16T15:00:00Z',
            },
            {
              id: 'n2',
              leadId: LEAD_ID,
              note: 'Quiere ver el patio.',
              createdAt: '2026-10-17T15:00:00Z',
            },
          ],
          page: { number: 1, size: 100, totalElements: 2, totalPages: 1 },
        }),
    })
    const user = userEvent.setup()
    renderApp('/agent/leads')

    await user.click(await screen.findByRole('button', { name: /^Ver notas/ }))

    const notes = await screen.findByRole('list', { name: 'Notas de seguimiento' })
    const items = within(notes).getAllByRole('listitem')
    expect(items[0]).toHaveTextContent('Llamé al cliente.')
    expect(items[1]).toHaveTextContent('Quiere ver el patio.')
  })
  it('pages the follow-up notes ten at a time', async () => {
    const note = (n: number) => ({
      id: `n${n}`,
      leadId: LEAD_ID,
      note: `Nota ${n}`,
      createdAt: `2026-10-${String(n).padStart(2, '0')}T15:00:00Z`,
    })
    const fetchMock = routeFetch({
      ...base(),
      [LIST]: () => listOf([lead()]),
      [`GET ${FOLLOW_UP}`]: (_init, url) => {
        const page = Number(url?.searchParams.get('page') ?? 1)
        const start = (page - 1) * 10
        const data = Array.from({ length: page === 1 ? 10 : 2 }, (_, i) => note(start + i + 1))
        return jsonResponse(200, {
          data,
          page: { number: page, size: 10, totalElements: 12, totalPages: 2 },
        })
      },
    })
    const user = userEvent.setup()
    renderApp('/agent/leads')

    await user.click(await screen.findByRole('button', { name: /^Ver notas/ }))
    const pages = await screen.findByRole('navigation', { name: 'Páginas de notas' })
    expect(within(pages).getByText('Página 1 de 2')).toBeInTheDocument()

    await user.click(within(pages).getByRole('button', { name: 'Siguiente' }))

    expect(await screen.findByText('Nota 12')).toBeInTheDocument()
    const requested = fetchMock.mock.calls
      .map(([url]) => new URL(String(url)))
      .filter((url) => url.pathname === FOLLOW_UP)
      .map((url) => url.searchParams.get('page'))
    expect(requested).toEqual(['1', '2'])
  })
})
