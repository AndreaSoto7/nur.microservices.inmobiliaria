/**
 * Qué listas cambian cuando llega un aviso en vivo: así el agente ve la solicitud nueva en su pantalla sin
 * recargar, y el cliente la visita programada. Solo se vuelven a pedir las que están en pantalla (React Query
 * no recarga las inactivas). Un tipo desconocido no refresca nada más que los avisos.
 */
const AGENT_VISITS = [['agent-visits'], ['agent-leads']]
const MY_VISITS = [['my-visits']]

const QUERIES_BY_TYPE: Record<string, string[][]> = {
  VISIT_REQUESTED: AGENT_VISITS,
  VISIT_CANCELLED_BY_CLIENT: AGENT_VISITS,
  VISIT_TIME_PROPOSED_BY_CLIENT: AGENT_VISITS,
  VISIT_PROPOSAL_ACCEPTED: AGENT_VISITS,
  INQUIRY_RECEIVED: [['agent-inquiries'], ['agent-leads']],
  PROPERTY_RESERVED: [['agent-properties'], ['agent-property'], ['agent-leads']],
  VISIT_SCHEDULED: MY_VISITS,
  VISIT_TIME_PROPOSED: MY_VISITS,
  VISIT_REJECTED: MY_VISITS,
  VISIT_CANCELLED: MY_VISITS,
  VISIT_COMPLETED: MY_VISITS,
  INQUIRY_REPLIED: [['my-inquiries'], ['my-inquiry']],
}

/** Las claves de React Query a refrescar ante un aviso de ese tipo (además de los avisos). */
export function queriesToRefresh(type: string | undefined): string[][] {
  return [['notifications'], ...((type && QUERIES_BY_TYPE[type]) || [])]
}
