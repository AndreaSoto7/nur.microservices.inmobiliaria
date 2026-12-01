package com.inmobiliaria.listing.application.query;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * Fila de un listado: catálogo público, propiedades del agente (o todas, para el admin) o favoritos.
 * {@code agentId} solo viene en el listado de propiedades; en el catálogo y en favoritos es null.
 */
public record PropertySummaryView(
        UUID id,
        UUID agentId,
        String title,
        String propertyType,
        String operationType,
        String status,
        BigDecimal priceAmount,
        String priceCurrency,
        String zone,
        BigDecimal latitude,
        BigDecimal longitude,
        Integer bedrooms,
        Integer bathrooms,
        BigDecimal areaM2,
        List<String> features,
        String coverImageUrl,
        Instant publishedAt,
        Instant updatedAt) {
}
