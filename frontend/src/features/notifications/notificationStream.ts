import { API_BASE_URL } from '../../core/config'

/** Subprotocolo del WebSocket de avisos (contrato de notification-service 1.3.0, ADR 0009). */
export const STREAM_SUBPROTOCOL = 'inmobiliaria.notifications.v1'
/** El navegador no puede mandar Authorization al abrir un WebSocket: el token va como subprotocolo. */
export const BEARER_SUBPROTOCOL_PREFIX = 'bearer.'

const CLOSE_TOKEN_EXPIRED = 4001
const CLOSE_TOO_MANY_CONNECTIONS = 1008
const RETRY_MIN_MS = 1_000
const RETRY_MAX_MS = 30_000
/** Con demasiadas pestañas abiertas no tiene sentido insistir seguido: el polling cubre mientras tanto. */
const TOO_MANY_RETRY_MS = 60_000
/** Un token que vence en menos de esto ya no vale la pena para abrir una conexión larga. */
const EXPIRY_MARGIN_MS = 30_000

export type SocketFactory = (url: string, protocols: string[]) => WebSocket

export interface StreamOptions {
  getToken: () => string | null
  /** Renueva la sesión y dice si lo logró. */
  refresh: () => Promise<boolean>
  /** Llegó un aviso nuevo, con su tipo (`VISIT_REQUESTED`, …). */
  onNotification: (type: string | undefined) => void
  /** El canal se abrió o se cerró: mientras está cerrado, la lista se vuelve a pedir cada tanto. */
  onConnectionChange: (open: boolean) => void
  createSocket?: SocketFactory
  now?: () => number
}

/** ws://…/api/v1/notifications/stream a partir de la URL del gateway. */
export function streamUrl(baseUrl: string = API_BASE_URL): string {
  return `${baseUrl.replace(/^http/, 'ws')}/api/v1/notifications/stream`
}

/**
 * Abre el WebSocket de avisos y lo mantiene abierto: si se corta, se reconecta con espera creciente; si el
 * servidor cierra porque el token venció (4001), lo renueva y se reconecta al momento. Devuelve la función que
 * lo cierra para siempre.
 */
export function connectNotificationStream(options: StreamOptions): () => void {
  const createSocket = options.createSocket ?? ((url, protocols) => new WebSocket(url, protocols))
  const now = options.now ?? Date.now
  let socket: WebSocket | null = null
  let stopped = false
  let retryMs = RETRY_MIN_MS
  let timer: ReturnType<typeof setTimeout> | undefined

  const schedule = (delay: number) => {
    timer = setTimeout(() => void open(), delay)
  }
  const scheduleRetry = () => {
    schedule(retryMs)
    retryMs = Math.min(retryMs * 2, RETRY_MAX_MS)
  }

  async function usableToken(): Promise<string | null> {
    const token = options.getToken()
    if (token && !expiresSoon(token, now())) return token
    return (await options.refresh()) ? options.getToken() : null
  }

  async function open() {
    if (stopped) return
    const token = await usableToken()
    if (stopped) return
    if (!token) {
      scheduleRetry()
      return
    }

    const ws = createSocket(streamUrl(), [STREAM_SUBPROTOCOL, BEARER_SUBPROTOCOL_PREFIX + token])
    socket = ws
    let opened = false
    ws.onopen = () => {
      opened = true
      retryMs = RETRY_MIN_MS
      options.onConnectionChange(true)
    }
    ws.onmessage = (event: MessageEvent) => {
      const created = parseNotificationCreated(event.data)
      if (created) options.onNotification(created.type)
    }
    ws.onclose = (event: CloseEvent) => {
      if (socket === ws) socket = null
      if (opened) options.onConnectionChange(false)
      if (stopped) return
      if (event.code === CLOSE_TOKEN_EXPIRED) schedule(0)
      else if (event.code === CLOSE_TOO_MANY_CONNECTIONS) schedule(TOO_MANY_RETRY_MS)
      else scheduleRetry()
    }
  }

  void open()
  return () => {
    stopped = true
    clearTimeout(timer)
    socket?.close(1000)
    socket = null
  }
}

/** El cliente ignora los mensajes que no conoce (contrato). */
function parseNotificationCreated(data: unknown): { type: string | undefined } | null {
  if (typeof data !== 'string') return null
  try {
    const message = JSON.parse(data) as { type?: unknown; notification?: { type?: unknown } }
    if (message.type !== 'notification.created') return null
    const type = message.notification?.type
    return { type: typeof type === 'string' ? type : undefined }
  } catch {
    return null
  }
}

/**
 * Lee el exp del token solo para decidir cuándo renovarlo: la validación la hacen el gateway y el servicio.
 * Si no se puede leer, se intenta igual y el servidor decide.
 */
function expiresSoon(token: string, nowMs: number): boolean {
  try {
    const payload = token.split('.')[1]
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'))
    const { exp } = JSON.parse(json) as { exp?: unknown }
    return typeof exp === 'number' && exp * 1000 - nowMs < EXPIRY_MARGIN_MS
  } catch {
    return false
  }
}
