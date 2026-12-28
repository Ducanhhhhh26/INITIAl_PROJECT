package com.supplyflow.auth.service;

import com.supplyflow.common.Input;
import com.supplyflow.user.service.Accounts.Actor;
import java.util.*;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.security.access.AccessDeniedException;

// Per request. SQL fragments are constants supplied by the owning service.
public final class ScopedQuery {
    public record Page<T>(List<T> items,int page,int size,long totalElements) {}
    private final Map<String,Object> args = new HashMap<>();
    private String from;

    public static void require(Actor actor, UUID warehouse) {
        if (actor.managesCatalog() || (warehouse != null && !actor.warehouseIds().contains(warehouse)))
            throw new AccessDeniedException("Stock access denied");
    }

    public ScopedQuery(Actor actor, UUID warehouse, String source) {
        require(actor,warehouse);
        from = " FROM " + source + " WHERE " +
            (actor.warehouseIds().isEmpty() ? "false" : "warehouse_id IN (:scope)");
        args.put("scope",actor.warehouseIds());
        filter("warehouse_id=:warehouse","warehouse",warehouse);
    }

    public void filter(String clause,String name,Object value) {
        if (value == null) return;
        args.put(name,value);
        from += " AND (" + clause + ")";
    }

    public <T> Page<T> page(JdbcTemplate db, String columns,String order,int page,int size,RowMapper<T> mapper) {
        args.put("offset",Input.offset(page,size));
        args.put("size",size);
        var sql = new NamedParameterJdbcTemplate(db);
        long total = sql.queryForObject("SELECT count(*)"+from,args,Long.class);
        var items = sql.query("SELECT "+columns+from+" ORDER BY "+order+" LIMIT :size OFFSET :offset",args,mapper);
        return new Page<>(items,page,size,total);
    }
}
