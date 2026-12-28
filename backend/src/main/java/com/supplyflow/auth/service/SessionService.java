package com.supplyflow.auth.service;

import com.supplyflow.user.service.Accounts;
import com.supplyflow.user.service.Accounts.Actor;
import java.util.*;
import java.time.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

@Service
public class SessionService {
    public record Identity(UUID sessionId, Actor actor) {}
    public record Session(String accessToken,String tokenType,Instant expiresAt,UUID userId,
                          Accounts.Role role,Set<UUID> warehouseIds) {
        @Override public String toString() { return "Session[redacted]"; }
    }
    public interface Issuer {
        Duration lifetime();
        String issue(UUID user, UUID session, Instant start, Instant end);
    }
    private final JdbcTemplate db;
    private final Accounts accounts;
    private final Issuer issuer;
    public SessionService(JdbcTemplate db, Accounts accounts, Issuer issuer) {
        this.db=db;
        this.accounts=accounts;
        this.issuer=issuer;
    }

    @Transactional
    public Session login(String username, String password) {
        if (username==null || username.isBlank() || password==null || password.isBlank()
            || password.getBytes(java.nio.charset.StandardCharsets.UTF_8).length>72) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY);
        }
        Actor actor=accounts.login(username,password).orElseThrow(SessionService::denied);
        Instant start=Instant.ofEpochSecond(Instant.now().getEpochSecond());
        Instant end=start.plus(issuer.lifetime());
        UUID id=UUID.randomUUID();
        db.update("INSERT INTO auth_sessions(id,user_id,issued_at,expires_at) VALUES (?,?,?,?)",
            id,actor.userId(),java.sql.Timestamp.from(start),java.sql.Timestamp.from(end));
        return new Session(issuer.issue(actor.userId(),id,start,end),"Bearer",end,
            actor.userId(),actor.role(),actor.warehouseIds());
    }

    @Transactional(readOnly=true, isolation=org.springframework.transaction.annotation.Isolation.REPEATABLE_READ)
    public Optional<Identity> resolve(UUID user,UUID id) {
        Boolean ok=db.queryForObject("""
            SELECT EXISTS(SELECT 1 FROM auth_sessions WHERE id=? AND user_id=?
            AND revoked_at IS NULL AND issued_at<=now() AND expires_at>now())
            """,Boolean.class,id,user);
        return Boolean.TRUE.equals(ok) ? accounts.active(user).map(a->new Identity(id,a)) : Optional.empty();
    }

    @Transactional
    public void logout(Identity identity) {
        if (db.update("""
            UPDATE auth_sessions SET revoked_at=clock_timestamp() WHERE id=? AND user_id=?
            AND revoked_at IS NULL AND expires_at>now()
            """,identity.sessionId(),identity.actor().userId())!=1) throw denied();
    }

    private static ResponseStatusException denied() {
        return new ResponseStatusException(HttpStatus.UNAUTHORIZED);
    }
}
