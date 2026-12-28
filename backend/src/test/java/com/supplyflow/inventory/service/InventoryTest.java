package com.supplyflow.inventory.service;

import com.supplyflow.stock.dto.Stock.Draft;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import static org.assertj.core.api.Assertions.*;

class InventoryTest {
    @Test void safeBounds() {
        assertThat(Inventory.next(100,50)).isEqualTo(150);
        assertThat(Inventory.next(100,-100)).isZero();
        assertThatThrownBy(()->Inventory.next(0,-1)).isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(()->Inventory.next(Inventory.MAX,1)).isInstanceOf(ResponseStatusException.class);
    }

    @Test void duplicateSkuCannotOverflow() {
        var item = Map.of("skuId",UUID.randomUUID().toString(),"quantity",Inventory.MAX);
        assertThatThrownBy(()->Draft.parse(Map.of("warehouseId",UUID.randomUUID().toString(),
            "direction","IN","items",List.of(item,item)),true)).isInstanceOf(ResponseStatusException.class);
    }
}
