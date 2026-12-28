package com.supplyflow.audit.service;

import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;

@Service
public class Changes {
    private final JdbcTemplate db;
    public Changes(JdbcTemplate db) { this.db=db; }

    @Transactional(propagation=Propagation.MANDATORY)
    public void record(UUID actorId,String type,UUID id,String action) {
        db.update("""
            INSERT INTO audit_logs(id,actor_id,warehouse_id,action,object_type,object_id,result)
            VALUES(?,?,?,?,?,?,'SUCCESS')
            """,UUID.randomUUID(),actorId,type.equals("warehouse")?id:null,action,type,id);
    }
}
