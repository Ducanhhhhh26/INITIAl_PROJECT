package com.supplyflow.supplier.controller;

import com.supplyflow.auth.service.ScopedQuery.Page;
import com.supplyflow.auth.service.SessionService.Identity;
import com.supplyflow.common.Input;
import com.supplyflow.supplier.service.Suppliers;
import com.supplyflow.supplier.service.Suppliers.Supplier;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/suppliers")
public class SupplierController {
    private final Suppliers suppliers;
    public SupplierController(Suppliers suppliers) { this.suppliers=suppliers; }

    @GetMapping
    public Page<Supplier> list(@RequestParam(defaultValue="0") int page,@RequestParam(defaultValue="20") int size) {
        return suppliers.list(page,size);
    }

    @PostMapping @ResponseStatus(HttpStatus.CREATED)
    public Supplier create(@AuthenticationPrincipal Identity me,@RequestBody Map<String,Object> body) {
        return suppliers.save(me.actor(),null,new Input(body));
    }

    @PutMapping("/{id}")
    public Supplier update(@AuthenticationPrincipal Identity me,@PathVariable UUID id,@RequestBody Map<String,Object> body) {
        return suppliers.save(me.actor(),id,new Input(body));
    }
}
