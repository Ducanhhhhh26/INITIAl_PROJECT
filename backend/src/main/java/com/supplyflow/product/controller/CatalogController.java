package com.supplyflow.product.controller;

import com.supplyflow.product.service.*;

import java.util.*;
import com.supplyflow.auth.service.SessionService.Identity;
import com.supplyflow.common.Input;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.HttpStatus;

@RestController
@RequestMapping("/api/v1")
public class CatalogController {
    private final Catalog catalog;
    public CatalogController(Catalog catalog) {this.catalog=catalog;}

    @GetMapping("/products")
    public Catalog.Page<Catalog.Product> products(@RequestParam(name="page",defaultValue="0") int page,
            @RequestParam(name="size",defaultValue="20") int size,
            @RequestParam(name="productCode",required=false) String productCode) {
        return catalog.list(page,size,productCode);
    }
    @GetMapping("/skus")
    public Catalog.Page<Catalog.Sku> skus(@RequestParam(name="page",defaultValue="0") int page,
            @RequestParam(name="size",defaultValue="20") int size,
            @RequestParam(name="productId",required=false) UUID product,
            @RequestParam(name="code",required=false) String code,
            @RequestParam(name="barcode",required=false) String barcode) {
        return catalog.variants(page,size,product,code,barcode);
    }
    @PostMapping("/products") @ResponseStatus(HttpStatus.CREATED)
    public Catalog.Product create(@AuthenticationPrincipal Identity me,@RequestBody Map<String,Object> body) {
        return catalog.save(me.actor(),null,new Input(body));
    }
    @PutMapping("/products/{id}")
    public Catalog.Product rename(@AuthenticationPrincipal Identity me,@PathVariable("id") UUID id,@RequestBody Map<String,Object> body) {
        return catalog.save(me.actor(),id,new Input(body));
    }
    @PostMapping("/skus") @ResponseStatus(HttpStatus.CREATED)
    public Catalog.Sku createSku(@AuthenticationPrincipal Identity me,@RequestBody Map<String,Object> body) {
        return catalog.saveSku(me.actor(),null,new Input(body));
    }
    @PutMapping("/skus/{id}")
    public Catalog.Sku updateSku(@AuthenticationPrincipal Identity me,@PathVariable("id") UUID id,@RequestBody Map<String,Object> body) {
        return catalog.saveSku(me.actor(),id,new Input(body));
    }
}
