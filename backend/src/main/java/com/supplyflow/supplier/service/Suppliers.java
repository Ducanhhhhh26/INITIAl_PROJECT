package com.supplyflow.supplier.service;

import com.supplyflow.audit.service.Changes;
import com.supplyflow.auth.service.ScopedQuery.Page;
import com.supplyflow.common.Input;
import com.supplyflow.user.service.Accounts.Actor;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;

@Service
@Transactional
public class Suppliers {
    public record Supplier(UUID id,String name,long version,String supplierCode) {}
    private final JdbcTemplate db;
    private final Changes audit;

    public Suppliers(JdbcTemplate db,Changes audit) {
        this.db=db;
        this.audit=audit;
    }

    @Transactional(readOnly=true,isolation=Isolation.REPEATABLE_READ)
    public Page<Supplier> list(int page,int size) {
        var rows=db.query("SELECT id,name,version,supplier_code FROM suppliers ORDER BY id LIMIT ? OFFSET ?",
            (r,i)->new Supplier(r.getObject(1,UUID.class),r.getString(2),r.getLong(3),r.getString(4)),size,Input.offset(page,size));
        return new Page<>(rows,page,size,db.queryForObject("SELECT count(*) FROM suppliers",Long.class));
    }

    public boolean exists(UUID id) {
        return Boolean.TRUE.equals(db.queryForObject("SELECT EXISTS(SELECT 1 FROM suppliers WHERE id=?)",Boolean.class,id));
    }

    public Supplier save(Actor actor,UUID id,Input input) {
        if (!actor.managesCatalog()) throw new AccessDeniedException("Admin required");
        boolean create=id==null;
        String name=input.text("name");
        long version=0;
        if (create) {
            input.only("name");
            id=UUID.randomUUID();
            db.update("INSERT INTO suppliers(id,name) VALUES(?,?)",id,name);
        } else {
            input.only("name","version");
            version=input.version()+1;
            int rows=db.update("UPDATE suppliers SET name=?,version=version+1 WHERE id=? AND version=?",name,id,input.version());
            if (rows==0) Input.changed(0,exists(id));
        }
        audit.record(actor.userId(),id,create?Changes.Action.SUPPLIER_CREATED:Changes.Action.SUPPLIER_UPDATED);
        return new Supplier(id,name,version,db.queryForObject(
            "SELECT supplier_code FROM suppliers WHERE id=?",String.class,id));
    }
}
