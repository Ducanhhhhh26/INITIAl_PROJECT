package com.supplyflow.purchasing.dto;

import com.supplyflow.common.Input;
import com.supplyflow.inventory.service.Inventory;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

public record OrderInput(UUID warehouse,UUID supplier,long version,Map<UUID,Long> lines) {
    public static OrderInput parse(Map<String,Object> body,boolean create,boolean receipt) {
        var fields=new HashMap<>(body);
        Object raw=fields.remove("items");
        var input=new Input(fields);
        if (receipt) input.only("version");
        else if (create) input.only("warehouseId","supplierId");
        else input.only("warehouseId","supplierId","version");
        if (!(raw instanceof List<?> items) || items.isEmpty()) throw Input.invalid();
        var lines=new TreeMap<UUID,Long>();
        String key=receipt?"purchaseOrderItemId":"skuId";
        for (Object item:items) {
            if (!(item instanceof Map<?,?> row) || !Set.of(key,"quantity").containsAll(row.keySet()))
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
            UUID id=Input.uuid(row.get(key));
            Object value=row.get("quantity");
            if (!(value instanceof Integer || value instanceof Long)) throw Input.invalid();
            long quantity=((Number)value).longValue();
            if (quantity<1 || quantity>Inventory.MAX || lines.put(id,quantity)!=null) throw Input.invalid();
        }
        return new OrderInput(receipt?null:Input.uuid(fields.get("warehouseId")),
            receipt?null:Input.uuid(fields.get("supplierId")),create?0:input.version(),lines);
    }
}
