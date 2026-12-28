package com.supplyflow.auth.controller;

import com.supplyflow.auth.service.*;

import com.supplyflow.user.service.Directory;
import com.supplyflow.common.Input;
import com.supplyflow.auth.service.SessionService.Identity;
import java.util.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/users")
public class UserController {
    private final Directory users;
    private final AccessService access;
    public UserController(Directory users,AccessService access) {this.users=users;this.access=access;}
    @GetMapping
    public Directory.Page list(@AuthenticationPrincipal Identity me,@RequestParam(name="page",defaultValue="0") int page,
                               @RequestParam(name="size",defaultValue="20") int size) {
        return users.list(me.actor(),page,size);
    }
    @GetMapping("/{id}")
    public Directory.User get(@AuthenticationPrincipal Identity me,@PathVariable("id") UUID id) {
        return users.get(me.actor(),id);
    }
    @PostMapping @ResponseStatus(org.springframework.http.HttpStatus.CREATED)
    public Directory.User create(@AuthenticationPrincipal Identity me,@RequestBody Map<String,Object> body) {
        return users.save(me.actor(),null,new Input(body));
    }
    @PutMapping("/{id}")
    public Directory.User update(@AuthenticationPrincipal Identity me,@PathVariable("id") UUID id,@RequestBody Map<String,Object> body) {
        return access.update(me.actor(),id,new Input(body));
    }
}
