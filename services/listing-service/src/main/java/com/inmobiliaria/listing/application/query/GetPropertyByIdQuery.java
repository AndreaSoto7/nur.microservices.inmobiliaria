package com.inmobiliaria.listing.application.query;

import com.inmobiliaria.listing.domain.model.PropertyId;

public record GetPropertyByIdQuery(PropertyId propertyId, Viewer viewer) {
}
