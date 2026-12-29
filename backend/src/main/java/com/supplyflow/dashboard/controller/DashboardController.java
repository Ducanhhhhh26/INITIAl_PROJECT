package com.supplyflow.dashboard.controller;

import com.supplyflow.auth.service.SessionService.Identity;
import com.supplyflow.common.AnalyticsScope;
import com.supplyflow.dashboard.service.DashboardService;
import java.time.Instant;
import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
public class DashboardController {
    private final DashboardService service;
    public DashboardController(DashboardService service) { this.service=service; }

    @GetMapping("/api/v1/dashboards")
    public DashboardService.Dashboard dashboard(@AuthenticationPrincipal Identity me,
        @RequestParam(required=false) UUID warehouseId,@RequestParam(required=false) Instant from,
        @RequestParam(required=false) Instant to) {
        return service.read(new AnalyticsScope(me.actor(),warehouseId,from,to));
    }
}
