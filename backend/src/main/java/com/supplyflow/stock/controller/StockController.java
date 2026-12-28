package com.supplyflow.stock.controller;

import com.supplyflow.auth.service.ScopedQuery.Page;
import com.supplyflow.auth.service.SessionService.Identity;
import com.supplyflow.common.Input;
import com.supplyflow.stock.dto.Stock.*;
import com.supplyflow.stock.service.Documents;
import java.time.Instant;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
public class StockController {
    private final Documents documents;
    public StockController(Documents documents) { this.documents=documents; }

    @GetMapping("/stock-documents")
    public Page<Doc> list(@AuthenticationPrincipal Identity me,
            @RequestParam(required=false) UUID warehouseId, @RequestParam(required=false) Direction direction,
            @RequestParam(required=false) Status status, @RequestParam(required=false) UUID purchaseOrderId,
            @RequestParam(defaultValue="0") int page, @RequestParam(defaultValue="20") int size) {
        return documents.list(me.actor(),warehouseId,direction,status,purchaseOrderId,page,size);
    }

    @GetMapping("/stock-documents/{id}")
    public Doc detail(@AuthenticationPrincipal Identity me,@PathVariable UUID id) {
        return documents.detail(me.actor(),id);
    }

    @PostMapping("/stock-documents")
    @ResponseStatus(HttpStatus.CREATED)
    public Doc create(@AuthenticationPrincipal Identity me,@RequestBody Map<String,Object> body) {
        return documents.save(me.actor(),null,Draft.parse(body,true));
    }

    @PutMapping("/stock-documents/{id}")
    public Doc edit(@AuthenticationPrincipal Identity me,@PathVariable UUID id,@RequestBody Map<String,Object> body) {
        return documents.save(me.actor(),id,Draft.parse(body,false));
    }

    @PostMapping("/stock-documents/{id}/postings")
    @ResponseStatus(HttpStatus.CREATED)
    public Doc post(@AuthenticationPrincipal Identity me,@PathVariable UUID id,@RequestBody Map<String,Object> body) {
        return documents.post(me.actor(),id,new Input(body).only("version").version());
    }

    @GetMapping("/stock-movements")
    public Page<Movement> history(@AuthenticationPrincipal Identity me,
            @RequestParam(required=false) UUID warehouseId, @RequestParam(required=false) UUID skuId,
            @RequestParam(required=false) Direction direction, @RequestParam(required=false) Instant from,
            @RequestParam(required=false) Instant to, @RequestParam(defaultValue="0") int page,
            @RequestParam(defaultValue="20") int size) {
        return documents.history(me.actor(),warehouseId,skuId,direction,from,to,page,size);
    }
}
