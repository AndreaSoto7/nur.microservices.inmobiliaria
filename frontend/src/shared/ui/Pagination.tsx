import { memo } from 'react'
import { Button } from './Button'

interface PaginationProps {
  page: number
  totalPages: number
  onPageChange: (page: number) => void
  /** Nombre del bloque para un lector de pantalla, si hay más de una paginación en la pantalla. */
  label?: string
}

export const Pagination = memo(function Pagination({
  page,
  totalPages,
  onPageChange,
  label = 'Paginación',
}: PaginationProps) {
  if (totalPages <= 1) return null
  return (
    <nav className="pagination" aria-label={label}>
      <Button variant="secondary" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
        Anterior
      </Button>
      <span aria-current="page">
        Página {page} de {totalPages}
      </span>
      <Button
        variant="secondary"
        disabled={page >= totalPages}
        onClick={() => onPageChange(page + 1)}
      >
        Siguiente
      </Button>
    </nav>
  )
})
