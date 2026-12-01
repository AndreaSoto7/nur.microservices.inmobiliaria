package com.inmobiliaria.listing.application.query;

import com.inmobiliaria.listing.application.common.PageResult;
import org.springframework.transaction.annotation.Transactional;

/** El admin ve las publicaciones de todos los agentes, en todos los estados, para moderarlas. */
public class ListAllPropertiesHandler {

    private final PropertyReadModel readModel;

    public ListAllPropertiesHandler(PropertyReadModel readModel) {
        this.readModel = readModel;
    }

    @Transactional(readOnly = true)
    public PageResult<PropertySummaryView> handle(ListAllPropertiesQuery query) {
        return readModel.listAll(query.agentId(), query.status(), query.page());
    }
}
