package com.inmobiliaria.listing.domain.model;

/**
 * Quién pide un cambio. SYSTEM es una política que reacciona a un evento (ADR 0005). ADMIN modera las
 * publicaciones de los agentes: ve, edita, pausa, vuelve a publicar y elimina borradores ajenos.
 */
public enum Actor {
    CLIENT,
    AGENT,
    ADMIN,
    SYSTEM
}
