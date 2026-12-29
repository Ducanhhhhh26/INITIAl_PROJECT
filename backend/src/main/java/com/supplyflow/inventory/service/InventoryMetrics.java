package com.supplyflow.inventory.service;

import com.supplyflow.common.AnalyticsScope;
import java.util.*;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;

@Service
public class InventoryMetrics {
    private final NamedParameterJdbcTemplate db;
    public InventoryMetrics(NamedParameterJdbcTemplate db) { this.db=db; }

    public record Counts(long productCount,long skuCount,long lowStockSkuCount,long outOfStockSkuCount) {}
    public record Total(String unit,String quantity) {}
    public record Alert(UUID warehouseId,UUID skuId,String sku,String product,String name,long qty,Long min,String unit) {}
    public record Summary(Counts counts,List<Total> totals,List<Alert> alerts,Map<UUID,Long> lowBySite) {}

    public Summary read(AnalyticsScope scope) {
        var args=scope.params();
        String balances=" FROM inventory_balances b JOIN skus s ON s.id=b.sku_id "+
            "JOIN ("+scope.sites()+") w ON w.id=b.warehouse_id ";
        String catalog=scope.global() ? "(SELECT count(*) FROM products), (SELECT count(*) FROM skus)"
            : "count(DISTINCT s.product_id),count(DISTINCT s.id)";
        var counts=db.queryForObject("SELECT "+catalog+"""
            , count(DISTINCT s.id) FILTER (WHERE b.on_hand<b.minimum_stock),
              count(DISTINCT s.id) FILTER (WHERE b.on_hand=0)
            """+balances,args,(r,i)->new Counts(r.getLong(1),r.getLong(2),r.getLong(3),r.getLong(4)));
        var totals=db.query("SELECT s.unit,sum(b.on_hand)"+balances+" GROUP BY s.unit ORDER BY s.unit",args,
            (r,i)->new Total(r.getString(1),r.getString(2)));
        var low=new HashMap<UUID,Long>();
        db.query("SELECT b.warehouse_id,count(*)"+balances+" WHERE b.on_hand<b.minimum_stock GROUP BY b.warehouse_id",
            args,r->{ low.put(r.getObject(1,UUID.class),r.getLong(2)); });
        List<Alert> alerts=scope.details()?db.query("""
            SELECT b.warehouse_id,s.id,s.code,p.name,site.name,b.on_hand,b.minimum_stock,s.unit
            """+balances+"""
            JOIN products p ON p.id=s.product_id JOIN warehouses site ON site.id=w.id
            WHERE b.on_hand=0 OR b.on_hand<b.minimum_stock
            ORDER BY b.on_hand=0 DESC,b.minimum_stock-b.on_hand DESC NULLS LAST,b.warehouse_id,s.id LIMIT 10
            """,args,(r,i)->new Alert(r.getObject(1,UUID.class),r.getObject(2,UUID.class),r.getString(3),
            r.getString(4),r.getString(5),r.getLong(6),r.getObject(7,Long.class),r.getString(8))):List.of();
        return new Summary(counts,totals,alerts,low);
    }
}
