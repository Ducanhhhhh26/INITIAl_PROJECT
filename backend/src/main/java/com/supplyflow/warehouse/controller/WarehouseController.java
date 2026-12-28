package com.supplyflow.warehouse.controller;

import com.supplyflow.warehouse.service.*;

import com.supplyflow.auth.service.SessionService.Identity;
import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/warehouses")
public class WarehouseController {
    private final WarehouseQuery query;
    public WarehouseController(WarehouseQuery query) { this.query=query; }

    @GetMapping
    public WarehouseQuery.Page list(@AuthenticationPrincipal Identity identity,
        @RequestParam(name="page",defaultValue="0") int page,
        @RequestParam(name="size",defaultValue="20") int size) {
        return query.list(identity.actor(),page,size);
    }
    @GetMapping("/{id}")
    public WarehouseQuery.Warehouse get(@AuthenticationPrincipal Identity identity,@PathVariable("id") UUID id) {
        return query.get(identity.actor(),id);
    }

    @PostMapping @ResponseStatus(org.springframework.http.HttpStatus.CREATED)
    public WarehouseQuery.Warehouse create(@AuthenticationPrincipal Identity me,@RequestBody java.util.Map<String,Object> body) {
        return query.save(me.actor(),null,new com.supplyflow.common.Input(body));
    }
    @PutMapping("/{id}")
    public WarehouseQuery.Warehouse update(@AuthenticationPrincipal Identity me,@PathVariable("id") UUID id,
                                           @RequestBody java.util.Map<String,Object> body) {
        return query.save(me.actor(),id,new com.supplyflow.common.Input(body));
    }
}
