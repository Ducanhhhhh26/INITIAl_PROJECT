package com.supplyflow.dashboard;

import com.supplyflow.common.AnalyticsScope;
import com.supplyflow.user.service.Accounts.*;
import java.util.*;
import java.time.Instant;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.server.ResponseStatusException;
import static org.assertj.core.api.Assertions.*;

class AnalyticsScopeTest {
    @Test void scopeAndPeriod() {
        var site=UUID.randomUUID();
        var manager=new Actor(UUID.randomUUID(),Role.MANAGER,Set.of(site));
        assertThatThrownBy(()->new AnalyticsScope(manager,UUID.randomUUID(),null,null))
            .isInstanceOf(AccessDeniedException.class);
        assertThatThrownBy(()->new AnalyticsScope(manager,site,Instant.EPOCH,Instant.EPOCH))
            .isInstanceOf(ResponseStatusException.class);
        assertThat(new AnalyticsScope(manager,site,null,null).details()).isTrue();
        assertThat(new AnalyticsScope(new Actor(UUID.randomUUID(),Role.ADMIN,Set.of()),null,null,null).details()).isFalse();
    }
}
