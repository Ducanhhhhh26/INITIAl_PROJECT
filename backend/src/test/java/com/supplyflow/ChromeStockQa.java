package com.supplyflow;

import java.net.URI;
import java.net.http.*;
import java.nio.file.Path;
import java.util.*;
import java.util.concurrent.TimeUnit;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.utility.MountableFile;

/** Opt-in QA runner. Only the disposable container receives these credentials. */
public final class ChromeStockQa {
    private static final String URL = "http://127.0.0.1:8189";

    public static void main(String[] args) throws Exception {
        for (int port : List.of(8189,5173)) {
            try (var probe = new java.net.ServerSocket(port,1,java.net.InetAddress.getByName("127.0.0.1"))) {
                if (!probe.isBound()) throw new IllegalStateException("QA port unavailable");
            }
        }
        String runtime = UUID.randomUUID().toString();
        String migration = UUID.randomUUID().toString();
        String password = UUID.randomUUID().toString();
        try (var postgres = new PostgreSQLContainer("postgres:17-alpine")
                .withEnv("POSTGRES_RUNTIME_PASSWORD",runtime)
                .withEnv("POSTGRES_MIGRATION_PASSWORD",migration)
                .withCopyFileToContainer(MountableFile.forClasspathResource("10-provision-roles.sql"),
                    "/docker-entrypoint-initdb.d/10-provision-roles.sql")) {
            postgres.start();
            var server = new ProcessBuilder(Path.of(System.getProperty("java.home"),"bin","java").toString(),
                "-jar","build/libs/supplyflow.jar").inheritIO();
            var env = server.environment();
            env.put("DB_URL",postgres.getJdbcUrl());
            env.put("DB_USERNAME","supplyflow_runtime");
            env.put("DB_PASSWORD",runtime);
            env.put("SPRING_FLYWAY_URL",postgres.getJdbcUrl());
            env.put("SPRING_FLYWAY_USER","supplyflow_migrator");
            env.put("SPRING_FLYWAY_PASSWORD",migration);
            env.put("SPRING_PROFILES_ACTIVE","dev");
            env.put("SERVER_PORT","8189");
            env.put("SERVER_ADDRESS","127.0.0.1");
            env.put("SF_BOOTSTRAP_PASSWORD",password);
            env.put("SF_SEED_SAMPLE","true");
            for (boolean restart : List.of(false,true)) {
                var backend = server.start();
                try {
                    awaitHealth(backend);
                    for (String suite : List.of("week2","week3","week4","dashboard")) {
                        if (!restart && suite.equals("dashboard")) {
                            try (var c=java.sql.DriverManager.getConnection(postgres.getJdbcUrl(),"supplyflow_migrator",migration);
                                 var q=c.createStatement()) {
                                int changed=q.executeUpdate("""
                                    UPDATE inventory_balances SET minimum_stock=121
                                    WHERE warehouse_id=(SELECT id FROM warehouses WHERE name='Kho Hà Nội')
                                      AND sku_id=(SELECT id FROM skus WHERE barcode='00001')
                                    """);
                                if (changed!=1) throw new AssertionError("Dashboard fixture missing");
                            }
                        }
                        var test = new ProcessBuilder("node","qa/"+suite+".mjs")
                            .directory(Path.of("../frontend").toFile()).inheritIO();
                        var qa = test.environment();
                        qa.put("SF_QA_ID","31627");
                        qa.put("SF_QA_PASSWORD",password);
                        qa.put("DEV_BACKEND_URL",URL);
                        qa.put("VITE_DATA_MODE","rest");
                        qa.put("VITE_API_BASE_URL","/api/v1");
                        qa.remove("SF_RECHECK");
                        if (restart) qa.put("SF_RECHECK","1");
                        if (test.start().waitFor()!=0) throw new IllegalStateException(suite+" failed");
                    }
                    verifyLedger(postgres,migration);
                } finally {
                    backend.destroy();
                    if (!backend.waitFor(15,TimeUnit.SECONDS)) backend.destroyForcibly().waitFor();
                }
            }
        }
    }

    private static void verifyLedger(PostgreSQLContainer postgres,String password) throws Exception {
        try (var connection=java.sql.DriverManager.getConnection(postgres.getJdbcUrl(),"supplyflow_migrator",password);
             var query=connection.createStatement();
             var rows=query.executeQuery("""
                 SELECT b.on_hand, count(*), sum(CASE WHEN m.direction='IN' THEN m.quantity ELSE -m.quantity END),
                     count(d.purchase_order_id), count(DISTINCT d.id),
                     (SELECT count(*) FROM audit_logs a WHERE a.warehouse_id=b.warehouse_id
                         AND a.action='PO_RECEIVED' AND a.result='SUCCESS'),
                     sum(m.quantity) FILTER (WHERE m.direction='IN'),
                     sum(m.quantity) FILTER (WHERE m.direction='OUT')
                 FROM inventory_balances b JOIN warehouses w ON w.id=b.warehouse_id
                 JOIN skus s ON s.id=b.sku_id
                 JOIN stock_documents d ON d.warehouse_id=w.id AND d.status='POSTED'
                 JOIN stock_document_items i ON i.stock_document_id=d.id AND i.sku_id=s.id
                 JOIN stock_movements m ON m.stock_document_item_id=i.id
                 JOIN audit_logs a ON a.object_id=d.id AND a.warehouse_id=w.id AND a.actor_id=d.posted_by
                     AND a.action='STOCK_POSTED' AND a.result='SUCCESS'
                 WHERE w.name='Kho Hà Nội' AND s.barcode='00001'
                 GROUP BY b.warehouse_id,b.on_hand
                 """)) {
            if (!rows.next() || rows.getLong(1)!=120 || rows.getInt(2)!=3 || rows.getLong(3)!=120
                || rows.getInt(4)!=1 || rows.getInt(5)!=3 || rows.getInt(6)!=1
                || rows.getLong(7)!=150 || rows.getLong(8)!=30 || rows.next())
                throw new AssertionError("Stock, PO and audit disagree");
            System.out.println("PASS QA ledger and audit");
        }
    }

    private static void awaitHealth(Process backend) throws Exception {
        try (var client=HttpClient.newHttpClient()) {
            var request = HttpRequest.newBuilder(URI.create(URL+"/actuator/health")).build();
            for (int i=0;i<60 && backend.isAlive();i++) {
                Thread.sleep(1000);
                try {
                    if (client.send(request,HttpResponse.BodyHandlers.discarding()).statusCode()==200) return;
                } catch (java.io.IOException starting) {
                    // Wait for the HTTP connector.
                }
            }
        }
        throw new IllegalStateException("QA backend unavailable");
    }
}
