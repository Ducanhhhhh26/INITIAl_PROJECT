package com.supplyflow.inventory.controller;

import com.supplyflow.auth.service.ScopedQuery.Page;
import com.supplyflow.auth.service.SessionService.Identity;
import com.supplyflow.inventory.service.Inventory;
import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
public class InventoryController {
    private final Inventory inventory;
    public InventoryController(Inventory inventory) { this.inventory = inventory; }

    @GetMapping("/api/v1/inventory-balances")
    public Page<Inventory.Balance> balances(@AuthenticationPrincipal Identity me,
            @RequestParam(required=false) UUID warehouseId, @RequestParam(required=false) UUID skuId,
            @RequestParam(required=false) String q, @RequestParam(required=false) Boolean lowStock,
            @RequestParam(defaultValue="0") int page, @RequestParam(defaultValue="20") int size) {
        return inventory.list(me.actor(),warehouseId,skuId,q,lowStock,page,size);
    }
}
