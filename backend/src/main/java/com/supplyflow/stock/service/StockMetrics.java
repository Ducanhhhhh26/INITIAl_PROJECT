package com.supplyflow.stock.service;

import com.supplyflow.common.AnalyticsScope;
import java.time.Instant;
import java.util.*;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;

@Service
public class StockMetrics {
    private final NamedParameterJdbcTemplate db;
    public StockMetrics(NamedParameterJdbcTemplate db) { this.db=db; }

    public record Site(UUID warehouseId,String name,long lowStockSkuCount,long postedDocumentCount,long inbound,long outbound) {}
    public record Day(String day,String unit,String inbound,String outbound) {}
    public record Top(UUID productId,String product,long movementCount) {}
    public record Recent(UUID id,UUID documentId,String warehouse,String product,String sku,String unit,
                         long quantity,String direction,Instant postedAt,String documentCode,String warehouseCode) {}
    public record Summary(List<Site> warehouses,List<Day> trend,List<Top> topProducts,List<Recent> recent) {}

    public Summary read(AnalyticsScope scope,Map<UUID,Long> low) {
        var params=scope.params();
        String posted=" WITH posted AS (SELECT d.* FROM stock_documents d JOIN ("+scope.sites()+
            ") allowed ON allowed.id=d.warehouse_id WHERE d.status='POSTED'"+scope.period()+") ";
        var sites=db.query(posted+"""
            SELECT w.id,w.name,count(d.id),count(d.id) FILTER (WHERE d.direction='IN'),
                   count(d.id) FILTER (WHERE d.direction='OUT')
            FROM warehouses w LEFT JOIN posted d ON d.warehouse_id=w.id
            WHERE w.id IN (
            """+scope.sites()+") GROUP BY w.id ORDER BY w.name,w.id",params,(r,i)->{
                UUID id=r.getObject(1,UUID.class);
                return new Site(id,r.getString(2),low.getOrDefault(id,0L),r.getLong(3),r.getLong(4),r.getLong(5));
            });
        String lines="""
             FROM posted d JOIN stock_document_items i ON i.stock_document_id=d.id
             JOIN stock_movements m ON m.stock_document_item_id=i.id
             JOIN skus s ON s.id=i.sku_id
            """;
        var trend=db.query(posted+"""
            SELECT date(d.posted_at AT TIME ZONE 'Asia/Ho_Chi_Minh'),s.unit,
                sum(CASE WHEN m.direction='IN' THEN m.quantity ELSE 0 END),
                sum(CASE WHEN m.direction='OUT' THEN m.quantity ELSE 0 END)
            """+lines+" GROUP BY 1,2 ORDER BY 1,2",params,
            (r,i)->new Day(r.getString(1),r.getString(2),r.getString(3),r.getString(4)));
        var top=db.query(posted+"SELECT p.id,p.name,count(*)"+lines+"""
            JOIN products p ON p.id=s.product_id GROUP BY p.id ORDER BY count(*) DESC,p.id LIMIT 5
            """,params,(r,i)->new Top(r.getObject(1,UUID.class),r.getString(2),r.getLong(3)));
        List<Recent> recent=scope.details()?db.query(posted+"""
            SELECT m.id,d.id,w.name,p.name,s.code,s.unit,m.quantity,m.direction,d.posted_at,d.document_code,w.warehouse_code
            """+lines+"""
            JOIN products p ON p.id=s.product_id JOIN warehouses w ON w.id=d.warehouse_id
            ORDER BY d.posted_at DESC,m.id LIMIT 5
            """,params,(r,i)->new Recent(r.getObject(1,UUID.class),r.getObject(2,UUID.class),
            r.getString(3),r.getString(4),r.getString(5),r.getString(6),r.getLong(7),r.getString(8),
            r.getTimestamp(9).toInstant(),r.getString(10),r.getString(11))):List.of();
        return new Summary(sites,trend,top,recent);
    }
}
