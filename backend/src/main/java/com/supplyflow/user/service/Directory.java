package com.supplyflow.user.service;

import com.supplyflow.audit.service.Changes;
import com.supplyflow.common.Input;
import com.supplyflow.user.service.Accounts.*;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

@Service
@Transactional
public class Directory {
    private final JdbcTemplate db;
    private final Changes audit;
    public Directory(JdbcTemplate db,Changes audit) {this.db=db; this.audit=audit;}
    public record User(UUID id,String username,Role role,boolean locked,long version,List<UUID> warehouseIds) {}
    public record Page(List<User> items,int page,int size,long totalElements) {}
    private void requireAdmin(Actor actor) {
        if(!actor.managesCatalog()) throw new org.springframework.security.access.AccessDeniedException("Admin required");
    }
    @Transactional(readOnly=true,isolation=org.springframework.transaction.annotation.Isolation.REPEATABLE_READ)
    public User get(Actor actor, UUID id) {
        requireAdmin(actor);
        var ids=db.queryForList("SELECT warehouse_id FROM user_warehouses WHERE user_id=? ORDER BY warehouse_id",UUID.class,id);
        return db.query("SELECT username,role,locked,version FROM users WHERE id=?",
            (r,i)->new User(id,r.getString(1),Role.valueOf(r.getString(2)),r.getBoolean(3),r.getLong(4),ids),id)
            .stream().findFirst().orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND));
    }
    @Transactional(readOnly=true,isolation=org.springframework.transaction.annotation.Isolation.REPEATABLE_READ)
    public Page list(Actor actor,int page,int size) {
        requireAdmin(actor);
        var ids=db.queryForList("SELECT id FROM users ORDER BY id LIMIT ? OFFSET ?",UUID.class,size,Input.offset(page,size));
        return new Page(ids.stream().map(id->get(actor,id)).toList(),page,size,db.queryForObject("SELECT count(*) FROM users",Long.class));
    }
    public User save(Actor actor,UUID id,Input body) {
        requireAdmin(actor);
        boolean create=id==null;
        Role role;
        try { role=Role.valueOf(body.text("role")); } catch(IllegalArgumentException e){ throw Input.invalid(); }
        if(!(body.fields().get("warehouseIds") instanceof List<?> raw)) throw Input.invalid();
        Set<UUID> ids=new HashSet<>();
        for(Object value:raw) {
            UUID warehouse=Input.uuid(value);
            if(!ids.add(warehouse) || !Boolean.TRUE.equals(db.queryForObject(
                "SELECT EXISTS(SELECT 1 FROM warehouses WHERE id=?)",Boolean.class,warehouse))) throw Input.invalid();
        }
        if(create) {
            body.only("username","password","role","warehouseIds");
            if(!(body.fields().get("password") instanceof String secret) || secret.isBlank() || secret.length()<12 ||
               secret.getBytes(java.nio.charset.StandardCharsets.UTF_8).length>72) throw Input.invalid();
            id=UUID.randomUUID();
            db.update("INSERT INTO users(id,username,password_hash,role) VALUES(?,?,?,?)",
                id,body.text("username"),new BCryptPasswordEncoder(12).encode(secret),role.name());
        } else {
            body.only("locked","role","warehouseIds","version");
            if(!(body.fields().get("locked") instanceof Boolean locked)) throw Input.invalid();
            if(id.equals(actor.userId()) && (locked || role!=Role.ADMIN)) throw new ResponseStatusException(HttpStatus.CONFLICT);
            int n=db.update("UPDATE users SET locked=?,role=?,version=version+1 WHERE id=? AND version=?",
                locked,role.name(),id,body.version());
            if(n==0) {
                get(actor,id);
                throw new ResponseStatusException(HttpStatus.CONFLICT);
            }
            db.update("DELETE FROM user_warehouses WHERE user_id=?",id);
        }
        for(UUID warehouse:ids) db.update("INSERT INTO user_warehouses(user_id,warehouse_id) VALUES(?,?)",id,warehouse);
        audit.record(actor.userId(),id,create?Changes.Action.USER_CREATED:Changes.Action.ACCESS_CHANGED);
        return get(actor,id);
    }
}
