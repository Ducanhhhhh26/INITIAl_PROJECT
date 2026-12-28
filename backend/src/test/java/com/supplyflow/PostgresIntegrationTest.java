package com.supplyflow;

import java.sql.DriverManager;
import java.util.*;

import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.utility.MountableFile;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@Tag("integration")
@Testcontainers
@ActiveProfiles("test")
@SpringBootTest
@AutoConfigureMockMvc(printOnlyOnFailure = false, print = org.springframework.boot.webmvc.test.autoconfigure.MockMvcPrint.NONE)
class PostgresIntegrationTest {

    private static final String RUNTIME_USER = "supplyflow_runtime";
    private static final String MIGRATION_USER = "supplyflow_migrator";
    private static final String RUNTIME_PASSWORD = java.util.UUID.randomUUID().toString();
    private static final String MIGRATION_PASSWORD = java.util.UUID.randomUUID().toString();

    @Container
    static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:17-alpine")
        .withEnv("POSTGRES_RUNTIME_PASSWORD", RUNTIME_PASSWORD)
        .withEnv("POSTGRES_MIGRATION_PASSWORD", MIGRATION_PASSWORD)
        .withCopyFileToContainer(
            MountableFile.forClasspathResource("10-provision-roles.sql"),
            "/docker-entrypoint-initdb.d/10-provision-roles.sql"
        );

    @DynamicPropertySource
    static void databaseProperties(DynamicPropertyRegistry registry) throws Exception {
        var generator=java.security.KeyPairGenerator.getInstance("RSA");
        generator.initialize(2048);
        var pair=generator.generateKeyPair();
        var priv=pem("PRIVATE KEY",pair.getPrivate().getEncoded());
        var pub=pem("PUBLIC KEY",pair.getPublic().getEncoded());
        registry.add("SF_PRIVATE_PEM",()->priv);
        registry.add("SF_PUBLIC_PEM",()->pub);
        registry.add("SF_KID",()->"test-key");
        registry.add("SF_ISSUER",()->"https://test.invalid");
        registry.add("SF_AUDIENCE",()->"supplyflow");
        registry.add("SF_TTL_SECONDS",()->"900");
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", () -> RUNTIME_USER);
        registry.add("spring.datasource.password", () -> RUNTIME_PASSWORD);
        registry.add("spring.flyway.url", POSTGRES::getJdbcUrl);
        registry.add("spring.flyway.user", () -> MIGRATION_USER);
        registry.add("spring.flyway.password", () -> MIGRATION_PASSWORD);
    }

    @Autowired
    JdbcTemplate jdbc;

    @Autowired
    MockMvc mvc;

    @Test
    void migratesDatabaseAndExposesHealthOnly() throws Exception {
        try (var connection = DriverManager.getConnection(POSTGRES.getJdbcUrl(), MIGRATION_USER, MIGRATION_PASSWORD);
             var statement = connection.createStatement();
             var rows = statement.executeQuery("SELECT count(*)=3 AND bool_and(success) AS success FROM flyway_schema_history WHERE version IN ('1','2','3')")) {
            assertThat(rows.next()).isTrue();
            assertThat(rows.getBoolean("success")).isTrue();
        }

        assertThat(jdbc.queryForObject("SELECT current_user", String.class)).isEqualTo(RUNTIME_USER);
        assertThat(jdbc.queryForObject("SELECT has_schema_privilege('public', 'CREATE')", Boolean.class)).isFalse();
        assertThat(jdbc.queryForObject(
            "SELECT has_table_privilege('public.flyway_schema_history', 'SELECT')", Boolean.class
        )).isFalse();
        mvc.perform(get("/actuator/health"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("UP"));
        mvc.perform(get("/v3/api-docs")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/products")).andExpect(status().isUnauthorized());
    }
    private static String pem(String type,byte[] data) throws Exception {
        var file=java.nio.file.Files.createTempFile("sf-test-",".pem");
        file.toFile().deleteOnExit();
        java.nio.file.Files.writeString(file,"-----BEGIN "+type+"-----\n"+
            java.util.Base64.getMimeEncoder().encodeToString(data)+"\n-----END "+type+"-----\n");
        return file.toString();
    }

    private String login(String body) throws Exception {
        var json=mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
            .post("/api/v1/sessions").contentType("application/json").content(body))
            .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return new tools.jackson.databind.ObjectMapper().readTree(json).get("accessToken").asString();
    }

    @Test
    void logoutOnlyRevokesOneSession() throws Exception {
        var secret=java.util.UUID.randomUUID().toString();
        var hash=new org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder(12).encode(secret);
        try(var c=DriverManager.getConnection(POSTGRES.getJdbcUrl(),MIGRATION_USER,MIGRATION_PASSWORD);
            var q=c.prepareStatement("INSERT INTO users(id,username,password_hash,role) VALUES (?, 'test_staff', ?, 'STAFF')")) {
            q.setObject(1,java.util.UUID.randomUUID());
            q.setString(2,hash);
            q.executeUpdate();
        }
        var body="{\"username\":\"test_staff\",\"password\":\""+secret+"\"}";
        var one="Bearer "+login(body);
        var two="Bearer "+login(body);
        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
            .post("/api/v1/products").header("Authorization",one)).andExpect(status().isForbidden());
        for(String token:new String[]{one,two}) {
            mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                .delete("/api/v1/sessions/current").header("Authorization",token)).andExpect(status().isNoContent());
            mvc.perform(get("/api/v1/products").header("Authorization",token)).andExpect(status().isUnauthorized());
        }
    }
    @Test
    void adminCatalogPersistsAndRejectsStaleVersions() throws Exception {
        var secret=java.util.UUID.randomUUID().toString();
        try(var c=DriverManager.getConnection(POSTGRES.getJdbcUrl(),MIGRATION_USER,MIGRATION_PASSWORD);
            var q=c.prepareStatement("INSERT INTO users(id,username,password_hash,role) VALUES (?, 'catalog_admin', ?, 'ADMIN')")) {
            q.setObject(1,java.util.UUID.randomUUID());
            q.setString(2,new org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder(12).encode(secret));
            q.executeUpdate();
        }
        String auth="Bearer "+login("{\"username\":\"catalog_admin\",\"password\":\""+secret+"\"}");
        var result=mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post("/api/v1/products")
            .header("Authorization",auth).contentType("application/json").content("{\"name\":\"Box\"}"))
            .andExpect(status().isCreated()).andReturn().getResponse();
        String id=new tools.jackson.databind.ObjectMapper().readTree(result.getContentAsString()).get("id").asString();
        String sku="{\"productId\":\""+id+"\",\"code\":\"BOX\",\"unit\":\"pcs\",\"barcode\":\"00017\"}";
        for(int expected:new int[]{201,409}) {
            mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post("/api/v1/skus")
                .header("Authorization",auth).contentType("application/json").content(sku)).andExpect(status().is(expected));
        }
        mvc.perform(get("/api/v1/skus").param("barcode","00017").header("Authorization",auth))
            .andExpect(status().isOk()).andExpect(jsonPath("$.items[0].barcode").value("00017"));
        for(int expected:new int[]{200,409}) {
            mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put("/api/v1/products/"+id)
                .header("Authorization",auth).contentType("application/json").content("{\"name\":\"Box XL\",\"version\":0}"))
                .andExpect(status().is(expected));
        }
        assertThat(jdbc.queryForObject("SELECT name FROM products WHERE id=?",String.class,java.util.UUID.fromString(id)))
            .isEqualTo("Box XL");
    }

    @Autowired com.supplyflow.auth.service.Tokens tokens;
    private final tools.jackson.databind.ObjectMapper json = new tools.jackson.databind.ObjectMapper();

    private tools.jackson.databind.JsonNode call(String method, String path, String auth, Object data, int expected) throws Exception {
        var request = org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request(
            org.springframework.http.HttpMethod.valueOf(method), "/api/v1/" + path);
        if (auth != null) request.header("Authorization", auth);
        if (data != null) request.contentType("application/json").content(json.writeValueAsBytes(data));
        var response = mvc.perform(request).andExpect(status().is(expected)).andReturn().getResponse();
        return response.getContentAsByteArray().length==0 ? null : json.readTree(response.getContentAsByteArray());
    }

    @Test
    void rolesScopesRevocationValidationAndAudit() throws Exception {
        String secret = UUID.randomUUID().toString();
        var adminId = UUID.randomUUID();
        jdbc.update("INSERT INTO users(id,username,password_hash,role) VALUES(?,'scope_admin',?,'ADMIN')",
            adminId,new org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder(4).encode(secret));
        var credentials = Map.of("username","scope_admin","password",secret);
        call("POST","sessions",null,Map.of("username","scope_admin","password",UUID.randomUUID().toString()),401);
        String admin = "Bearer "+login(json.writeValueAsString(credentials));
        String[] parts = admin.split("\\.");
        call("GET","products",parts[0]+"."+parts[1]+"."+(parts[2].startsWith("A")?"B":"A")+parts[2].substring(1),null,401);
        var past = java.time.Instant.now().minusSeconds(1000).truncatedTo(java.time.temporal.ChronoUnit.SECONDS);
        String expired = tokens.issue(adminId,UUID.randomUUID(),past,past.plus(tokens.lifetime()));
        call("GET","products","Bearer "+expired,null,401);
        call("POST","products",admin,Map.of("name"," "),422);
        call("POST","products",admin,Map.of("name",5),400);
        call("GET","warehouses/"+UUID.randomUUID(),admin,null,404);
        var first=call("POST","warehouses",admin,Map.of("name","A"),201).get("id").asString();
        var second=call("POST","warehouses",admin,Map.of("name","B"),201).get("id").asString();
        var rename=Map.of("name","C","version",0);
        call("PUT","warehouses/"+first,admin,rename,200);
        call("PUT","warehouses/"+first,admin,rename,409);
        var product=call("POST","products",admin,Map.of("name","Labels"),201).get("id").asString();
        var sku=call("POST","skus",admin,Map.of("code","qa-1","productId",product,"unit","box","barcode","00088"),201);
        var update=Map.of("code","QA-2","unit","pcs","barcode","00089","version",0);
        call("PUT","skus/"+sku.get("id").asString(),admin,update,200);
        call("PUT","skus/"+sku.get("id").asString(),admin,update,409);
        call("POST","skus",admin,Map.of("code","OTHER","productId",product,"unit","box","barcode","00089"),409);
        var filtered=call("GET","skus?code=qa-2&barcode=00089&productId="+product,admin,null,200);
        assertThat(filtered.get("totalElements").asInt()).isOne();
        var account=Map.of("role","STAFF","username","qa_scope","password",secret,"warehouseIds",List.of());
        var user=call("POST","users",admin,account,201).get("id").asString();
        call("POST","users",admin,account,409);
        call("GET","users/"+user,admin,null,200);
        call("GET","users",admin,null,200);
        var loginBody=Map.of("username","qa_scope","password",secret);
        String staff="Bearer "+login(json.writeValueAsString(loginBody));
        call("GET","users",staff,null,403);
        call("POST","products",staff,Map.of("name","denied"),403);
        assertThat(call("GET","warehouses",staff,null,200).get("totalElements").asInt()).isZero();
        call("PUT","users/"+user,admin,Map.of("role","STAFF","locked",false,"version",0,"warehouseIds",List.of(first)),200);
        call("GET","warehouses/"+first,staff,null,200);
        call("GET","warehouses/"+second,staff,null,403);
        assertThat(call("GET","warehouses",staff,null,200).get("totalElements").asInt()).isOne();
        call("PUT","users/"+user,admin,Map.of("role","MANAGER","locked",false,"version",1,"warehouseIds",List.of(first,second)),200);
        var page=call("GET","warehouses?size=1&page=1",staff,null,200);
        assertThat(page.get("totalElements").asInt()).isEqualTo(2);
        assertThat(page.get("items").size()).isOne();
        call("PUT","users/"+user,admin,Map.of("role","MANAGER","locked",true,"version",2,"warehouseIds",List.of()),200);
        call("GET","products",staff,null,401);
        call("POST","sessions",null,loginBody,401);
        call("PUT","users/"+user,admin,Map.of("role","STAFF","locked",false,"version",3,"warehouseIds",List.of()),200);
        call("GET","products",staff,null,401);
        call("POST","sessions",null,loginBody,200);
        try(var conn=DriverManager.getConnection(POSTGRES.getJdbcUrl(),MIGRATION_USER,MIGRATION_PASSWORD);
            var statement=conn.prepareStatement("SELECT count(*) FROM audit_logs WHERE actor_id=?")) {
            statement.setObject(1,adminId);
            try(var rows=statement.executeQuery()){
                assertThat(rows.next()).isTrue();
                assertThat(rows.getInt(1)).isEqualTo(11);
            }
        }
    }

    @Autowired com.supplyflow.product.service.Catalog catalog;

    @Test
    void auditFailureRollsBackProduct() {
        var missingActor = new com.supplyflow.user.service.Accounts.Actor(UUID.randomUUID(),
            com.supplyflow.user.service.Accounts.Role.ADMIN, Set.of());
        var body = new com.supplyflow.common.Input(Map.of("name","rollback-check"));
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> catalog.save(missingActor,null,body))
            .isInstanceOf(org.springframework.dao.DataIntegrityViolationException.class);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM products WHERE name='rollback-check'",Long.class)).isZero();
    }
}
