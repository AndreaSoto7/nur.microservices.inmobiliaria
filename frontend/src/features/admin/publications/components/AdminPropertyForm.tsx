import { memo, useState } from 'react'
import type { FormEvent } from 'react'
import type { EditPropertyRequest, PropertyDetail } from '../../../../core/models/listing'
import { Button } from '../../../../shared/ui/Button'
import { TextAreaField } from '../../../../shared/ui/TextAreaField'
import { TextField } from '../../../../shared/ui/TextField'

interface AdminPropertyFormProps {
  property: PropertyDetail
  saving: boolean
  onSave: (request: EditPropertyRequest) => void
}

/**
 * Dumb: lo que el admin puede corregir de una publicación (título, descripción, precio y zona). La ubicación en
 * el mapa se conserva tal cual; fotos y características son del agente.
 */
export const AdminPropertyForm = memo(function AdminPropertyForm({
  property,
  saving,
  onSave,
}: AdminPropertyFormProps) {
  const [title, setTitle] = useState(property.title)
  const [description, setDescription] = useState(property.description)
  const [price, setPrice] = useState(String(property.price.amount))
  const [zone, setZone] = useState(property.location.zone)
  const [address, setAddress] = useState(property.location.address ?? '')
  const amount = Number(price)
  const priceError = price !== '' && !(amount > 0) ? 'El precio debe ser mayor a 0.' : undefined

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!(amount > 0) || !title.trim() || !zone.trim()) return
    onSave({
      title: title.trim(),
      description: description.trim(),
      price: { amount, currency: property.price.currency },
      location: {
        ...property.location,
        zone: zone.trim(),
        address: address.trim() || undefined,
      },
    })
  }

  return (
    <form className="card stack admin-form" onSubmit={handleSubmit} aria-label="Editar publicación">
      <TextField
        label="Título"
        value={title}
        maxLength={150}
        required
        onChange={(event) => setTitle(event.target.value)}
      />
      <TextAreaField
        label="Descripción"
        value={description}
        maxLength={5000}
        onChange={(event) => setDescription(event.target.value)}
      />
      <TextField
        label="Precio (Bs)"
        type="number"
        min={1}
        inputMode="decimal"
        value={price}
        required
        error={priceError}
        onChange={(event) => setPrice(event.target.value)}
      />
      <TextField
        label="Zona"
        value={zone}
        maxLength={100}
        required
        onChange={(event) => setZone(event.target.value)}
      />
      <TextField
        label="Dirección"
        value={address}
        maxLength={200}
        onChange={(event) => setAddress(event.target.value)}
      />
      <div className="action-bar">
        <Button type="submit" disabled={saving || Boolean(priceError)}>
          {saving ? 'Guardando…' : 'Guardar cambios'}
        </Button>
      </div>
    </form>
  )
})
