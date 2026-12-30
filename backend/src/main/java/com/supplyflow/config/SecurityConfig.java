package com.supplyflow.config;

import com.supplyflow.auth.service.*;
import java.util.*;
import org.springframework.context.annotation.*;
import org.springframework.core.env.*;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.*;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.oauth2.server.resource.InvalidBearerTokenException;

@Configuration(proxyBeanMethods=false)
class SecurityConfig {
    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http,Environment environment,
                                            Tokens tokens,SessionService sessions) {
        http.exceptionHandling(e->e.authenticationEntryPoint((request,response,exception)->response.setStatus(401)))
            .sessionManagement(m->m.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .csrf(c->c.ignoringRequestMatchers("/api/v1/**"))
            .formLogin(c->c.disable()).httpBasic(c->c.disable()).logout(c->c.disable())
            .oauth2ResourceServer(o->o.jwt(j->j.decoder(tokens.verifier()).jwtAuthenticationConverter(jwt->{
                var identity=sessions.resolve(UUID.fromString(jwt.getSubject()),UUID.fromString(jwt.getId()))
                    .orElseThrow(()->new InvalidBearerTokenException("Invalid session"));
                return UsernamePasswordAuthenticationToken.authenticated(identity,null,
                    List.of(new SimpleGrantedAuthority("ROLE_"+identity.actor().role().name())));
            })));
        http.authorizeHttpRequests(r->{
            r.dispatcherTypeMatchers(jakarta.servlet.DispatcherType.ERROR).permitAll();
            r.requestMatchers(HttpMethod.GET,"/actuator/health").permitAll();
            if(environment.acceptsProfiles(Profiles.of("dev & !prod")))
                r.requestMatchers(HttpMethod.GET,"/swagger-ui.html","/swagger-ui/**","/v3/api-docs","/v3/api-docs/**").permitAll();
            r.requestMatchers(HttpMethod.POST,"/api/v1/sessions").permitAll()
                .requestMatchers(HttpMethod.DELETE,"/api/v1/sessions/current").authenticated()
                .requestMatchers(HttpMethod.GET,"/api/v1/products","/api/v1/skus","/api/v1/warehouses","/api/v1/warehouses/*")
                    .hasAnyRole("ADMIN","MANAGER","STAFF")
                .requestMatchers(HttpMethod.GET,"/api/v1/dashboards","/api/v1/suppliers").hasAnyRole("ADMIN","MANAGER")
                .requestMatchers("/api/v1/suppliers/**").hasRole("ADMIN")
                .requestMatchers(HttpMethod.GET,"/api/v1/purchase-orders/**").hasAnyRole("MANAGER","STAFF")
                .requestMatchers(HttpMethod.POST,"/api/v1/purchase-orders/*/receipts").hasAnyRole("MANAGER","STAFF")
                .requestMatchers("/api/v1/purchase-orders/**").hasRole("MANAGER")
                .requestMatchers("/api/v1/inventory-balances","/api/v1/stock-documents/**","/api/v1/stock-movements")
                    .hasAnyRole("MANAGER","STAFF")
                .requestMatchers("/api/v1/users/**","/api/v1/products/**","/api/v1/skus/**","/api/v1/warehouses/**")
                    .hasRole("ADMIN")
                .anyRequest().denyAll();
        });
        return http.build();
    }
}
