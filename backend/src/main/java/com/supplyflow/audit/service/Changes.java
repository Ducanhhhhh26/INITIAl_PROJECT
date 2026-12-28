package com.supplyflow.audit.service;

import java.util.Objects;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;

@Service
@Transactional(propagation=Propagation.MANDATORY)
public class Changes {
    // Only identifiers and known event names may cross the audit boundary.
    public enum Action {
        USER_CREATED("user"), ACCESS_CHANGED("user"),
        PRODUCT_CREATED("product"), PRODUCT_UPDATED("product"),
        SKU_CREATED("sku"), SKU_UPDATED("sku"),
        WAREHOUSE_CREATED("warehouse"), WAREHOUSE_UPDATED("warehouse"),
        SUPPLIER_CREATED("supplier"), SUPPLIER_UPDATED("supplier"),
        PO_SUBMITTED("purchase_order"), PO_APPROVED("purchase_order"), PO_RECEIVED("purchase_order"),
        STOCK_POSTED("stock_document");

        private final String type;
        Action(String type) { this.type=type; }

        UUID scope(UUID objectId,UUID warehouse) {
            return switch (this) {
                case WAREHOUSE_CREATED,WAREHOUSE_UPDATED -> objectId;
                case PO_SUBMITTED,PO_APPROVED,PO_RECEIVED,STOCK_POSTED -> Objects.requireNonNull(warehouse);
                default -> null;
            };
        }
    }

    private final JdbcTemplate db;
    public Changes(JdbcTemplate db) { this.db=db; }

    public void record(UUID actorId,UUID id,Action action) {
        record(actorId,id,action,null);
    }

    public void record(UUID actorId,UUID id,Action action,UUID warehouse) {
        db.update("""
            INSERT INTO audit_logs(id,actor_id,warehouse_id,action,object_type,object_id,result)
            VALUES(?,?,?,?,?,?,'SUCCESS')
            """,UUID.randomUUID(),Objects.requireNonNull(actorId),action.scope(id,warehouse),action.name(),action.type,id);
    }
}
