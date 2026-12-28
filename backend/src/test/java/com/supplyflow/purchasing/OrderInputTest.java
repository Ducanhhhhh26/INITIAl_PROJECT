package com.supplyflow.purchasing;

import com.supplyflow.purchasing.dto.OrderInput;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class OrderInputTest {
    @Test void rejectDuplicateAndFractionalReceiptLines() {
        var id=UUID.randomUUID().toString();
        var line=Map.of("purchaseOrderItemId",id,"quantity",2);
        for (var rows:List.of(List.of(line,line),List.of(Map.of("purchaseOrderItemId",id,"quantity",1.5)))) {
            assertThatThrownBy(()->OrderInput.parse(Map.of("version",2,"items",rows),false,true))
                .isInstanceOf(ResponseStatusException.class);
        }
    }
}
