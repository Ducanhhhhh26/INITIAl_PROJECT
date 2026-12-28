package com.supplyflow.auth;

import com.supplyflow.user.service.Accounts.*;
import java.util.*;
import org.junit.jupiter.api.Test;

class ScopeTest {
    @Test
    void verifiesAccess() { verify(); }
    static void verify() {
        UUID a=UUID.randomUUID(),b=UUID.randomUUID();
        for(Role role:Role.values()) {
            var actor=new Actor(UUID.randomUUID(),role,Set.of(a));
            boolean admin=role==Role.ADMIN;
            if (!actor.canReadWarehouse(a) || actor.canReadWarehouse(b)!=admin
                || actor.managesCatalog()!=admin || actor.canReadWarehouse(null))
                throw new AssertionError(role);
        }
    }
}
