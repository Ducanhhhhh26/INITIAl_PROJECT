package com.supplyflow.auth.service;

import java.util.UUID;
import org.springframework.security.access.AccessDeniedException;
import com.supplyflow.user.service.Accounts.Actor;

public final class WarehouseScope {
    private WarehouseScope() {}
    public static void requireRead(Actor actor, UUID id) {
        if (!actor.canReadWarehouse(id)) throw new AccessDeniedException("Warehouse access denied");
    }
}
