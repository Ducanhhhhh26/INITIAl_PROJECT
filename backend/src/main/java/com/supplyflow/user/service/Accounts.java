package com.supplyflow.user.service;

import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

@Service
public class Accounts {
    public enum Role { ADMIN, MANAGER, STAFF }
    public record Actor(UUID userId, Role role, Set<UUID> warehouseIds) {
        public Actor { warehouseIds = Set.copyOf(warehouseIds); }
        public boolean managesCatalog() { return role == Role.ADMIN; }
        public boolean canReadWarehouse(UUID id) {
            return id != null && (role == Role.ADMIN || warehouseIds.contains(id));
        }
    }

    private final JdbcTemplate db;
    private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder(12);
    private final String dummy = encoder.encode(UUID.randomUUID().toString());

    public Accounts(JdbcTemplate db) { this.db = db; }

    public Optional<Actor> login(String name, String password) {
        var rows = db.queryForList("SELECT id, password_hash, locked FROM users WHERE username=? FOR UPDATE",name);
        String hash = rows.isEmpty() ? dummy : (String) rows.getFirst().get("password_hash");
        if (!encoder.matches(password,hash) || rows.isEmpty() || Boolean.TRUE.equals(rows.getFirst().get("locked"))) {
            return Optional.empty();
        }
        return active((UUID) rows.getFirst().get("id"));
    }

    public Optional<Actor> active(UUID id) {
        var roles = db.queryForList("SELECT role FROM users WHERE id=? AND NOT locked",String.class,id);
        if (roles.isEmpty()) return Optional.empty();
        var ids = db.queryForList("SELECT warehouse_id FROM user_warehouses WHERE user_id=?",UUID.class,id);
        return Optional.of(new Actor(id,Role.valueOf(roles.getFirst()),Set.copyOf(ids)));
    }
}
