package com.supplyflow.auth.controller;

import com.supplyflow.auth.service.*;

import java.util.Map;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/sessions")
public class SessionController {
    private final SessionService service;
    public SessionController(SessionService service) { this.service=service; }

    @PostMapping(consumes=MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<SessionService.Session> login(@RequestBody Map<String,Object> body) {
        new com.supplyflow.common.Input(body).only("username", "password");
        if (!(body.get("username") instanceof String name) || !(body.get("password") instanceof String password))
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(service.login(name,password));
    }

    @DeleteMapping("/current")
    public ResponseEntity<Void> logout(@AuthenticationPrincipal SessionService.Identity identity) {
        service.logout(identity);
        return ResponseEntity.noContent().cacheControl(CacheControl.noStore()).build();
    }
}
