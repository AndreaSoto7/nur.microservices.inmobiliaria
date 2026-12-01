package com.inmobiliaria.listing.domain.model;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.inmobiliaria.listing.domain.exception.DomainException;
import com.inmobiliaria.listing.support.PropertyMother;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;

class PropertyDeletionTest {

    @Test
    void a_draft_can_be_deleted() {
        assertThatCode(() -> PropertyMother.draft().ensureDeletable()).doesNotThrowAnyException();
    }

    /** Ya se publicó: visit tiene su copia, así que se pausa en vez de eliminarse. */
    @ParameterizedTest
    @EnumSource(value = PropertyStatus.class, names = "DRAFT", mode = EnumSource.Mode.EXCLUDE)
    void should_reject_deleting_a_property_that_was_published(PropertyStatus status) {
        Property property = PropertyMother.inStatus(status);

        assertThatThrownBy(property::ensureDeletable)
                .isInstanceOf(DomainException.class)
                .hasFieldOrPropertyWithValue("code", "PROPERTY_NOT_DELETABLE");
    }
}
