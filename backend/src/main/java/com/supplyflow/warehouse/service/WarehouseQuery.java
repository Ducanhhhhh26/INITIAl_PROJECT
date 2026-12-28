package com.supplyflow.warehouse.service;

import com.supplyflow.audit.service.Changes;

import com.supplyflow.user.service.Accounts.Actor;
import com.supplyflow.auth.service.WarehouseScope;
import java.util.*;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

@Service
@Transactional(readOnly=true,isolation=org.springframework.transaction.annotation.Isolation.REPEATABLE_READ)
public class WarehouseQuery {
    private final NamedParameterJdbcTemplate db;
    private final Changes audit;
    public WarehouseQuery(NamedParameterJdbcTemplate db,Changes audit) {
        this.db=db;
        this.audit=audit;
    }
    @Transactional
    public Warehouse save(Actor actor,UUID id,com.supplyflow.common.Input body) {
        if(!actor.managesCatalog()) throw new org.springframework.security.access.AccessDeniedException("Admin required");
        boolean create=id==null;
        String name=body.text("name");
        long version=0;
        if(create) {
            body.only("name");
            id=UUID.randomUUID();
            db.update("INSERT INTO warehouses(id,name) VALUES(:id,:name)",Map.of("id",id,"name",name));
        } else {
            body.only("name","version");
            version=body.version()+1;
            int n=db.update("UPDATE warehouses SET name=:name,version=version+1 WHERE id=:id AND version=:v",
                Map.of("name",name,"id",id,"v",body.version()));
            if(n==0) {
                get(actor,id);
                throw new ResponseStatusException(HttpStatus.CONFLICT);
            }
        }
        audit.record(actor.userId(),id,create?Changes.Action.WAREHOUSE_CREATED:Changes.Action.WAREHOUSE_UPDATED);
        return new Warehouse(id,name,version);
    }
    public record Warehouse(UUID id,String name,long version) {}
    public record Page(List<Warehouse> items,int page,int size,long totalElements) {}

    public Page list(Actor actor,int page,int size) {
        if(page<0 || size<1 || size>100) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        if(!actor.managesCatalog() && actor.warehouseIds().isEmpty()) return new Page(List.of(),page,size,0);
        String from=" FROM warehouses"+(actor.managesCatalog()?"":" WHERE id IN (:ids)");
        var params=Map.of("ids",actor.warehouseIds(),"size",size,"offset",(long)page*size);
        long count=db.queryForObject("SELECT count(*)"+from,params,Long.class);
        var items=db.query("SELECT id,name,version"+from+" ORDER BY id LIMIT :size OFFSET :offset",
            params,(r,i)->new Warehouse(r.getObject(1,UUID.class),r.getString(2),r.getLong(3)));
        return new Page(items,page,size,count);
    }

    public Warehouse get(Actor actor,UUID id) {
        WarehouseScope.requireRead(actor,id);
        return db.query("SELECT id,name,version FROM warehouses WHERE id=:id",Map.of("id",id),
            (r,i)->new Warehouse(id,r.getString(2),r.getLong(3))).stream().findFirst()
            .orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND));
    }
}
