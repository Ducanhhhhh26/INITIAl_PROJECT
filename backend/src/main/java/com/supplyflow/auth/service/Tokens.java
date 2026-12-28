package com.supplyflow.auth.service;

import java.time.*;
import java.util.*;
import java.security.interfaces.*;
import java.nio.file.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.converter.RsaKeyConverters;
import org.springframework.security.oauth2.jose.jws.SignatureAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.stereotype.Component;
import com.nimbusds.jose.jwk.*;
import com.nimbusds.jose.jwk.source.ImmutableJWKSet;

@Component
public class Tokens implements SessionService.Issuer {
    private final JwtEncoder encoder;
    private final NimbusJwtDecoder decoder;
    private final String issuer, audience, kid;
    private final Duration ttl;

    public Tokens(@Value("${SF_PRIVATE_PEM:}") String secret, @Value("${SF_PUBLIC_PEM:}") String pub,
                  @Value("${SF_ISSUER:https://supplyflow.local}") String issuer, @Value("${SF_AUDIENCE:supplyflow}") String audience,
                  @Value("${SF_KID:sf-v1}") String kid, @Value("${SF_TTL_SECONDS:900}") long seconds, org.springframework.core.env.Environment env) throws Exception {
        if (issuer.isBlank() || audience.isBlank() || kid.isBlank() || seconds<1 || seconds>3600)
            throw new IllegalArgumentException("Invalid token configuration");
        this.issuer=issuer;
        this.audience=audience;
        this.kid=kid;
        this.ttl=Duration.ofSeconds(seconds);
        RSAPrivateKey priv;
        RSAPublicKey key;
        if(secret.isBlank() && pub.isBlank() && env.acceptsProfiles(org.springframework.core.env.Profiles.of("dev & !prod"))) {
            var generator=java.security.KeyPairGenerator.getInstance("RSA");
            generator.initialize(3072);
            var pair=generator.generateKeyPair();
            priv=(RSAPrivateKey)pair.getPrivate();
            key=(RSAPublicKey)pair.getPublic();
        } else {
            try(var a=Files.newInputStream(Path.of(secret)); var b=Files.newInputStream(Path.of(pub))) {
                priv=RsaKeyConverters.pkcs8().convert(a);
                key=RsaKeyConverters.x509().convert(b);
            }
        }
        if (!key.getModulus().equals(priv.getModulus()) || key.getModulus().bitLength()<2048)
            throw new IllegalArgumentException("Invalid signing keys");
        var jwk=new com.nimbusds.jose.jwk.RSAKey.Builder(key).privateKey(priv).keyID(kid).build();
        encoder=new NimbusJwtEncoder(new ImmutableJWKSet<>(new JWKSet(jwk)));
        decoder=NimbusJwtDecoder.withPublicKey(key).signatureAlgorithm(SignatureAlgorithm.RS256)
            .validateType(false).build();
        decoder.setJwtValidator(new JwtTimestampValidator(Duration.ZERO));
    }

    public Duration lifetime() { return ttl; }

    public String issue(UUID user,UUID session,Instant start,Instant end) {
        var headers=JwsHeader.with(SignatureAlgorithm.RS256).keyId(kid).type("at+jwt").build();
        var claims=JwtClaimsSet.builder().issuer(issuer).audience(List.of(audience))
            .subject(user.toString()).id(session.toString()).issuedAt(start).expiresAt(end).build();
        return encoder.encode(JwtEncoderParameters.from(headers,claims)).getTokenValue();
    }

    public JwtDecoder verifier() {
        return token -> {
            Jwt jwt=decoder.decode(token);
            try {
                if (!kid.equals(jwt.getHeaders().get("kid")) || !"at+jwt".equals(jwt.getHeaders().get("typ"))
                    || !issuer.equals(jwt.getClaimAsString("iss")) || !jwt.getAudience().contains(audience)
                    || jwt.getIssuedAt().isAfter(Instant.now()) || !jwt.getExpiresAt().isAfter(Instant.now())
                    || !jwt.getExpiresAt().equals(jwt.getIssuedAt().plus(ttl))
                    || !UUID.fromString(jwt.getSubject()).toString().equals(jwt.getSubject())
                    || !UUID.fromString(jwt.getId()).toString().equals(jwt.getId()))
                    throw new IllegalArgumentException();
            } catch (RuntimeException ex) { throw new BadJwtException("Invalid session"); }
            return jwt;
        };
    }
}
