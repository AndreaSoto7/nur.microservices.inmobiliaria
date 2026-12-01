/** Funciones puras de la vista del catálogo (lista + mapa), con tests. */

export interface ZoneCount {
  zone: string
  count: number
  /** Portada de la primera propiedad con foto de esa zona, para el círculo del atajo. */
  coverImageUrl?: string
}

/** Zonas de una página de resultados, de la que más tiene a la que menos. */
export function zonesOf(
  properties: { zone: string; coverImageUrl?: string | null }[],
): ZoneCount[] {
  const zones = new Map<string, ZoneCount>()
  for (const { zone, coverImageUrl } of properties) {
    const current = zones.get(zone) ?? { zone, count: 0 }
    current.count += 1
    if (!current.coverImageUrl && coverImageUrl) current.coverImageUrl = coverImageUrl
    zones.set(zone, current)
  }
  return [...zones.values()].sort((a, b) => b.count - a.count || a.zone.localeCompare(b.zone, 'es'))
}

/** Cuántas propiedades no se pueden mostrar en el mapa porque no tienen coordenadas. */
export function countWithoutLocation(
  properties: { latitude?: number | null; longitude?: number | null }[],
): number {
  return properties.filter((p) => p.latitude == null || p.longitude == null).length
}

/** Id de la fila de una propiedad: el mapa la lleva a la vista al tocar su marcador. */
export function rowId(propertyId: string): string {
  return `property-${propertyId}`
}
