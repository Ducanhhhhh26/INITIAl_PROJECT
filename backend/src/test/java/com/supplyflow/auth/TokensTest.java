package com.supplyflow.auth;

import com.supplyflow.auth.service.Tokens;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.security.oauth2.jwt.JwtException;

import static org.assertj.core.api.Assertions.*;

class TokensTest {
    @Test
    void verifiesClaimsSignatureAndExpiry() throws Exception {
        var env = new MockEnvironment();
        env.setActiveProfiles("dev");
        var tokens = new Tokens("", "", "https://test.invalid", "sf", "key", 900, env);
        var user = UUID.randomUUID();
        var session = UUID.randomUUID();
        var now = Instant.now().truncatedTo(ChronoUnit.SECONDS);
        var encoded = tokens.issue(user, session, now, now.plusSeconds(900));
        var jwt = tokens.verifier().decode(encoded);
        assertThat(jwt.getSubject()).isEqualTo(user.toString());
        assertThat(jwt.getId()).isEqualTo(session.toString());
        assertThat(jwt.getAudience()).containsExactly("sf");
        assertThat(jwt.getClaimAsString("iss")).isEqualTo("https://test.invalid");
        assertThat(jwt.getHeaders().get("alg")).isEqualTo("RS256");
        assertThat(jwt.getIssuedAt()).isEqualTo(now);
        assertThat(jwt.getExpiresAt()).isEqualTo(now.plusSeconds(900));
        var expired = tokens.issue(user,session,now.minusSeconds(901),now.minusSeconds(1));
        assertThatThrownBy(() -> tokens.verifier().decode(expired)).isInstanceOf(JwtException.class);
        var other = new Tokens("", "", "https://test.invalid", "sf", "key", 900, env);
        assertThatThrownBy(() -> other.verifier().decode(encoded)).isInstanceOf(JwtException.class);
    }
}
