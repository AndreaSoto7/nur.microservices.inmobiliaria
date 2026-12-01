package com.inmobiliaria.listing.application.query;

import com.inmobiliaria.listing.application.common.PageRequest;
import com.inmobiliaria.listing.domain.model.PropertyStatus;
import java.util.Optional;
import java.util.UUID;

/** Las propiedades de todos los agentes, o de uno, para el admin. Solo la pide la API con rol ADMIN. */
public record ListAllPropertiesQuery(Optional<UUID> agentId, Optional<PropertyStatus> status, PageRequest page) {
}
