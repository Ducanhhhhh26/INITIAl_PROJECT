package com.supplyflow.purchasing.service;

import com.supplyflow.audit.service.Changes;
import com.supplyflow.auth.service.ScopedQuery;
import com.supplyflow.common.Input;
import com.supplyflow.common.exception.StockConflict;
import com.supplyflow.product.service.Catalog;
import com.supplyflow.purchasing.dto.OrderInput;
import com.supplyflow.stock.service.Documents;
import com.supplyflow.stock.service.Documents.ApprovedLine;
import com.supplyflow.supplier.service.Suppliers;
import com.supplyflow.user.service.Accounts.Actor;
import com.supplyflow.user.service.Accounts.Role;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@Service
@Transactional
public class Orders {
    public enum Status { DRAFT, PENDING_APPROVAL, APPROVED, RECEIVED }
    public record Received(UUID purchaseOrderId,Status status,long version,UUID stockDocumentId,String orderCode,String documentCode) {}
    public sealed interface View permits Order,StaffOrder {}
    public record Order(UUID id,UUID warehouseId,UUID supplierId,Status status,long version,List<ApprovedLine> items,String orderCode) implements View {}
    public record StaffOrder(UUID id,UUID warehouseId,Status status,long version,List<ApprovedLine> items,String orderCode) implements View {}
    private record Header(UUID id,UUID warehouse,UUID supplier,Status status,long version,UUID creator,String code) {
        void check(Status expected,long requested) {
            if (status!=expected) throw new StockConflict("INVALID_STATE");
            if (version!=requested) throw new StockConflict("VERSION_CONFLICT");
        }
    }
    private final JdbcTemplate db;
    private final Suppliers suppliers;
    private final Catalog catalog;
    private final Documents stock;
    private final Changes audit;

    public Orders(JdbcTemplate db,Suppliers suppliers,Catalog catalog,Documents stock,Changes audit) {
        this.db=db;
        this.suppliers=suppliers;
        this.catalog=catalog;
        this.stock=stock;
        this.audit=audit;
    }

    private static void manager(Actor actor) {
        if (actor.role()!=Role.MANAGER) throw new AccessDeniedException("Manager required");
    }

    private static final String COLUMNS="id,warehouse_id,supplier_id,status,version,created_by,order_code";

    private Header header(java.sql.ResultSet r,int index) throws java.sql.SQLException {
        return new Header(r.getObject(1,UUID.class),r.getObject(2,UUID.class),r.getObject(3,UUID.class),
            Status.valueOf(r.getString(4)),r.getLong(5),r.getObject(6,UUID.class),r.getString(7));
    }

    private Header read(Actor actor,UUID id,boolean lock) {
        var rows=db.query("SELECT "+COLUMNS+" FROM purchase_orders WHERE id=?"+(lock?" FOR UPDATE":""),this::header,id);
        if (rows.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        var h=rows.getFirst();
        ScopedQuery.require(actor,h.warehouse());
        return h;
    }

    private List<ApprovedLine> items(UUID id) {
        return db.query("SELECT id,sku_id,quantity FROM purchase_order_items WHERE purchase_order_id=? ORDER BY sku_id",
            (r,i)->new ApprovedLine(r.getObject(1,UUID.class),r.getObject(2,UUID.class),r.getLong(3)),id);
    }

    private View view(Actor actor,Header h) {
        if (actor.role()==Role.STAFF) {
            if (h.status()!=Status.APPROVED) throw new AccessDeniedException("Approved orders only");
            return new StaffOrder(h.id(),h.warehouse(),h.status(),h.version(),items(h.id()),h.code());
        }
        return new Order(h.id(),h.warehouse(),h.supplier(),h.status(),h.version(),items(h.id()),h.code());
    }

    @Transactional(readOnly=true,isolation=Isolation.REPEATABLE_READ)
    public View detail(Actor actor,UUID id) { return view(actor,read(actor,id,false)); }

    @Transactional(readOnly=true,isolation=Isolation.REPEATABLE_READ)
    public ScopedQuery.Page<View> list(Actor actor,UUID warehouse,Status status,UUID supplier,int page,int size) {
        var query=new ScopedQuery(actor,warehouse,"purchase_orders");
        if (actor.role()==Role.STAFF) {
            if (supplier!=null || (status!=null && status!=Status.APPROVED))
                throw new AccessDeniedException("Approved orders only");
            status=Status.APPROVED;
        }
        query.filter("status=:status","status",status==null?null:status.name());
        query.filter("supplier_id=:supplier","supplier",supplier);
        var result=query.page(db,COLUMNS,"id",page,size,this::header);
        return new ScopedQuery.Page<>(result.items().stream().map(h->view(actor,h)).toList(),page,size,result.totalElements());
    }

    public View save(Actor actor,UUID id,OrderInput input) {
        manager(actor);
        if (id!=null) read(actor,id,true).check(Status.DRAFT,input.version());
        ScopedQuery.require(actor,input.warehouse());
        if (!suppliers.exists(input.supplier())) throw Input.invalid();
        if (id==null) {
            id=UUID.randomUUID();
            db.update("INSERT INTO purchase_orders(id,warehouse_id,supplier_id,created_by) VALUES(?,?,?,?)",
                id,input.warehouse(),input.supplier(),actor.userId());
        } else {
            db.update("UPDATE purchase_orders SET warehouse_id=?,supplier_id=?,version=version+1,updated_at=now() WHERE id=?",
                input.warehouse(),input.supplier(),id);
            db.update("DELETE FROM purchase_order_items WHERE purchase_order_id=?",id);
        }
        for (var line:input.lines().entrySet()) {
            catalog.lockSku(line.getKey());
            db.update("INSERT INTO purchase_order_items(id,purchase_order_id,sku_id,quantity) VALUES(?,?,?,?)",
                UUID.randomUUID(),id,line.getKey(),line.getValue());
        }
        return detail(actor,id);
    }

    public View advance(Actor actor,UUID id,long version,boolean approval) {
        manager(actor);
        var h=read(actor,id,true);
        h.check(approval?Status.PENDING_APPROVAL:Status.DRAFT,version);
        if (approval && actor.userId().equals(h.creator())) throw new AccessDeniedException("Independent approval required");
        if (items(id).isEmpty()) throw Input.invalid();
        db.update("UPDATE purchase_orders SET status=?,approved_by=?,version=version+1,updated_at=now() WHERE id=?",
            approval?"APPROVED":"PENDING_APPROVAL",approval?actor.userId():null,id);
        audit.record(actor.userId(),id,approval?Changes.Action.PO_APPROVED:Changes.Action.PO_SUBMITTED,h.warehouse());
        return detail(actor,id);
    }

    public Received receive(Actor actor,UUID id,OrderInput input) {
        var h=read(actor,id,true);
        if (h.status()==Status.RECEIVED) throw new StockConflict("ALREADY_RECEIVED");
        h.check(Status.APPROVED,input.version());
        var lines=items(id);
        if (lines.size()!=input.lines().size()) throw Input.invalid();
        for (var line:lines) {
            if (!Objects.equals(input.lines().get(line.id()),line.quantity())) throw Input.invalid();
        }
        var doc=stock.receive(actor,id,h.warehouse(),lines);
        db.update("UPDATE purchase_orders SET status='RECEIVED',version=version+1,updated_at=now() WHERE id=?",id);
        audit.record(actor.userId(),id,Changes.Action.PO_RECEIVED,h.warehouse());
        return new Received(id,Status.RECEIVED,h.version()+1,doc.id(),h.code(),doc.documentCode());
    }
}
