import { useNotificationStream } from '../useNotifications'

/** Smart: abre el canal de avisos en vivo mientras haya sesión. No dibuja nada. */
export function NotificationStream() {
  useNotificationStream()
  return null
}
