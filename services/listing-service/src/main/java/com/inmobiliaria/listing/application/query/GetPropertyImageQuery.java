package com.inmobiliaria.listing.application.query;

import java.util.UUID;

/** viewer es quien mandó un token; null si la pidió un visitante anónimo. */
public record GetPropertyImageQuery(UUID propertyId, UUID imageId, Viewer viewer) {

    public static GetPropertyImageQuery anonymous(UUID propertyId, UUID imageId) {
        return new GetPropertyImageQuery(propertyId, imageId, null);
    }
}
