package com.supplyflow;

import java.sql.DriverManager;
import java.sql.SQLException;
import java.util.HashSet;
import java.util.UUID;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.ArrayList;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.utility.MountableFile;

import static org.assertj.core.api.Assertions.*;

@Tag("integration")
class ProductCodeMigrationTest {
    @Test void upgradesPopulatedV5AndAllocatesUniqueCodesConcurrently() throws Exception {
        String runtime=UUID.randomUUID().toString(), migration=UUID.randomUUID().toString();
        try (var pg=new PostgreSQLContainer("postgres:17-alpine")
                .withEnv("POSTGRES_RUNTIME_PASSWORD",runtime)
                .withEnv("POSTGRES_MIGRATION_PASSWORD",migration)
                .withCopyFileToContainer(MountableFile.forClasspathResource("10-provision-roles.sql"),
                    "/docker-entrypoint-initdb.d/10-provision-roles.sql")) {
            pg.start();
            var config=Flyway.configure().dataSource(pg.getJdbcUrl(),"supplyflow_migrator",migration);
            config.target("5").load().migrate();
            try (var c=DriverManager.getConnection(pg.getJdbcUrl(),"supplyflow_migrator",migration);
                 var sql=c.createStatement()) {
                sql.execute("INSERT INTO products(id,name) VALUES(gen_random_uuid(),'A'),(gen_random_uuid(),'B')");
                sql.execute("INSERT INTO skus(id,product_id,code,unit,barcode) "+
                    "SELECT gen_random_uuid(),id,'SKU-A','ea','00011' FROM products WHERE name='A'");
                sql.execute("CREATE TEMP TABLE before_upgrade AS SELECT * FROM skus");
                config.target("6").load().migrate();
                try(var rows=sql.executeQuery("SELECT product_code FROM products ORDER BY product_code")) {
                    for(String code : new String[]{"SP-00001","SP-00002"}) {
                        assertThat(rows.next()).isTrue();
                        assertThat(rows.getString(1)).isEqualTo(code);
                    }
                }
                try(var rows=sql.executeQuery("SELECT * FROM before_upgrade EXCEPT SELECT * FROM skus")) {
                    assertThat(rows.next()).isFalse();
                }
                assertThatThrownBy(()->sql.execute("UPDATE products SET product_code='SP-12345'"))
                    .isInstanceOf(SQLException.class).hasMessageContaining("immutable");
                sql.execute("ALTER SEQUENCE product_code_seq RESTART WITH 99999");
            }
            try (var pool=Executors.newFixedThreadPool(4)) {
                var inserts=new ArrayList<Future<String>>();
                for(int i=0;i<12;i++) inserts.add(pool.submit(()->{
                    try(var c=DriverManager.getConnection(pg.getJdbcUrl(),"supplyflow_runtime",runtime);
                        var sql=c.createStatement();
                        var row=sql.executeQuery("INSERT INTO products(id,name) VALUES(gen_random_uuid(),'New') RETURNING product_code")) {
                        row.next();
                        return row.getString(1);
                    }
                }));
                var codes=new HashSet<String>();
                for(var insert:inserts) codes.add(insert.get());
                assertThat(codes).hasSize(12).contains("SP-99999","SP-100000");
            }
        }
    }
}
