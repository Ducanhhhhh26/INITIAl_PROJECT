package com.supplyflow.config;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;

@Configuration(proxyBeanMethods = false)
@Profile("dev & !prod")
class OpenApiConfig {

    @Bean
    OpenAPI supplyFlowOpenApi() {
        return new OpenAPI().info(new Info()
            .title("SupplyFlow API")
            .description("Warehouse & Supply Chain Management System")
            .version("v1"));
    }
}
