import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { connectNotificationStream, streamUrl, type StreamOptions } from './notificationStream'

const NOW = Date.UTC(2026, 11, 1, 12, 0, 0)

/** Un JWT sin firma válida alcanza: el cliente solo lee exp para decidir cuándo renovarlo. */
function tokenExpiringIn(seconds: number, id = 'a'): string {
  const payload = btoa(JSON.stringify({ sub: id, exp: Math.floor(NOW / 1000) + seconds }))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
  return `eyJhbGciOiJSUzI1NiJ9.${payload}.firma`
}

class FakeSocket {
  onopen: ((event: Event) => void) | null = null
  onmessage: ((event: MessageEvent) => void) | null = null
  onclose: ((event: CloseEvent) => void) | null = null
  closedWith: number | undefined
  readonly url: string
  readonly protocols: string[]
  constructor(url: string, protocols: string[]) {
    this.url = url
    this.protocols = protocols
  }
  open() {
    this.onopen?.(new Event('open'))
  }
  receive(data: string) {
    this.onmessage?.(new MessageEvent('message', { data }))
  }
  serverClose(code: number) {
    this.onclose?.(new CloseEvent('close', { code }))
  }
  close(code?: number) {
    this.closedWith = code
  }
}

function setup(overrides: Partial<StreamOptions> = {}) {
  const sockets: FakeSocket[] = []
  let token: string | null = tokenExpiringIn(900)
  const options = {
    getToken: vi.fn(() => token),
    refresh: vi.fn(async () => {
      token = tokenExpiringIn(900, 'renovado')
      return true
    }),
    onNotification: vi.fn(),
    onConnectionChange: vi.fn(),
    createSocket: (url: string, protocols: string[]) => {
      const socket = new FakeSocket(url, protocols)
      sockets.push(socket)
      return socket as unknown as WebSocket
    },
    now: () => NOW,
    ...overrides,
  }
  const stop = connectNotificationStream(options)
  return {
    options,
    sockets,
    stop,
    setToken: (next: string | null) => {
      token = next
    },
  }
}

describe('notification stream', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('builds the WebSocket URL from the gateway URL', () => {
    expect(streamUrl('http://localhost:8080')).toBe(
      'ws://localhost:8080/api/v1/notifications/stream',
    )
    expect(streamUrl('https://api.example.com')).toBe(
      'wss://api.example.com/api/v1/notifications/stream',
    )
  })

  it('opens the channel with its subprotocol and the token as a second subprotocol', async () => {
    const { sockets, options } = setup()
    await vi.advanceTimersByTimeAsync(0)

    expect(sockets).toHaveLength(1)
    expect(sockets[0].url).toBe('ws://localhost:8080/api/v1/notifications/stream')
    expect(sockets[0].protocols).toEqual([
      'inmobiliaria.notifications.v1',
      `bearer.${tokenExpiringIn(900)}`,
    ])
    sockets[0].open()
    expect(options.onConnectionChange).toHaveBeenCalledWith(true)
  })

  it('reports each new notification and ignores unknown or broken messages', async () => {
    const { sockets, options } = setup()
    await vi.advanceTimersByTimeAsync(0)
    sockets[0].open()

    sockets[0].receive(JSON.stringify({ type: 'notification.created', notification: { id: '1' } }))
    sockets[0].receive(JSON.stringify({ type: 'algo.nuevo' }))
    sockets[0].receive('no es json')

    expect(options.onNotification).toHaveBeenCalledOnce()
    expect(options.onNotification).toHaveBeenCalledWith(undefined)
  })

  it('passes the notification type along', async () => {
    const { sockets, options } = setup()
    await vi.advanceTimersByTimeAsync(0)
    sockets[0].open()

    sockets[0].receive(
      JSON.stringify({ type: 'notification.created', notification: { type: 'VISIT_REQUESTED' } }),
    )

    expect(options.onNotification).toHaveBeenCalledWith('VISIT_REQUESTED')
  })

  it('when the token expires (4001) renews it and reconnects right away', async () => {
    const { sockets, options, setToken } = setup()
    await vi.advanceTimersByTimeAsync(0)
    sockets[0].open()
    setToken(tokenExpiringIn(5))

    sockets[0].serverClose(4001)
    await vi.advanceTimersByTimeAsync(0)

    expect(options.onConnectionChange).toHaveBeenLastCalledWith(false)
    expect(options.refresh).toHaveBeenCalledOnce()
    expect(sockets).toHaveLength(2)
    expect(sockets[1].protocols[1]).toBe(`bearer.${tokenExpiringIn(900, 'renovado')}`)
  })

  it('after a cut reconnects with a growing wait, and starts over once it connects', async () => {
    const { sockets } = setup()
    await vi.advanceTimersByTimeAsync(0)

    sockets[0].serverClose(1006)
    await vi.advanceTimersByTimeAsync(999)
    expect(sockets).toHaveLength(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(sockets).toHaveLength(2)

    sockets[1].serverClose(1006)
    await vi.advanceTimersByTimeAsync(1_999)
    expect(sockets).toHaveLength(2)
    await vi.advanceTimersByTimeAsync(1)
    expect(sockets).toHaveLength(3)

    sockets[2].open()
    sockets[2].serverClose(1001)
    await vi.advanceTimersByTimeAsync(1_000)
    expect(sockets).toHaveLength(4)
  })

  it('with too many open tabs (1008) waits a minute before trying again', async () => {
    const { sockets } = setup()
    await vi.advanceTimersByTimeAsync(0)

    sockets[0].serverClose(1008)
    await vi.advanceTimersByTimeAsync(59_999)
    expect(sockets).toHaveLength(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(sockets).toHaveLength(2)
  })

  it('does not connect with a token about to expire if it cannot renew it', async () => {
    const { sockets, options, setToken } = setup({ refresh: vi.fn(async () => false) })
    // El primer intento usó un token válido; ahora vence en segundos y no se puede renovar.
    await vi.advanceTimersByTimeAsync(0)
    sockets[0].serverClose(1006)
    setToken(tokenExpiringIn(5))

    await vi.advanceTimersByTimeAsync(1_000)

    expect(options.refresh).toHaveBeenCalledOnce()
    expect(sockets).toHaveLength(1)
  })

  it('stopping closes the channel and never reconnects', async () => {
    const { sockets, stop, options } = setup()
    await vi.advanceTimersByTimeAsync(0)
    sockets[0].open()

    stop()
    sockets[0].serverClose(1000)
    await vi.advanceTimersByTimeAsync(60_000)

    expect(sockets[0].closedWith).toBe(1000)
    expect(sockets).toHaveLength(1)
    expect(options.onConnectionChange).toHaveBeenLastCalledWith(false)
  })
})
