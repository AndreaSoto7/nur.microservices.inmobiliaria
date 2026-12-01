package com.inmobiliaria.listing.presentation.rest;

import java.util.List;
import java.util.UUID;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.InvalidBearerTokenException;

/** El sub del JWT es el id del usuario (agentId o clientId). */
public final class CurrentUser {

    private CurrentUser() {
    }

    /** El claim roles lo emite identity (CLIENT, AGENT, ADMIN). */
    public static boolean isAdmin(Jwt jwt) {
        List<String> roles = jwt.getClaimAsStringList("roles");
        return roles != null && roles.contains("ADMIN");
    }

    public static UUID id(Jwt jwt) {
        try {
            return UUID.fromString(jwt.getSubject());
        } catch (IllegalArgumentException | NullPointerException e) {
            throw new InvalidBearerTokenException("El sub del token no es un UUID");
        }
    }
}
