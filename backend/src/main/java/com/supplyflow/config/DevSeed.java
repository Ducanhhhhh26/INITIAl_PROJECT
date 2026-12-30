package com.supplyflow.config;

import java.util.UUID;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.ApplicationArguments;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.transaction.annotation.Transactional;

@Component
@Profile("dev & !prod")
public class DevSeed implements ApplicationRunner {
    private final JdbcTemplate db;
    public DevSeed(JdbcTemplate db) {this.db=db;}

    @Override @Transactional
    public void run(ApplicationArguments args) {
        String password=System.getenv("SF_BOOTSTRAP_PASSWORD");
        if(password==null || password.isBlank()) return;
        if(password.length()<12 || password.getBytes(java.nio.charset.StandardCharsets.UTF_8).length>72)
            throw new IllegalArgumentException("SF_BOOTSTRAP_PASSWORD requires 12+ characters and at most 72 bytes");
        db.execute("SELECT pg_advisory_xact_lock(7362001)");
        if(Boolean.TRUE.equals(db.queryForObject("SELECT EXISTS(SELECT 1 FROM users)",Boolean.class))) return;
        db.update("INSERT INTO users(id,username,password_hash,role) VALUES(?,'admin',?,'ADMIN')",
            UUID.randomUUID(),new BCryptPasswordEncoder(12).encode(password));
        if(!"true".equalsIgnoreCase(System.getenv("SF_SEED_SAMPLE"))) return;
        if(Boolean.TRUE.equals(db.queryForObject("SELECT EXISTS(SELECT 1 FROM products) OR EXISTS(SELECT 1 FROM warehouses)",Boolean.class))) return;
        UUID[] warehouses = new UUID[3];
        for (int i=0; i<3; i++) {
            warehouses[i]=UUID.randomUUID();
            db.update("INSERT INTO warehouses(id,name,region_code) VALUES(?,?,?)", warehouses[i],
                java.util.List.of("Kho Hà Nội","Kho Đà Nẵng","Kho TP.HCM").get(i), java.util.List.of("HN","DN","HCM").get(i));
        }
        var encoder=new BCryptPasswordEncoder(12);
        String[] names={"manager1","manager2","staff1","staff2","staff3"};
        int[][] scopes={{0,1},{2},{0},{1,2},{}};
        for (int i=0; i<names.length; i++) {
            UUID user=UUID.randomUUID();
            db.update("INSERT INTO users(id,username,password_hash,role) VALUES(?,?,?,?)",
                user,names[i],encoder.encode(password),i<2?"MANAGER":"STAFF");
            for (int index:scopes[i])
                db.update("INSERT INTO user_warehouses VALUES(?,?)",user,warehouses[index]);
        }
        int serial=0;
        for (String name : java.util.List.of("Thùng carton","Băng keo","Túi giấy","Hộp nhựa",
                "Màng bọc","Dây đai","Nhãn dán","Khay nhựa","Túi khí","Giấy gói")) {
            UUID product=UUID.randomUUID();
            db.update("INSERT INTO products(id,name) VALUES(?,?)",product,name);
            for (String size : java.util.List.of("S","L")) {
                String barcode=String.format(java.util.Locale.ROOT,"%05d",++serial);
                db.update("INSERT INTO skus(id,product_id,code,unit,barcode) VALUES(?,?,?,?,?)",
                    UUID.randomUUID(),product,"SF-"+barcode+"-"+size,"Cái",barcode);
            }
        }
    }
}
