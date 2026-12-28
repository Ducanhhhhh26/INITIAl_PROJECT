package com.supplyflow.auth.service;

import com.supplyflow.user.service.Directory;
import com.supplyflow.common.Input;
import com.supplyflow.user.service.Accounts.Actor;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AccessService {
    private final Directory users;
    private final JdbcTemplate db;
    public AccessService(Directory users,JdbcTemplate db) {this.users=users;this.db=db;}
    @Transactional
    public Directory.User update(Actor actor,UUID id,Input body) {
        var user=users.save(actor,id,body);
        if(user.locked()) db.update("UPDATE auth_sessions SET revoked_at=clock_timestamp() WHERE user_id=? AND revoked_at IS NULL",id);
        return user;
    }
}
