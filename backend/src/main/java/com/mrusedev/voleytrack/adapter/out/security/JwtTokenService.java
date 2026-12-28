package com.mrusedev.voleytrack.adapter.out.security;

import com.auth0.jwt.JWT;
import com.auth0.jwt.JWTVerifier;
import com.auth0.jwt.algorithms.Algorithm;
import com.auth0.jwt.interfaces.DecodedJWT;
import com.mrusedev.voleytrack.application.port.out.TokenServicePort;
import com.mrusedev.voleytrack.domain.Usuario;
import java.time.Duration;
import java.time.Instant;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class JwtTokenService implements TokenServicePort {
    private final Algorithm algorithm;
    private final JWTVerifier verifier;
    private final long expirationMinutes;

    public JwtTokenService(@Value("${app.jwt.secret}") String secret, @Value("${app.jwt.expiration-minutes}") long expirationMinutes) {
        this.algorithm = Algorithm.HMAC256(secret);
        this.expirationMinutes = expirationMinutes;
        this.verifier = JWT.require(algorithm).build();
    }


    @Override
    public String generarToken(Usuario usuario) {
        Instant ahora = Instant.now();
        return JWT.create().withSubject(String.valueOf(usuario.getId())).withClaim("rol", usuario.getRol().name()).withClaim("ver", usuario.getTokenVersion()).withIssuedAt(ahora).withExpiresAt(ahora.plus(Duration.ofMinutes(expirationMinutes))).sign(algorithm);
    }

    @Override
    public TokenServicePort.TokenValidado validarToken(String token) {
        DecodedJWT jwt = verifier.verify(token);
        return new TokenValidado(Long.valueOf(jwt.getSubject()), jwt.getClaim("ver").asInt());
    }
}
