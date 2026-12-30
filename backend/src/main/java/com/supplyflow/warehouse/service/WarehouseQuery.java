package com.supplyflow.warehouse.service;

import com.supplyflow.audit.service.Changes;
import com.supplyflow.common.Input;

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
        var args=new HashMap<String,Object>();
        args.put("name",name);
        String address=(String)body.fields().get("address");
        args.put("address",address==null || address.isBlank() ? null : body.text("address"));
        if(Boolean.FALSE.equals(body.fields().get("active"))) throw Input.invalid();
        args.put("active",body.fields().get("active"));
        if(create) {
            body.only("name","regionCode","address","active");
            id=UUID.randomUUID();
            args.put("id",id);
            args.put("region",regionCode((String)body.fields().get("regionCode")));
            db.update("""
                INSERT INTO warehouses(id,name,region_code,address,active)
                VALUES(:id,:name,:region,:address,:active)
                """,args);
        } else {
            body.only("name","version","address","active");
            args.put("id",id);
            args.put("v",body.version());
            args.put("setAddress",body.fields().containsKey("address"));
            int n=db.update("""
                UPDATE warehouses SET name=:name,version=version+1,
                    address=CASE WHEN :setAddress THEN :address ELSE address END,
                    active=coalesce(:active,active)
                WHERE id=:id AND version=:v
                """,args);
            if(n==0) {
                get(actor,id);
                throw new ResponseStatusException(HttpStatus.CONFLICT);
            }
        }
        audit.record(actor.userId(),id,create?Changes.Action.WAREHOUSE_CREATED:Changes.Action.WAREHOUSE_UPDATED);
        return get(actor,id);
    }
    static String regionCode(String raw) {
        if(raw==null || raw.isBlank()) return null;
        String value=raw.strip();
        if(!value.matches("[a-zA-Z][a-zA-Z0-9]{1,7}")) throw Input.invalid();
        return value.toUpperCase(Locale.ROOT);
    }

    public record Warehouse(UUID id,String name,long version,String warehouseCode,String regionCode,
                            String address,Boolean active) {}
    private static final String SELECT="SELECT id,name,version,warehouse_code,region_code,address,active";
    private static final org.springframework.jdbc.core.RowMapper<Warehouse> ROW=(r,i)->new Warehouse(
        r.getObject(1,UUID.class),r.getString(2),r.getLong(3),r.getString(4),r.getString(5),
        r.getString(6),r.getObject(7,Boolean.class));
    public record Page(List<Warehouse> items,int page,int size,long totalElements) {}

    public Page list(Actor actor,int page,int size) {
        if(page<0 || size<1 || size>100) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        if(!actor.managesCatalog() && actor.warehouseIds().isEmpty()) return new Page(List.of(),page,size,0);
        String from=" FROM warehouses"+(actor.managesCatalog()?"":" WHERE id IN (:ids)");
        var params=Map.of("ids",actor.warehouseIds(),"size",size,"offset",(long)page*size);
        long count=db.queryForObject("SELECT count(*)"+from,params,Long.class);
        var items=db.query(SELECT+from+" ORDER BY id LIMIT :size OFFSET :offset",
            params,ROW);
        return new Page(items,page,size,count);
    }

    public Warehouse get(Actor actor,UUID id) {
        WarehouseScope.requireRead(actor,id);
        return db.query(SELECT+" FROM warehouses WHERE id=:id",Map.of("id",id),
            ROW).stream().findFirst()
            .orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND));
    }
}
