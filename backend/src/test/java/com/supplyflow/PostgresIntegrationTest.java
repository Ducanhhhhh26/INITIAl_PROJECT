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
             var rows = statement.executeQuery("SELECT count(*)=7 AND bool_and(success) AS success FROM flyway_schema_history WHERE version IN ('1','2','3','4','5','6','7')")) {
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
        var product=json.readTree(result.getContentAsString());
        String id=product.get("id").asString();
        String code=product.get("productCode").asString();
        assertThat(code).matches("SP-[0-9]{5,}");
        var found=call("GET","products?productCode="+code.toLowerCase(Locale.ROOT),auth,null,200);
        assertThat(found.get("totalElements").asInt()).isOne();
        assertThat(found.get("items").get(0).get("id").asString()).isEqualTo(id);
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
        assertThat(jdbc.queryForObject("SELECT product_code FROM products WHERE id=?",String.class,UUID.fromString(id)))
            .isEqualTo(code);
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
        var createdSite=call("POST","warehouses",admin,Map.of("name","A","regionCode"," hn ","address","QA"),201);
        var first=createdSite.get("id").asString();
        assertThat(createdSite.get("warehouseCode").asString()).matches("KHO-HN-[0-9]{3,}");
        assertThat(createdSite.get("address").asString()).isEqualTo("QA");
        assertThat(createdSite.get("active").isNull()).isTrue();
        var unconfirmed=call("POST","warehouses",admin,Map.of("name","B"),201);
        var second=unconfirmed.get("id").asString();
        assertThat(unconfirmed.get("warehouseCode").asString()).matches("KHO-[0-9]{3,}");
        assertThat(unconfirmed.get("regionCode").isNull()).isTrue();
        assertThat(unconfirmed.get("address").isNull()).isTrue();
        assertThat(unconfirmed.get("active").isNull()).isTrue();
        var rename=Map.of("name","C","version",0,"address","New QA","active",true);
        var updatedSite=call("PUT","warehouses/"+first,admin,rename,200);
        assertThat(updatedSite.get("warehouseCode")).isEqualTo(createdSite.get("warehouseCode"));
        assertThat(updatedSite.get("address").asString()).isEqualTo("New QA");
        assertThat(updatedSite.get("active").asBoolean()).isTrue();
        call("PUT","warehouses/"+first,admin,Map.of("name","C","version",1,"regionCode","DN"),400);
        call("PUT","warehouses/"+first,admin,Map.of("name","C","version",1,"active",false),422);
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
        call("PUT","warehouses/"+first,staff,Map.of("name","C","version",1,"address","Denied"),403);
        var visibleSite=call("GET","warehouses/"+first,staff,null,200);
        assertThat(visibleSite.get("warehouseCode")).isEqualTo(createdSite.get("warehouseCode"));
        assertThat(visibleSite.get("address").asString()).isEqualTo("New QA");
        assertThat(visibleSite.get("active").asBoolean()).isTrue();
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

    private record Fixture(String token,UUID user,UUID warehouse,UUID sku) {}

    private Fixture fixture() throws Exception {
        UUID user=UUID.randomUUID(), warehouse=UUID.randomUUID(), sku=UUID.randomUUID();
        String secret=UUID.randomUUID().toString();
        jdbc.update("INSERT INTO users(id,username,password_hash,role) VALUES(?,?,?,'STAFF')",user,user.toString(),
            new org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder(4).encode(secret));
        jdbc.update("INSERT INTO warehouses(id,name) VALUES(?,?)",warehouse,"Stock "+warehouse);
        jdbc.update("INSERT INTO user_warehouses(user_id,warehouse_id) VALUES(?,?)",user,warehouse);
        jdbc.update("INSERT INTO products(id,name) VALUES(?,'Stock test')",sku);
        jdbc.update("INSERT INTO skus(id,product_id,code,unit) VALUES(?,?,?,'ea')",sku,sku,sku.toString());
        return new Fixture("Bearer "+login(json.writeValueAsString(Map.of("username",user,"password",secret))),user,warehouse,sku);
    }

    private Map<String,Object> line(UUID sku,Object quantity) {
        return Map.of("skuId",sku,"quantity",quantity);
    }

    private String draft(Fixture f,String direction,int quantity) throws Exception {
        return "stock-documents/"+call("POST","stock-documents",f.token,
            Map.of("warehouseId",f.warehouse,"direction",direction,"items",List.of(line(f.sku,quantity))),201)
            .get("id").asString();
    }

    private long balance(Fixture f) {
        return jdbc.queryForObject("SELECT coalesce(sum(on_hand),0) FROM inventory_balances WHERE warehouse_id=? AND sku_id=?",
            Long.class,f.warehouse,f.sku);
    }

    private void post(Fixture f,String doc,int status) throws Exception {
        call("POST",doc+"/postings",f.token,Map.of("version",0),status);
    }

    @Test void stockLifecycleAndScope() throws Exception {
        var f=fixture();
        var other=fixture();
        String doc=draft(f,"IN",100);
        assertThat(balance(f)).isZero();
        assertThat(call("GET","inventory-balances",f.token,null,200).get("totalElements").asInt()).isZero();
        for(Object bad : List.of(0,-1,0.5,9007199254740992L,"2")) {
            call("PUT",doc,f.token,Map.of("warehouseId",f.warehouse,"version",0,"items",List.of(line(f.sku,bad))),422);
        }
        call("PUT",doc,f.token,Map.of("warehouseId",other.warehouse,"version",0,"items",List.of()),403);
        call("PUT",doc,f.token,Map.of("warehouseId",f.warehouse,"version",0,"items",List.of(line(UUID.randomUUID(),2))),422);
        call("POST","stock-documents",f.token,Map.of("warehouseId",UUID.randomUUID(),"direction","IN","items",List.of()),403);
        call("GET",doc,other.token,null,403);
        post(other,doc,403);
        post(f,doc,201);
        assertThat(balance(f)).isEqualTo(100);
        assertThat(call("POST",doc+"/postings",f.token,Map.of("version",0),409).get("code").asString()).isEqualTo("ALREADY_POSTED");
        call("PUT",doc,f.token,Map.of("warehouseId",f.warehouse,"version",1,"items",List.of()),409);
        call("DELETE",doc,f.token,null,405);
        String next=draft(f,"IN",12);
        var edit=Map.of("warehouseId",f.warehouse,"items",List.of(line(f.sku,20),line(f.sku,30)),"version",0);
        assertThat(call("PUT",next,f.token,edit,200).get("items").size()).isOne();
        call("PUT",next,f.token,edit,409);
        post(f,next,409);
        call("POST",next+"/postings",f.token,Map.of("version",1),201);
        assertThat(balance(f)).isEqualTo(150);
        var path="stock-movements?direction=IN&skuId="+f.sku+"&from=2020-01-01T00:00:00Z&size=1";
        var history=call("GET",path,f.token,null,200);
        assertThat(history.get("totalElements").asInt()).isEqualTo(2);
        assertThat(history.get("items").get(0).get("quantity").asInt()).isEqualTo(50);
        assertThat(call("GET","inventory-balances?q=Stock",f.token,null,200).get("totalElements").asInt()).isOne();
        for(String url:List.of("stock-documents","inventory-balances","stock-movements")){
            call("GET",url+"?warehouseId="+f.warehouse,other.token,null,403);
            assertThat(call("GET",url+"?size=1",other.token,null,200).get("totalElements").asInt()).isZero();
        }
        jdbc.update("DELETE FROM user_warehouses WHERE user_id=?",f.user);
        assertThat(call("GET","stock-documents",f.token,null,200).get("totalElements").asInt()).isZero();
        call("GET",doc,f.token,null,403);
        try(var conn=DriverManager.getConnection(POSTGRES.getJdbcUrl(),MIGRATION_USER,MIGRATION_PASSWORD);
            var q=conn.prepareStatement("SELECT count(*) FROM audit_logs WHERE warehouse_id=? AND actor_id=? AND action='STOCK_POSTED'")){
            q.setObject(1,f.warehouse);
            q.setObject(2,f.user);
            try(var rows=q.executeQuery()){
                assertThat(rows.next()).isTrue();
                assertThat(rows.getInt(1)).isEqualTo(2);
            }
        }
    }

    private List<Integer> race(Fixture f,String first,String second) throws Exception {
        var gate=new java.util.concurrent.CyclicBarrier(2);
        try(var pool=java.util.concurrent.Executors.newFixedThreadPool(2)){
            var futures=new ArrayList<java.util.concurrent.Future<Integer>>();
            for(String doc:List.of(first,second)) futures.add(pool.submit(()->{
                gate.await(10,java.util.concurrent.TimeUnit.SECONDS);
                return mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                    .post("/api/v1/"+doc+"/postings").header("Authorization",f.token)
                    .contentType("application/json").content("{\"version\":0}")).andReturn().getResponse().getStatus();
            }));
            var results=new ArrayList<Integer>();
            for(var future:futures) results.add(future.get(20,java.util.concurrent.TimeUnit.SECONDS));
            return results;
        }
    }

    @Test void concurrentPostingAndReconciliation() throws Exception {
        var f=fixture();
        assertThat(race(f,draft(f,"IN",3),draft(f,"IN",5))).containsExactly(201,201);
        assertThat(balance(f)).isEqualTo(8);
        String same=draft(f,"IN",2);
        assertThat(race(f,same,same)).containsExactlyInAnyOrder(201,409);
        assertThat(balance(f)).isEqualTo(10);
        assertThat(race(f,draft(f,"OUT",7),draft(f,"OUT",7))).containsExactlyInAnyOrder(201,409);
        assertThat(balance(f)).isEqualTo(3);
        var rows=call("GET","stock-movements",f.token,null,200).get("items");
        assertThat(rows.size()).isEqualTo(4);
        long sum=0;
        for(var row:rows) sum+=row.get("quantity").asLong()*(row.get("direction").asString().equals("IN")?1:-1);
        assertThat(sum).isEqualTo(balance(f));
    }

    @Test void rollbackSecondLineAndThreshold() throws Exception {
        var f=fixture();
        UUID last=UUID.fromString("ffffffff-ffff-ffff-ffff-ffffffffffff");
        jdbc.update("INSERT INTO skus(id,product_id,code,unit) VALUES(?,?,'LAST','ea')",last,f.sku);
        post(f,draft(f,"IN",4),201);
        try(var c=DriverManager.getConnection(POSTGRES.getJdbcUrl(),MIGRATION_USER,MIGRATION_PASSWORD);
            var q=c.prepareStatement("UPDATE inventory_balances SET minimum_stock=5 WHERE warehouse_id=?")){
            q.setObject(1,f.warehouse);
            q.executeUpdate();
        }
        String doc="stock-documents/"+call("POST","stock-documents",f.token,Map.of("warehouseId",f.warehouse,
            "direction","OUT","items",List.of(line(f.sku,2),line(last,1))),201).get("id").asString();
        post(f,doc,409);
        assertThat(balance(f)).isEqualTo(4);
        assertThat(call("GET",doc,f.token,null,200).get("status").asString()).isEqualTo("DRAFT");
        assertThat(call("GET","stock-movements",f.token,null,200).get("totalElements").asInt()).isOne();
        assertThat(call("GET","inventory-balances?lowStock=true",f.token,null,200).get("totalElements").asInt()).isOne();
        post(f,draft(f,"IN",1),201);
        assertThat(call("GET","inventory-balances?lowStock=true",f.token,null,200).get("totalElements").asInt()).isZero();
        assertThat(jdbc.queryForObject("SELECT has_table_privilege('stock_movements','UPDATE') OR has_table_privilege('stock_movements','DELETE')",Boolean.class)).isFalse();
    }

    @Test void skuIdentityAndStockAuditFailure() throws Exception {
        var f=fixture();
        var admin=new com.supplyflow.user.service.Accounts.Actor(f.user,
            com.supplyflow.user.service.Accounts.Role.ADMIN,Set.of());
        String doc=draft(f,"IN",8);
        // Simulate a persistence failure after all balance/movement/header writes.
        try(var c=DriverManager.getConnection(POSTGRES.getJdbcUrl(),MIGRATION_USER,MIGRATION_PASSWORD);
            var statement=c.createStatement()){
            statement.execute("ALTER TABLE audit_logs ADD CONSTRAINT reject_stock_test CHECK (action <> 'STOCK_POSTED' OR actor_id <> '"+f.user+"')");
            try {
                post(f,doc,500);
                assertThat(balance(f)).isZero();
                assertThat(call("GET","stock-movements",f.token,null,200).get("totalElements").asInt()).isZero();
                assertThat(call("GET",doc,f.token,null,200).get("status").asString()).isEqualTo("DRAFT");
            } finally {
                statement.execute("ALTER TABLE audit_logs DROP CONSTRAINT reject_stock_test");
            }
        }
        post(f,doc,201);
        var edit=new com.supplyflow.common.Input(Map.of("version",0,"code","CHANGE","unit","ea"));
        org.assertj.core.api.Assertions.assertThatThrownBy(()->catalog.saveSku(admin,f.sku,edit))
            .isInstanceOf(com.supplyflow.common.exception.StockConflict.class);
        jdbc.update("UPDATE users SET role='ADMIN' WHERE id=?",f.user);
        call("GET","inventory-balances",f.token,null,403);
    }

    @Test void emptyDraftAndOverflowNeverPost() throws Exception {
        var f=fixture();
        String doc="stock-documents/"+call("POST","stock-documents",f.token,
            Map.of("warehouseId",f.warehouse,"direction","IN","items",List.of()),201).get("id").asString();
        post(f,doc,422);
        var edit=Map.of("warehouseId",f.warehouse,"version",0,"items",List.of(line(f.sku,9007199254740991L)));
        call("PUT",doc,f.token,edit,200);
        call("POST",doc+"/postings",f.token,Map.of("version",1),201);
        post(f,draft(f,"IN",1),422);
        assertThat(balance(f)).isEqualTo(9007199254740991L);
        call("GET","stock-movements?from=2026-01-01T00:00:00Z&to=2025-01-01T00:00:00Z",f.token,null,400);
        call("GET","stock-documents?size=101",f.token,null,400);
        call("POST","inventory-balances",f.token,Map.of(),405);
        call("DELETE","stock-movements",f.token,null,405);
    }

    @Test void secondInboundMovementFailureRollsBackAndCanRetry() throws Exception {
        var f=fixture();
        var second=fixture();
        jdbc.update("UPDATE users SET role='MANAGER' WHERE id=?",f.user);
        var draft=call("POST","stock-documents",f.token,Map.of("warehouseId",f.warehouse,"direction","IN",
            "items",List.of(line(f.sku,3),line(second.sku,7))),201);
        String path="stock-documents/"+draft.get("id").asString();
        UUID last=UUID.fromString(draft.get("items").get(1).get("id").asString());
        try(var conn=DriverManager.getConnection(POSTGRES.getJdbcUrl(),MIGRATION_USER,MIGRATION_PASSWORD);
            var statement=conn.createStatement()){
            statement.execute("ALTER TABLE stock_movements ADD CONSTRAINT reject_second_test CHECK (stock_document_item_id <> '"+last+"')");
            try {
                post(f,path,500);
                assertThat(call("GET",path,f.token,null,200).get("status").asString()).isEqualTo("DRAFT");
                for(String resource:List.of("stock-movements","inventory-balances"))
                    assertThat(call("GET",resource,f.token,null,200).get("totalElements").asInt()).isZero();
                try(var rows=statement.executeQuery("SELECT count(*) FROM audit_logs WHERE warehouse_id='"+f.warehouse+"'")){
                    assertThat(rows.next()).isTrue();
                    assertThat(rows.getInt(1)).isZero();
                }
            } finally {
                statement.execute("ALTER TABLE stock_movements DROP CONSTRAINT reject_second_test");
            }
        }
        post(f,path,201);
        var page=call("GET","inventory-balances?size=1&page=1",f.token,null,200);
        assertThat(page.get("totalElements").asInt()).isEqualTo(2);
        assertThat(page.get("items").size()).isOne();
        var posted=call("GET",path,f.token,null,200).get("postedAt").asString();
        assertThat(call("GET","stock-movements?from="+posted,f.token,null,200).get("totalElements").asInt()).isEqualTo(2);
        assertThat(call("GET","stock-movements?to="+posted,f.token,null,200).get("totalElements").asInt()).isZero();
    }
    @Test void purchaseReceiptIsAtomicAndUnique() throws Exception {
        var admin=fixture();
        var maker=fixture();
        var reviewer=fixture();
        var receiver=fixture();
        jdbc.update("UPDATE users SET role='ADMIN' WHERE id=?",admin.user);
        jdbc.update("UPDATE users SET role='MANAGER' WHERE id IN (?,?)",maker.user,reviewer.user);
        jdbc.update("INSERT INTO user_warehouses VALUES(?,?)",reviewer.user,maker.warehouse);
        String supplier=call("POST","suppliers",admin.token,Map.of("name","Vendor"),201).get("id").asString();
        call("PUT","suppliers/"+supplier,admin.token,Map.of("name","Vendor II","version",0),200);
        call("GET","suppliers",maker.token,null,200);
        call("POST","suppliers",maker.token,Map.of("name","Denied"),403);
        call("GET","suppliers",receiver.token,null,403);
        var body=Map.of("warehouseId",maker.warehouse,"supplierId",supplier,"items",List.of(line(maker.sku,2),line(receiver.sku,3)));
        call("POST","purchase-orders",maker.token,Map.of("warehouseId",maker.warehouse,"supplierId",supplier,
            "items",List.of(line(maker.sku,1),line(maker.sku,2))),422);
        String id=call("POST","purchase-orders",maker.token,body,201).get("id").asString();
        String path="purchase-orders/"+id;
        var edit=new HashMap<String,Object>(body);
        edit.put("version",0);
        call("PUT",path,maker.token,edit,200);
        call("PUT",path,maker.token,edit,409);
        call("POST",path+"/approvals",reviewer.token,Map.of("version",1),409);
        call("POST",path+"/submissions",maker.token,Map.of("version",1),201);
        call("POST",path+"/approvals",maker.token,Map.of("version",2),403);
        var outside=fixture();
        jdbc.update("UPDATE users SET role='MANAGER' WHERE id=?",outside.user);
        call("POST",path+"/approvals",outside.token,Map.of("version",2),403);
        var approved=call("POST",path+"/approvals",reviewer.token,Map.of("version",2),201);
        assertThat(balance(maker)).isZero();
        var rows=new ArrayList<Map<String,Object>>();
        for(var item:approved.get("items")) rows.add(Map.of("purchaseOrderItemId",item.get("id").asString(),"quantity",item.get("quantity").asInt()));
        var receipt=Map.of("version",3,"items",rows);
        String url=path+"/receipts";
        call("POST",url,receiver.token,receipt,403);
        jdbc.update("INSERT INTO user_warehouses VALUES(?,?)",receiver.user,maker.warehouse);
        assertThat(call("GET",path,receiver.token,null,200).has("supplierId")).isFalse();
        call("GET","purchase-orders?status=DRAFT",receiver.token,null,403);
        call("POST",url,receiver.token,Map.of("version",3,"items",List.of(rows.getFirst())),422);
        try(var c=DriverManager.getConnection(POSTGRES.getJdbcUrl(),MIGRATION_USER,MIGRATION_PASSWORD);
            var statement=c.createStatement()){
            statement.execute("ALTER TABLE stock_movements ADD CONSTRAINT reject_po_test CHECK (quantity <> "+rows.getLast().get("quantity")+") NOT VALID");
            try {
                call("POST",url,receiver.token,receipt,500);
                assertThat(balance(maker)).isZero();
                assertThat(call("GET","stock-documents?purchaseOrderId="+id,maker.token,null,200).get("totalElements").asInt()).isZero();
            } finally { statement.execute("ALTER TABLE stock_movements DROP CONSTRAINT reject_po_test"); }
        }
        var gate=new java.util.concurrent.CyclicBarrier(2);
        try(var pool=java.util.concurrent.Executors.newFixedThreadPool(2)){
            var futures=new ArrayList<java.util.concurrent.Future<Integer>>();
            for(String token:List.of(receiver.token,reviewer.token)) futures.add(pool.submit(()->{
                gate.await(10,java.util.concurrent.TimeUnit.SECONDS);
                return mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post("/api/v1/"+url)
                    .header("Authorization",token).contentType("application/json").content(json.writeValueAsBytes(receipt)))
                    .andReturn().getResponse().getStatus();
            }));
            assertThat(List.of(futures.getFirst().get(),futures.getLast().get())).containsExactlyInAnyOrder(201,409);
        }
        call("POST",url,receiver.token,receipt,409);
        call("GET",path,receiver.token,null,403);
        assertThat(call("GET",path,maker.token,null,200).get("status").asString()).isEqualTo("RECEIVED");
        assertThat(balance(maker)).isEqualTo(2);
        var docs=call("GET","stock-documents?purchaseOrderId="+id,receiver.token,null,200);
        assertThat(docs.get("totalElements").asInt()).isOne();
        assertThat(docs.get("items").get(0).get("purchaseOrderId").asString()).isEqualTo(id);
        assertThat(call("GET","stock-movements",maker.token,null,200).get("totalElements").asInt()).isEqualTo(2);
        try(var conn=DriverManager.getConnection(POSTGRES.getJdbcUrl(),MIGRATION_USER,MIGRATION_PASSWORD);
            var q=conn.prepareStatement("SELECT action,count(*) FROM audit_logs WHERE warehouse_id=? GROUP BY action")){
            q.setObject(1,maker.warehouse);
            var actions=new HashMap<String,Integer>();
            try(var events=q.executeQuery()){
                while(events.next()) actions.put(events.getString(1),events.getInt(2));
            }
            assertThat(actions).isEqualTo(Map.of("PO_SUBMITTED",1,"PO_APPROVED",1,"PO_RECEIVED",1,"STOCK_POSTED",1));
        }
        call("DELETE","suppliers/"+supplier,admin.token,null,405);
    }
    @Test void dashboardCountsOnlyAssignedLowStockAndPostedHeaders() throws Exception {
        var a=fixture();
        var b=fixture();
        var third=fixture();
        for (var site : List.of(a,b)) {
            var items=new java.util.ArrayList<>(List.of(line(a.sku,10),line(b.sku,20)));
            if (site==b) items.add(line(third.sku,30));
            var doc=call("POST","stock-documents",site.token,Map.of("warehouseId",site.warehouse,
                "direction","IN","items",items),201);
            post(site,"stock-documents/"+doc.get("id").asString(),201);
        }
        draft(a,"IN",7);
        try (var c=DriverManager.getConnection(POSTGRES.getJdbcUrl(),MIGRATION_USER,MIGRATION_PASSWORD);
             var q=c.prepareStatement("UPDATE inventory_balances SET minimum_stock=31 WHERE warehouse_id=?")) {
            for (var site : List.of(a,b)) {
                q.setObject(1,site.warehouse);
                assertThat(q.executeUpdate()).isEqualTo(site==a ? 2 : 3);
            }
        }
        jdbc.update("UPDATE users SET role='MANAGER' WHERE id=?",a.user);
        var data=call("GET","dashboards?from=2000-01-01T00:00:00Z&to=2100-01-01T00:00:00Z",a.token,null,200);
        assertThat(data.get("counts").get("lowStockSkuCount").asInt()).isEqualTo(2);
        assertThat(data.get("alerts").size()).isEqualTo(2);
        assertThat(data.get("warehouses").get(0).get("postedDocumentCount").asInt()).isOne();
        post(a,draft(a,"OUT",10),201);
        var after=call("GET","dashboards",a.token,null,200);
        assertThat(after.get("counts").get("outOfStockSkuCount").asInt()).isOne();
        assertThat(after.get("alerts").get(0).get("qty").asInt()).isZero();
    }

    @Test void dashboardScopesDatesUnitsAndDetails() throws Exception {
        var f=fixture();
        var outside=fixture();
        var admin=fixture();
        call("GET","dashboards",null,null,401);
        call("GET","dashboards",f.token,null,403);
        post(outside,draft(outside,"IN",91),201);
        jdbc.update("UPDATE users SET role='MANAGER' WHERE id=?",f.user);
        jdbc.update("UPDATE users SET role='ADMIN' WHERE id=?",admin.user);
        call("GET","dashboards?warehouseId="+outside.warehouse,f.token,null,403);
        call("GET","dashboards?from=2026-01-02T00:00:00Z&to=2026-01-01T00:00:00Z",f.token,null,400);
        draft(f,"IN",7);
        var empty=call("GET","dashboards",f.token,null,200);
        assertThat(empty.get("trend").size()).isZero();
        assertThat(empty.get("warehouseCount").asInt()).isOne();
        assertThat(empty.get("warehouses").get(0).get("postedDocumentCount").asInt()).isZero();
        jdbc.update("UPDATE skus SET unit='kg' WHERE id=?",admin.sku);
        var created=call("POST","stock-documents",f.token,Map.of("warehouseId",f.warehouse,"direction","IN",
            "items",List.of(line(f.sku,100),line(admin.sku,2))),201);
        String path="stock-documents/"+created.get("id").asString();
        post(f,path,201);
        String start=call("GET",path,f.token,null,200).get("postedAt").asString();
        post(f,draft(f,"IN",50),201);
        post(f,draft(f,"OUT",30),201);
        try(var c=DriverManager.getConnection(POSTGRES.getJdbcUrl(),MIGRATION_USER,MIGRATION_PASSWORD);
            var q=c.prepareStatement("UPDATE inventory_balances SET minimum_stock=121 WHERE warehouse_id=? AND sku_id=?")){
            q.setObject(1,f.warehouse);
            q.setObject(2,f.sku);
            q.executeUpdate();
        }
        var data=call("GET","dashboards?from="+start,f.token,null,200);
        assertThat(data.get("counts").get("skuCount").asInt()).isEqualTo(2);
        assertThat(data.get("counts").get("productCount").asInt()).isEqualTo(2);
        assertThat(data.get("counts").get("lowStockSkuCount").asInt()).isOne();
        assertThat(data.get("inventory").size()).isEqualTo(2);
        assertThat(data.get("inventory").get(0).get("quantity").asString()).isEqualTo("120");
        assertThat(data.get("alerts").size()).isOne();
        assertThat(data.get("recent").size()).isEqualTo(4);
        assertThat(data.get("topProducts").get(0).get("movementCount").asInt()).isEqualTo(3);
        assertThat(data.get("warehouses").get(0).get("postedDocumentCount").asInt()).isEqualTo(3);
        var before=call("GET","dashboards?to="+start,f.token,null,200);
        assertThat(before.get("trend").size()).isZero();
        assertThat(before.get("recent").size()).isZero();
        assertThat(before.get("alerts").size()).isOne();
        var overview=call("GET","dashboards?warehouseId="+f.warehouse,admin.token,null,200);
        assertThat(overview.get("recent").size()).isZero();
        assertThat(overview.get("alerts").size()).isZero();
        assertThat(overview.get("counts")).isEqualTo(data.get("counts"));
        jdbc.update("DELETE FROM user_warehouses WHERE user_id=?",f.user);
        assertThat(call("GET","dashboards",f.token,null,200).get("warehouseCount").asInt()).isZero();
        call("GET","dashboards?warehouseId="+f.warehouse,f.token,null,403);
    }
}
