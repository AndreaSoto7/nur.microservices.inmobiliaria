import { NavLink, Outlet } from 'react-router'
import { CalendarIcon, ChatIcon, HouseIcon, TargetIcon } from '../../shared/ui/icons'
import { PanelLayout } from '../../shared/ui/PanelLayout'

/** Smart: el menú lateral común de las pantallas del agente. */
export function AgentLayout() {
  return (
    <PanelLayout
      title="Panel de agente"
      navLabel="Panel de agente"
      nav={
        <>
          <NavLink to="/agent/properties">
            <HouseIcon className="panel__icon" />
            Mis propiedades
          </NavLink>
          <NavLink to="/agent/visit-requests">
            <CalendarIcon className="panel__icon" />
            Solicitudes
          </NavLink>
          <NavLink to="/agent/inquiries">
            <ChatIcon className="panel__icon" />
            Consultas
          </NavLink>
          <NavLink to="/agent/leads">
            <TargetIcon className="panel__icon" />
            Oportunidades
          </NavLink>
        </>
      }
    >
      <Outlet />
    </PanelLayout>
  )
}
