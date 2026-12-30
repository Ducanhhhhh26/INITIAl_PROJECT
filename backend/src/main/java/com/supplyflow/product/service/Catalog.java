package com.supplyflow.product.service;

import com.supplyflow.audit.service.Changes;
import com.supplyflow.common.Input;
import com.supplyflow.inventory.service.Inventory;
import com.supplyflow.common.exception.StockConflict;
import com.supplyflow.user.service.Accounts.Actor;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;
import org.springframework.security.access.AccessDeniedException;

@Service
@Transactional
public class Catalog {
    private final JdbcTemplate db;
    private final Changes audit;
    private final Inventory inventory;
    public Catalog(JdbcTemplate db,Changes audit,Inventory inventory) {
        this.db=db;
        this.audit=audit;
        this.inventory=inventory;
    }

    @Transactional(propagation=Propagation.MANDATORY)
    public void lockSku(UUID id) {
        if (db.queryForList("SELECT id FROM skus WHERE id=? FOR SHARE",UUID.class,id).isEmpty())
            throw Input.invalid();
    }
    public record Product(UUID id,String productCode,String name,long version) {}
    private static final org.springframework.jdbc.core.RowMapper<Product> PRODUCT = (r,i) ->
        new Product(r.getObject("id",UUID.class),r.getString("product_code"),r.getString("name"),r.getLong("version"));
    public record Sku(UUID id,UUID productId,String code,String unit,String barcode,long version) {}
    public record Page<T>(List<T> items,int page,int size,long totalElements) {}
    private void admin(Actor a) {
        if(!a.managesCatalog()) throw new AccessDeniedException("Admin required");
    }

    @Transactional(readOnly=true,isolation=Isolation.REPEATABLE_READ)
    public Page<Product> list(int page,int size,String productCode) {
        var params=new HashMap<String,Object>();
        params.put("offset",Input.offset(page,size));
        params.put("size",size);
        String from=" FROM products";
        if(productCode!=null && !productCode.isBlank()) {
            from+=" WHERE product_code=:code";
            params.put("code",productCode.strip().toUpperCase(Locale.ROOT));
        }
        var jdbc=new NamedParameterJdbcTemplate(db);
        var items=jdbc.query("SELECT id,product_code,name,version"+from+
            " ORDER BY length(product_code),product_code LIMIT :size OFFSET :offset",params,PRODUCT);
        return new Page<>(items,page,size,jdbc.queryForObject("SELECT count(*)"+from,params,Long.class));
    }

    public Product save(Actor actor,UUID id,Input body) {
        admin(actor);
        boolean create=id==null;
        String name=body.text("name");
        Product saved;
        if(create) {
            body.only("name");
            id=UUID.randomUUID();
            saved=db.queryForObject("INSERT INTO products(id,name) VALUES(?,?) RETURNING id,product_code,name,version",
                PRODUCT,id,name);
        } else {
            body.only("name","version");
            var rows=db.query("UPDATE products SET name=?,version=version+1 WHERE id=? AND version=? "+
                "RETURNING id,product_code,name,version",PRODUCT,name,id,body.version());
            if(rows.isEmpty()) Input.changed(0,exists(id));
            saved=rows.getFirst();
        }
        audit.record(actor.userId(),id,create?Changes.Action.PRODUCT_CREATED:Changes.Action.PRODUCT_UPDATED);
        return saved;
    }

    private boolean exists(UUID id) {
        return Boolean.TRUE.equals(db.queryForObject("SELECT EXISTS(SELECT 1 FROM products WHERE id=?)",Boolean.class,id));
    }

    @Transactional(readOnly=true,isolation=Isolation.REPEATABLE_READ)
    public Page<Sku> variants(int page,int size,UUID productId,String code,String barcode) {
        var params=new HashMap<String,Object>();
        String from=" FROM skus WHERE true";
        if(productId!=null) { from+=" AND product_id=:product"; params.put("product",productId); }
        if(code!=null) { from+=" AND code=:code"; params.put("code",code.strip().toUpperCase(Locale.ROOT)); }
        if(barcode!=null) { from+=" AND barcode=:barcode"; params.put("barcode",barcode); }
        params.put("size",size);
        params.put("offset",Input.offset(page,size));
        var jdbc=new NamedParameterJdbcTemplate(db);
        var items=jdbc.query("SELECT id,product_id,code,unit,barcode,version"+from+" ORDER BY id LIMIT :size OFFSET :offset",
            params,(r,i)->new Sku(r.getObject(1,UUID.class),r.getObject(2,UUID.class),r.getString(3),
                r.getString(4),r.getString(5),r.getLong(6)));
        return new Page<>(items,page,size,jdbc.queryForObject("SELECT count(*)"+from,params,Long.class));
    }

    public Sku saveSku(Actor actor,UUID id,Input body) {
        admin(actor);
        String code=body.text("code").toUpperCase(Locale.ROOT),unit=body.text("unit");
        Object raw=body.fields().get("barcode");
        if(raw!=null && !(raw instanceof String)) throw Input.invalid();
        String barcode=raw==null || ((String)raw).isBlank()?null:body.text("barcode");
        UUID product;
        long version=0;
        boolean create=id==null;
        if(create) {
            body.only("productId","code","unit","barcode");
            product=Input.uuid(body.fields().get("productId"));
            if(!exists(product)) throw Input.invalid();
            id=UUID.randomUUID();
            db.update("INSERT INTO skus(id,product_id,code,unit,barcode) VALUES(?,?,?,?,?)",id,product,code,unit,barcode);
        } else {
            body.only("code","unit","barcode","version");
            var rows=db.queryForList("SELECT product_id,barcode,code,unit FROM skus WHERE id=? FOR UPDATE",id);
            if(rows.isEmpty()) Input.changed(0,false);
            var previous=rows.getFirst();
            if ((!code.equals(previous.get("code")) || !unit.equals(previous.get("unit"))) && inventory.hasPosting(id))
                throw new StockConflict("SKU_IN_USE");
            product=(UUID)rows.getFirst().get("product_id");
            if(!body.fields().containsKey("barcode")) barcode=(String)rows.getFirst().get("barcode");
            version=body.version()+1;
            Input.changed(db.update("UPDATE skus SET code=?,unit=?,barcode=?,version=version+1 WHERE id=? AND version=?",
                code,unit,barcode,id,body.version()),true);
        }
        audit.record(actor.userId(),id,create?Changes.Action.SKU_CREATED:Changes.Action.SKU_UPDATED);
        return new Sku(id,product,code,unit,barcode,version);
    }
}
