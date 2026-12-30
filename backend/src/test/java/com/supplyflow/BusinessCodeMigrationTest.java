package com.supplyflow;

import java.sql.DriverManager;
import java.sql.SQLException;
import java.util.*;
import java.util.concurrent.*;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.utility.MountableFile;
import static org.assertj.core.api.Assertions.*;

@Tag("integration")
class BusinessCodeMigrationTest {
    @Test void upgradePreservesPostedHistoryAndSerializesConcurrentAllocations() throws Exception {
        String runtime=UUID.randomUUID().toString(), migration=UUID.randomUUID().toString();
        try (var pg=new PostgreSQLContainer("postgres:17-alpine")
                .withEnv("POSTGRES_RUNTIME_PASSWORD",runtime)
                .withEnv("POSTGRES_MIGRATION_PASSWORD",migration)
                .withCopyFileToContainer(MountableFile.forClasspathResource("10-provision-roles.sql"),
                    "/docker-entrypoint-initdb.d/10-provision-roles.sql")) {
            pg.start();
            var config=Flyway.configure().dataSource(pg.getJdbcUrl(),"supplyflow_migrator",migration);
            config.target("6").load().migrate();
            try (var c=DriverManager.getConnection(pg.getJdbcUrl(),"supplyflow_migrator",migration);
                 var s=c.createStatement()) {
                s.execute("""
                    INSERT INTO users(id,username,password_hash,role) VALUES(gen_random_uuid(),'tester','disabled','STAFF');
                    INSERT INTO warehouses(id,name) VALUES(gen_random_uuid(),'Kho Hà Nội');
                    INSERT INTO suppliers(id,name) VALUES(gen_random_uuid(),'Vendor');
                    INSERT INTO purchase_orders(id,supplier_id,warehouse_id,created_by,created_at)
                    SELECT gen_random_uuid(),s.id,w.id,u.id,'2026-12-31 17:00Z' FROM suppliers s,warehouses w,users u;
                    INSERT INTO stock_documents(id,warehouse_id,direction,created_by,created_at,status,posted_by,posted_at)
                    SELECT gen_random_uuid(),w.id,'IN',u.id,'2026-12-31 16:59Z','POSTED',u.id,'2027-01-01 01:00Z'
                    FROM warehouses w,users u;
                    CREATE TEMP TABLE original AS SELECT * FROM stock_documents;
                    """);
                config.target("7").load().migrate();
                try(var r=s.executeQuery("""
                    SELECT warehouse_code, supplier_code, order_code, document_code,active,address,
                        to_jsonb(d)-'document_code'=to_jsonb(o)
                    FROM stock_documents d JOIN original o USING(id),warehouses,suppliers,purchase_orders
                    """)) {
                    assertThat(r.next()).isTrue();
                    assertThat(r.getString(1)).isEqualTo("KHO-HN-001");
                    assertThat(r.getString(2)).isEqualTo("NCC-00001");
                    assertThat(r.getString(3)).isEqualTo("PO-20270101-001");
                    assertThat(r.getString(4)).isEqualTo("PN-20261231-001");
                    assertThat(r.getObject(5)).isNull();
                    assertThat(r.getObject(6)).isNull();
                    assertThat(r.getBoolean(7)).isTrue();
                }
                for(String update:List.of("warehouses SET warehouse_code","suppliers SET supplier_code",
                        "stock_documents SET document_code","purchase_orders SET order_code")) {
                    assertThatThrownBy(()->s.execute("UPDATE "+update+"='bad'"))
                        .isInstanceOf(SQLException.class).hasMessageContaining("immutable");
                }
            }
            try (var pool=Executors.newFixedThreadPool(4)) {
                var futures=new ArrayList<Future<String>>();
                for(int i=0;i<12;i++) futures.add(pool.submit(()->{
                    try(var c=DriverManager.getConnection(pg.getJdbcUrl(),"supplyflow_runtime",runtime);
                        var s=c.createStatement();
                        var r=s.executeQuery("""
                            INSERT INTO stock_documents(id,warehouse_id,direction,created_by,created_at)
                            SELECT gen_random_uuid(),w.id,'OUT',u.id,'2026-12-31 17:00Z' FROM warehouses w, users u
                            RETURNING document_code
                            """)) {
                        r.next();
                        return r.getString(1);
                    }
                }));
                var codes=new HashSet<String>();
                for(var f:futures) codes.add(f.get());
                assertThat(codes).hasSize(12).contains("PX-20270101-001","PX-20270101-012");
            }
        }
    }
}
