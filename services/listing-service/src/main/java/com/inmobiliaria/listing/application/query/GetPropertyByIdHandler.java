package com.inmobiliaria.listing.application.query;

import com.inmobiliaria.listing.application.exception.PropertyNotFoundException;
import com.inmobiliaria.listing.domain.repository.PropertyRepository;
import org.springframework.transaction.annotation.Transactional;

/**
 * Detalle para el agente dueño o el admin, en cualquier estado. A otro agente le responde 404: no sabe que existe.
 */
public class GetPropertyByIdHandler {

    private final PropertyRepository properties;

    public GetPropertyByIdHandler(PropertyRepository properties) {
        this.properties = properties;
    }

    @Transactional(readOnly = true)
    public PropertyDetailView handle(GetPropertyByIdQuery query) {
        return properties.findById(query.propertyId())
                .filter(p -> query.viewer().canSee(p.agentId()))
                .map(PropertyDetailView::from)
                .orElseThrow(() -> new PropertyNotFoundException(query.propertyId()));
    }
}
