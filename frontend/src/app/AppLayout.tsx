import { useCallback } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router'
import { useAuth } from '../core/auth/AuthContext'
import { NotificationStream } from '../features/notifications/containers/NotificationStream'
import { NotificationToaster } from '../features/notifications/containers/NotificationToaster'
import { NotificationsNavLink } from '../features/notifications/containers/NotificationsNavLink'
import { HouseIcon } from '../shared/ui/icons'
import { AppFooter } from './components/AppFooter'
import { AppHeader } from './components/AppHeader'

/** Smart: arma la cabecera según la sesión y maneja el cierre de sesión. */
export function AppLayout() {
  const { status, user, logout, hasRole } = useAuth()
  const navigate = useNavigate()

  const handleLogout = useCallback(async () => {
    await logout()
    navigate('/', { replace: true })
  }, [logout, navigate])

  const links = (
    <>
      <NavLink to="/" end>
        Inicio
      </NavLink>
      {status === 'authenticated' && (
        <>
          {hasRole('ADMIN') && <NavLink to="/admin/users">Usuarios</NavLink>}
          {hasRole('AGENT') && <NavLink to="/agent">Panel de agente</NavLink>}
          {hasRole('CLIENT') && <NavLink to="/my-visits">Mis visitas</NavLink>}
          <NotificationsNavLink />
        </>
      )}
      {status === 'anonymous' && (
        <>
          <NavLink to="/login">Ingresar</NavLink>
          <NavLink to="/register" className="button button--primary">
            Crear cuenta
          </NavLink>
        </>
      )}
    </>
  )

  const menuItems = (
    <>
      {hasRole('CLIENT') && <NavLink to="/my-inquiries">Mis consultas</NavLink>}
      {(hasRole('CLIENT') || hasRole('AGENT')) && <NavLink to="/favorites">Favoritos</NavLink>}
    </>
  )

  return (
    <>
      <AppHeader
        brand={
          <Link to="/" className="brand">
            <HouseIcon className="brand__icon" />
            Plataforma Inmobiliaria
          </Link>
        }
        links={links}
        menuItems={menuItems}
        userName={user?.fullName ?? null}
        userEmail={user?.email}
        loading={status === 'loading'}
        onLogout={handleLogout}
      />
      {status === 'authenticated' && user && (
        <>
          <NotificationStream />
          <NotificationToaster userId={user.id} />
        </>
      )}
      <main className="app-main">
        <Outlet />
      </main>
      <AppFooter
        brand={
          <Link to="/" className="brand brand--footer">
            <HouseIcon className="brand__icon" />
            Plataforma Inmobiliaria
          </Link>
        }
        links={
          <>
            <Link to="/">Ver catálogo</Link>
            <Link to="/?operation=RENT">Casas en alquiler</Link>
            <Link to="/?operation=SALE">Casas en venta</Link>
          </>
        }
        searchAction={
          <Link to="/" className="button button--primary">
            Buscar propiedades
          </Link>
        }
        publishAction={
          <Link to="/register" className="button button--primary">
            Publicar mi propiedad
          </Link>
        }
        year={new Date().getFullYear()}
      />
    </>
  )
}
