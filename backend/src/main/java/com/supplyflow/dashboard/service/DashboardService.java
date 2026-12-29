package com.supplyflow.dashboard.service;

import com.supplyflow.common.AnalyticsScope;
import com.supplyflow.inventory.service.InventoryMetrics;
import com.supplyflow.stock.service.StockMetrics;
import com.supplyflow.purchasing.service.OrderMetrics;
import com.supplyflow.purchasing.service.Orders.Status;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;

@Service
public class DashboardService {
    public record Dashboard(List<StockMetrics.Site> warehouses,int warehouseCount,InventoryMetrics.Counts counts,
        List<InventoryMetrics.Total> inventory,List<StockMetrics.Day> trend,List<StockMetrics.Top> topProducts,
        Map<Status,Long> purchaseOrders,List<InventoryMetrics.Alert> alerts,List<StockMetrics.Recent> recent) {}

    private final InventoryMetrics inventory;
    private final StockMetrics stock;
    private final OrderMetrics orders;

    public DashboardService(InventoryMetrics inventory,StockMetrics stock,OrderMetrics orders) {
        this.inventory=inventory;
        this.stock=stock;
        this.orders=orders;
    }

    @Transactional(readOnly=true,isolation=Isolation.REPEATABLE_READ)
    public Dashboard read(AnalyticsScope scope) {
        var balances=inventory.read(scope);
        var activity=stock.read(scope,balances.lowBySite());
        return new Dashboard(activity.warehouses(),activity.warehouses().size(),balances.counts(),balances.totals(),
            activity.trend(),activity.topProducts(),orders.counts(scope),balances.alerts(),activity.recent());
    }
}
