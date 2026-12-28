package com.supplyflow.inventory.service;

import com.supplyflow.auth.service.ScopedQuery;
import com.supplyflow.common.Input;
import com.supplyflow.common.exception.StockConflict;
import com.supplyflow.user.service.Accounts.Actor;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;

@Service
public class Inventory {
    public static final long MAX = 9_007_199_254_740_991L;
    public record Balance(UUID warehouseId, UUID skuId, long onHand, Long minimumStock, Boolean lowStock) {}
    private final JdbcTemplate db;

    public Inventory(JdbcTemplate db) { this.db = db; }

    @Transactional(readOnly=true,isolation=Isolation.REPEATABLE_READ)
    public ScopedQuery.Page<Balance> list(Actor actor,UUID warehouse,UUID sku,String search,Boolean low,int page,int size) {
        var query = new ScopedQuery(actor,warehouse,
            "inventory_balances b JOIN skus s ON s.id=b.sku_id JOIN products p ON p.id=s.product_id");
        query.filter("sku_id=:sku","sku",sku);
        query.filter("strpos(lower(concat_ws(' ',s.code,s.barcode,p.name)),lower(:q))>0","q",search);
        query.filter("(on_hand < minimum_stock)=:low","low",low);
        return query.page(db,"warehouse_id,sku_id,on_hand,minimum_stock,on_hand < minimum_stock",
            "warehouse_id,sku_id",page,size,(r,i)->new Balance(r.getObject(1,UUID.class),r.getObject(2,UUID.class),
                r.getLong(3),r.getObject(4,Long.class),r.getObject(5,Boolean.class)));
    }

    @Transactional(propagation=Propagation.MANDATORY)
    public boolean hasPosting(UUID sku) {
        // A posted balance persists even after its stock returns to zero.
        return Boolean.TRUE.equals(db.queryForObject(
            "SELECT EXISTS(SELECT 1 FROM inventory_balances WHERE sku_id=? AND version>0)",Boolean.class,sku));
    }

    static long next(long current,long delta) {
        if (delta == 0 || delta > MAX || delta < -MAX || delta > MAX-current) throw Input.invalid();
        if (current + delta < 0) throw new StockConflict("INSUFFICIENT_STOCK");
        return current + delta;
    }

    // Called in deterministic SKU order under a locked stock document.
    @Transactional(propagation=Propagation.MANDATORY)
    public void apply(Actor actor, UUID warehouse, UUID sku, long delta) {
        ScopedQuery.require(actor, warehouse);
        db.update("INSERT INTO inventory_balances(warehouse_id,sku_id) VALUES(?,?) ON CONFLICT DO NOTHING",warehouse,sku);
        long current = db.queryForObject(
            "SELECT on_hand FROM inventory_balances WHERE warehouse_id=? AND sku_id=? FOR UPDATE",
            Long.class,warehouse,sku);
        db.update("""
            UPDATE inventory_balances SET on_hand=?,version=version+1,updated_at=clock_timestamp()
            WHERE warehouse_id=? AND sku_id=?
            """,next(current,delta),warehouse,sku);
    }
}
