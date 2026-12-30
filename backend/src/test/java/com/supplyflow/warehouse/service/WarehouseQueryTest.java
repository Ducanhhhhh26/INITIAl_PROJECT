package com.supplyflow.warehouse.service;

import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import static org.assertj.core.api.Assertions.*;

class WarehouseQueryTest {
    @Test void normalizesOptionalRegionAndRejectsSeparators() {
        assertThat(WarehouseQuery.regionCode(" hn ")).isEqualTo("HN");
        assertThat(WarehouseQuery.regionCode(" ")).isNull();
        assertThatThrownBy(()->WarehouseQuery.regionCode("HN-001")).isInstanceOf(ResponseStatusException.class);
    }
}
