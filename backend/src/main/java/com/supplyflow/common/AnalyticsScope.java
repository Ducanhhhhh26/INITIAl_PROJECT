package com.supplyflow.common;

import com.supplyflow.user.service.Accounts.Actor;
import com.supplyflow.user.service.Accounts.Role;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.server.ResponseStatusException;

public record AnalyticsScope(Actor actor, UUID warehouse, Instant from, Instant to) {
    public AnalyticsScope {
        if (actor.role()==Role.STAFF || (warehouse!=null && !actor.canReadWarehouse(warehouse)))
            throw new AccessDeniedException("Dashboard access denied");
        if (from!=null && to!=null && !from.isBefore(to))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
    }

    public boolean global() { return actor.managesCatalog() && warehouse==null; }
    public boolean details() { return actor.role()==Role.MANAGER; }

    public String sites() {
        if (warehouse!=null) return "SELECT id FROM warehouses WHERE id=:warehouse";
        if (actor.managesCatalog()) return "SELECT id FROM warehouses";
        return actor.warehouseIds().isEmpty() ? "SELECT id FROM warehouses WHERE false"
            : "SELECT id FROM warehouses WHERE id IN (:sites)";
    }

    public String period() {
        return (from==null ? "" : " AND d.posted_at>=:start") + (to==null ? "" : " AND d.posted_at<:end");
    }

    public Map<String,Object> params() {
        var args=new HashMap<String,Object>();
        args.put("warehouse",warehouse);
        args.put("sites",actor.warehouseIds());
        if (from!=null) args.put("start",Timestamp.from(from));
        if (to!=null) args.put("end",Timestamp.from(to));
        return args;
    }
}
