package com.inmobiliaria.listing.application;

import static com.inmobiliaria.listing.support.PropertyMother.T0;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.inmobiliaria.listing.application.PropertyCommandHandlersTest.MemoryStorage;
import com.inmobiliaria.listing.application.command.DeleteDraftPropertyCommand;
import com.inmobiliaria.listing.application.command.DeleteDraftPropertyHandler;
import com.inmobiliaria.listing.application.command.EditPropertyCommand;
import com.inmobiliaria.listing.application.command.EditPropertyHandler;
import com.inmobiliaria.listing.application.command.PausePropertyCommand;
import com.inmobiliaria.listing.application.command.PausePropertyHandler;
import com.inmobiliaria.listing.application.command.PropertyCommandSupport;
import com.inmobiliaria.listing.application.command.PublishPropertyCommand;
import com.inmobiliaria.listing.application.command.PublishPropertyHandler;
import com.inmobiliaria.listing.application.common.CommandMetadata;
import com.inmobiliaria.listing.application.exception.NotPropertyOwnerException;
import com.inmobiliaria.listing.application.exception.PropertyNotFoundException;
import com.inmobiliaria.listing.application.query.GetPropertyByIdHandler;
import com.inmobiliaria.listing.application.query.GetPropertyByIdQuery;
import com.inmobiliaria.listing.application.query.Viewer;
import com.inmobiliaria.listing.domain.event.PropertyEvent;
import com.inmobiliaria.listing.domain.exception.DomainException;
import com.inmobiliaria.listing.domain.model.Location;
import com.inmobiliaria.listing.domain.model.Money;
import com.inmobiliaria.listing.domain.model.Property;
import com.inmobiliaria.listing.domain.model.PropertyStatus;
import com.inmobiliaria.listing.support.FakeCatalogProjection;
import com.inmobiliaria.listing.support.FakeEventPublisher;
import com.inmobiliaria.listing.support.FixedClock;
import com.inmobiliaria.listing.support.InMemoryPropertyRepository;
import com.inmobiliaria.listing.support.InMemoryScheduledVisits;
import com.inmobiliaria.listing.support.PropertyMother;
import java.math.BigDecimal;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** El admin modera las publicaciones de cualquier agente, sin saltarse las reglas de estado. */
class AdminModerationTest {

    private static final UUID ADMIN_ID = UUID.fromString("1d2e3f40-5a6b-4c7d-8e9f-0a1b2c3d4e5f");

    private InMemoryPropertyRepository repository;
    private FakeCatalogProjection catalog;
    private FakeEventPublisher events;
    private PropertyCommandSupport support;
    private final InMemoryScheduledVisits scheduledVisits = new InMemoryScheduledVisits();
    private final CommandMetadata admin = CommandMetadata.admin(ADMIN_ID, "corr-admin");
    private final CommandMetadata owner = CommandMetadata.agent(PropertyMother.AGENT, "corr-owner");
    private final CommandMetadata otherAgent = CommandMetadata.agent(UUID.randomUUID(), "corr-other");

    @BeforeEach
    void setUp() {
        repository = new InMemoryPropertyRepository();
        catalog = new FakeCatalogProjection();
        events = new FakeEventPublisher();
        support = new PropertyCommandSupport(repository, catalog, events, new FixedClock(T0));
    }

    private Property stored(PropertyStatus status) {
        Property property = PropertyMother.inStatus(status);
        repository.save(property);
        catalog.sync(property);
        return property;
    }

    @Test
    void admin_can_edit_another_agents_listing_and_the_catalog_follows() {
        Property property = stored(PropertyStatus.PUBLISHED);

        new EditPropertyHandler(support).handle(new EditPropertyCommand(property.id(), "Título moderado", "",
                Money.bob(new BigDecimal("900000")), Location.ofZone("Equipetrol"), admin));

        assertThat(repository.get(property.id()).title()).isEqualTo("Título moderado");
        assertThat(events.events).singleElement().isInstanceOf(PropertyEvent.PropertyUpdated.class);
    }

    @Test
    void admin_can_pause_and_publish_again_another_agents_listing() {
        Property property = stored(PropertyStatus.PUBLISHED);

        new PausePropertyHandler(support, scheduledVisits).handle(new PausePropertyCommand(property.id(), admin));
        assertThat(repository.get(property.id()).status()).isEqualTo(PropertyStatus.PAUSED);
        assertThat(catalog.rows).doesNotContainKey(property.id());

        new PublishPropertyHandler(support).handle(new PublishPropertyCommand(property.id(), admin));
        assertThat(repository.get(property.id()).status()).isEqualTo(PropertyStatus.PUBLISHED);
    }

    @Test
    void admin_still_follows_the_state_rules() {
        Property property = stored(PropertyStatus.SOLD);

        assertThatThrownBy(() -> new EditPropertyHandler(support).handle(new EditPropertyCommand(property.id(),
                "Otro", "", Money.bob(new BigDecimal("1")), Location.ofZone("Norte"), admin)))
                .isInstanceOf(DomainException.class);
        assertThat(events.events).isEmpty();
    }

    @Test
    void owner_and_admin_can_delete_a_draft_with_its_photos() {
        for (CommandMetadata who : new CommandMetadata[] {owner, admin}) {
            Property draft = stored(PropertyStatus.DRAFT);
            MemoryStorage storage = new MemoryStorage();
            String photo = draft.images().getFirst().storageKey();
            storage.store(photo, new byte[] {1});

            new DeleteDraftPropertyHandler(support, storage)
                    .handle(new DeleteDraftPropertyCommand(draft.id(), who));

            assertThat(repository.findById(draft.id())).isEmpty();
            assertThat(storage.files).doesNotContainKey(photo);
        }
        assertThat(events.events).isEmpty();
    }

    @Test
    void another_agent_cannot_delete_a_draft() {
        Property draft = stored(PropertyStatus.DRAFT);

        assertThatThrownBy(() -> new DeleteDraftPropertyHandler(support, new MemoryStorage())
                .handle(new DeleteDraftPropertyCommand(draft.id(), otherAgent)))
                .isInstanceOf(NotPropertyOwnerException.class);
        assertThat(repository.findById(draft.id())).isPresent();
    }

    @Test
    void a_listing_that_was_published_is_not_deleted_even_by_the_admin() {
        Property paused = stored(PropertyStatus.PAUSED);

        assertThatThrownBy(() -> new DeleteDraftPropertyHandler(support, new MemoryStorage())
                .handle(new DeleteDraftPropertyCommand(paused.id(), admin)))
                .isInstanceOf(DomainException.class)
                .hasFieldOrPropertyWithValue("code", "PROPERTY_NOT_DELETABLE");
        assertThat(repository.findById(paused.id())).isPresent();
    }

    @Test
    void admin_sees_any_listing_but_another_agent_gets_not_found() {
        Property property = stored(PropertyStatus.DRAFT);
        GetPropertyByIdHandler handler = new GetPropertyByIdHandler(repository);

        assertThat(handler.handle(new GetPropertyByIdQuery(property.id(), Viewer.admin(ADMIN_ID))).id())
                .isEqualTo(property.id().value());
        assertThatThrownBy(() -> handler.handle(new GetPropertyByIdQuery(property.id(),
                Viewer.agent(UUID.randomUUID()))))
                .isInstanceOf(PropertyNotFoundException.class);
    }
}
