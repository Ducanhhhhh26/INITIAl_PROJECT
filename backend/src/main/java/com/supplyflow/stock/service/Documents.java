package com.supplyflow.stock.service;

import com.supplyflow.audit.service.Changes;
import com.supplyflow.auth.service.ScopedQuery;
import com.supplyflow.common.Input;
import com.supplyflow.common.exception.StockConflict;
import com.supplyflow.inventory.service.Inventory;
import com.supplyflow.product.service.Catalog;
import com.supplyflow.stock.dto.Stock.*;
import com.supplyflow.user.service.Accounts.Actor;
import java.sql.*;
import java.time.Instant;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@Service
@Transactional
public class Documents {
    private final JdbcTemplate db;
    private final Inventory inventory;
    private final Changes audit;

    private final Catalog catalog;

    public Documents(JdbcTemplate db,Inventory inventory,Changes audit,Catalog catalog) {
        this.catalog=catalog;
        this.db=db;
        this.inventory=inventory;
        this.audit=audit;
    }

    private record Header(UUID id, UUID warehouse, Direction direction, Status status, long version, Instant posted, UUID po, String code, String orderCode) {
        Doc with(List<Item> items) { return new Doc(id,warehouse,direction,status,version,posted,po,items,code,orderCode); }

        void check(long expected,boolean posting) {
            if (status != Status.DRAFT) throw new StockConflict(posting ? "ALREADY_POSTED" : "INVALID_STATE");
            if (version != expected) throw new StockConflict("VERSION_CONFLICT");
        }
    }

    private static final String COLUMNS = "id,warehouse_id,direction,status,version,posted_at,purchase_order_id,document_code,"+
        "(SELECT p.order_code FROM purchase_orders p WHERE p.id=stock_documents.purchase_order_id)";

    private Header header(ResultSet row,int index) throws SQLException {
        Timestamp posted = row.getTimestamp(6);
        return new Header(row.getObject(1,UUID.class),row.getObject(2,UUID.class),Direction.valueOf(row.getString(3)),
            Status.valueOf(row.getString(4)),row.getLong(5),posted == null ? null : posted.toInstant(),row.getObject(7,UUID.class),row.getString(8),row.getString(9));
    }

    private Header read(Actor actor,UUID id,boolean lock) {
        var headers = db.query("SELECT "+COLUMNS+" FROM stock_documents WHERE id=?"+(lock ? " FOR UPDATE" : ""),
            this::header,id);
        if (headers.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        var header = headers.getFirst();
        ScopedQuery.require(actor,header.warehouse());
        return header;
    }

    private List<Item> lines(UUID id) {
        return db.query("""
            SELECT id,sku_id,quantity FROM stock_document_items WHERE stock_document_id=? ORDER BY sku_id
            """,(r,i)->new Item(r.getObject(1,UUID.class),r.getObject(2,UUID.class),r.getLong(3)),id);
    }

    @Transactional(readOnly=true,isolation=Isolation.REPEATABLE_READ)
    public Doc detail(Actor actor,UUID id) {
        return read(actor,id,false).with(lines(id));
    }

    @Transactional(readOnly=true,isolation=Isolation.REPEATABLE_READ)
    public ScopedQuery.Page<Doc> list(Actor actor,UUID warehouse,Direction direction,Status status,UUID po,int page,int size) {
        var query = new ScopedQuery(actor,warehouse,"stock_documents");
        query.filter("direction=:direction","direction",direction == null ? null : direction.name());
        query.filter("status=:status","status",status == null ? null : status.name());
        query.filter("purchase_order_id=:po","po",po);
        var headers = query.page(db,COLUMNS,"id",page,size,this::header);
        var grouped = new HashMap<UUID,List<Item>>();
        if (!headers.items().isEmpty()) {
            var ids = headers.items().stream().map(Header::id).toList();
            new org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate(db).query("""
                SELECT stock_document_id,id,sku_id,quantity FROM stock_document_items
                WHERE stock_document_id IN (:ids) ORDER BY stock_document_id,sku_id
                """, Map.of("ids",ids), row -> {
                    var item = new Item(row.getObject(2,UUID.class),row.getObject(3,UUID.class),row.getLong(4));
                    grouped.computeIfAbsent(row.getObject(1,UUID.class),key -> new ArrayList<>()).add(item);
                });
        }
        var docs = headers.items().stream().map(h -> h.with(grouped.getOrDefault(h.id(),List.of()))).toList();
        return new ScopedQuery.Page<>(docs,page,size,headers.totalElements());
    }

    public Doc save(Actor actor,UUID id,Draft draft) {
        if (id != null) read(actor,id,true).check(draft.version(),false);
        ScopedQuery.require(actor,draft.warehouseId());
        if (id == null) {
            id = UUID.randomUUID();
            db.update("INSERT INTO stock_documents(id,warehouse_id,direction,created_by) VALUES(?,?,?,?)",
                id,draft.warehouseId(),draft.direction().name(),actor.userId());
        } else {
            db.update("UPDATE stock_documents SET warehouse_id=?,version=version+1,updated_at=now() WHERE id=?",
                draft.warehouseId(),id);
            db.update("DELETE FROM stock_document_items WHERE stock_document_id=?",id);
        }
        for (var line : draft.lines().entrySet()) {
            catalog.lockSku(line.getKey());
            db.update("INSERT INTO stock_document_items(id,stock_document_id,sku_id,quantity) VALUES(?,?,?,?)",
                UUID.randomUUID(),id,line.getKey(),line.getValue());
        }
        return detail(actor,id);
    }

    public record ApprovedLine(UUID id,UUID skuId,long quantity) {}

    @Transactional(propagation=Propagation.MANDATORY)
    public Doc receive(Actor actor,UUID po,UUID warehouse,List<ApprovedLine> lines) {
        ScopedQuery.require(actor,warehouse);
        UUID id=UUID.randomUUID();
        db.update("INSERT INTO stock_documents(id,warehouse_id,direction,created_by,purchase_order_id) VALUES(?,?,'IN',?,?)",
            id,warehouse,actor.userId(),po);
        for (var line:lines) {
            db.update("""
                INSERT INTO stock_document_items(id,stock_document_id,sku_id,quantity,purchase_order_item_id)
                VALUES(?,?,?,?,?)
                """,UUID.randomUUID(),id,line.skuId(),line.quantity(),line.id());
        }
        return post(actor,id,0);
    }

    public Doc post(Actor actor,UUID id,long version) {
        Header header = read(actor,id,true);
        header.check(version,true);
        var items = lines(id);
        if (items.isEmpty()) throw Input.invalid();
        for (Item item : items) {
            catalog.lockSku(item.skuId());
            inventory.apply(actor,header.warehouse(),item.skuId(),
                header.direction()==Direction.IN ? item.quantity() : -item.quantity());
            db.update("INSERT INTO stock_movements(id,stock_document_item_id,direction,quantity) VALUES(?,?,?,?)",
                UUID.randomUUID(),item.id(),header.direction().name(),item.quantity());
        }
        db.update("""
            UPDATE stock_documents SET status='POSTED',version=version+1,posted_by=?,
                posted_at=clock_timestamp(),updated_at=clock_timestamp() WHERE id=?
            """,actor.userId(),id);
        audit.record(actor.userId(),id,Changes.Action.STOCK_POSTED,header.warehouse());
        return detail(actor,id);
    }

    @Transactional(readOnly=true,isolation=Isolation.REPEATABLE_READ)
    public ScopedQuery.Page<Movement> history(Actor actor,UUID warehouse,UUID sku,Direction direction,
                                              Instant from,Instant to,int page,int size) {
        if (from != null && to != null && !from.isBefore(to)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        var query = new ScopedQuery(actor,warehouse,"""
            stock_movements m JOIN stock_document_items i ON i.id=m.stock_document_item_id
            JOIN stock_documents d ON d.id=i.stock_document_id AND d.status='POSTED'
            """);
        query.filter("i.sku_id=:sku","sku",sku);
        query.filter("m.direction=:direction","direction",direction == null ? null : direction.name());
        query.filter("posted_at>=:start","start",from == null ? null : Timestamp.from(from));
        query.filter("posted_at<:end","end",to == null ? null : Timestamp.from(to));
        return query.page(db,"m.id,warehouse_id,sku_id,d.id,i.id,m.direction,m.quantity,posted_at,posted_by,d.document_code,"+
            "(SELECT username FROM users WHERE id=d.posted_by),"+
            "(SELECT order_code FROM purchase_orders WHERE id=d.purchase_order_id)",
            "posted_at DESC,m.id",page,size,(r,i)->new Movement(r.getObject(1,UUID.class),r.getObject(2,UUID.class),
                r.getObject(3,UUID.class),r.getObject(4,UUID.class),r.getObject(5,UUID.class),
                Direction.valueOf(r.getString(6)),r.getLong(7),r.getTimestamp(8).toInstant(),r.getObject(9,UUID.class),
                r.getString(10),r.getString(11),r.getString(12)));
    }
}
