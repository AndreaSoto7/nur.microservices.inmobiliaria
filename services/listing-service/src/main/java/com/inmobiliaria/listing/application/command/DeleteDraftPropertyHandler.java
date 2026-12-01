package com.inmobiliaria.listing.application.command;

import com.inmobiliaria.listing.application.port.ImageStorage;
import com.inmobiliaria.listing.domain.model.Property;
import com.inmobiliaria.listing.domain.model.PropertyImage;
import java.util.List;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/**
 * Eliminar un borrador: el dueño o un ADMIN; solo en DRAFT (PROPERTY_NOT_DELETABLE si no). No publica eventos:
 * un borrador nunca salió del servicio. Las fotos se borran recién cuando la transacción confirma.
 */
public class DeleteDraftPropertyHandler {

    private final PropertyCommandSupport support;
    private final ImageStorage storage;

    public DeleteDraftPropertyHandler(PropertyCommandSupport support, ImageStorage storage) {
        this.support = support;
        this.storage = storage;
    }

    @Transactional
    public void handle(DeleteDraftPropertyCommand command) {
        Property property = support.loadForChange(command.propertyId(), command.metadata());
        property.ensureDeletable();
        List<String> files = property.images().stream().map(PropertyImage::storageKey).toList();
        support.delete(property);
        deleteFilesAfterCommit(files);
    }

    private void deleteFilesAfterCommit(List<String> storageKeys) {
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            storageKeys.forEach(storage::delete);
            return;
        }
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                storageKeys.forEach(storage::delete);
            }
        });
    }
}
