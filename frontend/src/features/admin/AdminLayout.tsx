import { NavLink, Outlet } from 'react-router'
import { BuildingIcon, UsersIcon } from '../../shared/ui/icons'
import { PanelLayout } from '../../shared/ui/PanelLayout'

/** Smart: el menú lateral de la administración. Cada sección nueva del admin se suma aquí. */
export function AdminLayout() {
  return (
    <PanelLayout
      title="Administración"
      navLabel="Administración"
      nav={
        <>
          <NavLink to="/admin/users">
            <UsersIcon className="panel__icon" />
            Usuarios y roles
          </NavLink>
          <NavLink to="/admin/properties">
            <BuildingIcon className="panel__icon" />
            Publicaciones
          </NavLink>
        </>
      }
    >
      <Outlet />
    </PanelLayout>
  )
}
