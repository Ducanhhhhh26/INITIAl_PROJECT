package com.supplyflow.stock.dto;

import com.supplyflow.common.Input;
import com.supplyflow.inventory.service.Inventory;
import java.time.Instant;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

public final class Stock {
    private Stock() {}
    public enum Direction { IN, OUT }
    public enum Status { DRAFT, POSTED }
    public record Item(UUID id, UUID skuId, long quantity) {}
    public record Doc(UUID id, UUID warehouseId, Direction direction, Status status, long version,
                      Instant postedAt, UUID purchaseOrderId, List<Item> items, String documentCode, String orderCode) {}
    public record Movement(UUID id, UUID warehouseId, UUID skuId, UUID stockDocumentId,
                           UUID stockDocumentItemId, Direction direction, long quantity, Instant postedAt, UUID postedBy,
                           String documentCode, String postedByUsername, String orderCode) {}

    public record Draft(UUID warehouseId, Direction direction, long version, SortedMap<UUID,Long> lines) {
        public static Draft parse(Map<String,Object> body,boolean create) {
            var fields = new HashMap<>(body);
            Object raw = fields.remove("items");
            var input = new Input(fields).only("warehouseId",create ? "direction" : "version");
            UUID warehouse = Input.uuid(fields.get("warehouseId"));
            Direction direction = null;
            if (create) {
                try { direction = Direction.valueOf(input.text("direction")); }
                catch (IllegalArgumentException ex) { throw Input.invalid(); }
            }
            if (raw == null) throw Input.invalid();
            if (!(raw instanceof List<?> items)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
            var lines = new TreeMap<UUID,Long>();
            for (Object row : items) {
                if (!(row instanceof Map<?,?> line) || !Set.of("skuId","quantity").containsAll(line.keySet()))
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
                UUID sku = Input.uuid(line.get("skuId"));
                Object amount = line.get("quantity");
                if (!(amount instanceof Integer || amount instanceof Long)) throw Input.invalid();
                long n = ((Number)amount).longValue();
                if (n <= 0 || n > Inventory.MAX || lines.merge(sku,n,Long::sum) > Inventory.MAX)
                    throw Input.invalid();
            }
            return new Draft(warehouse,direction,create ? 0 : input.version(),lines);
        }
    }
}
