package com.supplyflow.purchasing.service;

import com.supplyflow.common.AnalyticsScope;
import java.util.*;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;

@Service
public class OrderMetrics {
    private final NamedParameterJdbcTemplate db;
    public OrderMetrics(NamedParameterJdbcTemplate db) { this.db=db; }

    public Map<Orders.Status,Long> counts(AnalyticsScope scope) {
        var counts=new EnumMap<Orders.Status,Long>(Orders.Status.class);
        for (var status:Orders.Status.values()) counts.put(status,0L);
        db.query("SELECT status,count(*) FROM purchase_orders WHERE warehouse_id IN ("+scope.sites()+") GROUP BY status",
            scope.params(),r->{ counts.put(Orders.Status.valueOf(r.getString(1)),r.getLong(2)); });
        return counts;
    }
}
