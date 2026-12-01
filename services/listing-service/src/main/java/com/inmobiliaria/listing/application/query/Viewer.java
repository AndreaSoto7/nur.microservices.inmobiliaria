package com.inmobiliaria.listing.application.query;

import java.util.Objects;
import java.util.UUID;

/**
 * Quién pide una consulta de propiedades que no son públicas: el agente ve las suyas y el admin, todas (para
 * moderarlas).
 */
public record Viewer(UUID userId, boolean admin) {

    public Viewer {
        Objects.requireNonNull(userId);
    }

    public static Viewer agent(UUID userId) {
        return new Viewer(userId, false);
    }

    public static Viewer admin(UUID userId) {
        return new Viewer(userId, true);
    }

    public boolean canSee(UUID agentId) {
        return admin || userId.equals(agentId);
    }
}
