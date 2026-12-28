package com.supplyflow.purchasing.controller;

import com.supplyflow.auth.service.ScopedQuery.Page;
import com.supplyflow.auth.service.SessionService.Identity;
import com.supplyflow.common.Input;
import com.supplyflow.purchasing.dto.OrderInput;
import com.supplyflow.purchasing.service.Orders;
import com.supplyflow.purchasing.service.Orders.*;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/purchase-orders")
public class OrderController {
    private final Orders orders;
    public OrderController(Orders orders) { this.orders=orders; }

    @GetMapping
    public Page<View> list(@AuthenticationPrincipal Identity me,@RequestParam(required=false) UUID warehouseId,
            @RequestParam(required=false) UUID supplierId,@RequestParam(required=false) Status status,
            @RequestParam(defaultValue="0") int page,@RequestParam(defaultValue="20") int size) {
        return orders.list(me.actor(),warehouseId,status,supplierId,page,size);
    }

    @GetMapping("/{id}")
    public View detail(@AuthenticationPrincipal Identity me,@PathVariable UUID id) {
        return orders.detail(me.actor(),id);
    }

    @PostMapping @ResponseStatus(HttpStatus.CREATED)
    public View create(@AuthenticationPrincipal Identity me,@RequestBody Map<String,Object> body) {
        return orders.save(me.actor(),null,OrderInput.parse(body,true,false));
    }

    @PutMapping("/{id}")
    public View edit(@AuthenticationPrincipal Identity me,@PathVariable UUID id,@RequestBody Map<String,Object> body) {
        return orders.save(me.actor(),id,OrderInput.parse(body,false,false));
    }

    @PostMapping("/{id}/submissions") @ResponseStatus(HttpStatus.CREATED)
    public View submissions(@AuthenticationPrincipal Identity me,@PathVariable UUID id,@RequestBody Map<String,Object> body) {
        return orders.advance(me.actor(),id,new Input(body).only("version").version(),false);
    }

    @PostMapping("/{id}/approvals") @ResponseStatus(HttpStatus.CREATED)
    public View approvals(@AuthenticationPrincipal Identity me,@PathVariable UUID id,@RequestBody Map<String,Object> body) {
        return orders.advance(me.actor(),id,new Input(body).only("version").version(),true);
    }

    @PostMapping("/{id}/receipts") @ResponseStatus(HttpStatus.CREATED)
    public Received receipts(@AuthenticationPrincipal Identity me,@PathVariable UUID id,@RequestBody Map<String,Object> body) {
        return orders.receive(me.actor(),id,OrderInput.parse(body,false,true));
    }
}
