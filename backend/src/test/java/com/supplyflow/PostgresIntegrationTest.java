package com.supplyflow;

import java.sql.DriverManager;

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
@AutoConfigureMockMvc
class PostgresIntegrationTest {

    private static final String RUNTIME_USER = "supplyflow_runtime";
    private static final String MIGRATION_USER = "supplyflow_migrator";
    private static final String RUNTIME_PASSWORD = "test-runtime-password";
    private static final String MIGRATION_PASSWORD = "test-migration-password";

    @Container
    static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:17-alpine")
        .withEnv("POSTGRES_RUNTIME_PASSWORD", RUNTIME_PASSWORD)
        .withEnv("POSTGRES_MIGRATION_PASSWORD", MIGRATION_PASSWORD)
        .withCopyFileToContainer(
            MountableFile.forClasspathResource("10-provision-roles.sql"),
            "/docker-entrypoint-initdb.d/10-provision-roles.sql"
        );

    @DynamicPropertySource
    static void databaseProperties(DynamicPropertyRegistry registry) {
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
             var rows = statement.executeQuery("SELECT success FROM flyway_schema_history WHERE version = '1'")) {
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
        mvc.perform(get("/v3/api-docs")).andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/products")).andExpect(status().isForbidden());
    }
}
