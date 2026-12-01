import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'
import { tokenStore } from '../core/auth/tokenStore'

/**
 * Los tests no abren conexiones de verdad: el canal de avisos en vivo queda conectando para siempre. Los tests
 * del canal usan su propio WebSocket falso.
 */
class InertWebSocket extends EventTarget {
  static readonly CONNECTING = 0
  static readonly OPEN = 1
  static readonly CLOSING = 2
  static readonly CLOSED = 3
  readyState = 0
  onopen: ((event: Event) => void) | null = null
  onmessage: ((event: MessageEvent) => void) | null = null
  onclose: ((event: CloseEvent) => void) | null = null
  onerror: ((event: Event) => void) | null = null
  close() {
    this.readyState = 3
  }
  send() {}
}
vi.stubGlobal('WebSocket', InertWebSocket)

afterEach(() => {
  cleanup()
  tokenStore.clear()
  localStorage.clear()
})
