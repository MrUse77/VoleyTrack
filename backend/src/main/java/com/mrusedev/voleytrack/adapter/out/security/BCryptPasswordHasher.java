package com.mrusedev.voleytrack.adapter.out.security;

import com.mrusedev.voleytrack.domain.PasswordHasher;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

@Component
public class BCryptPasswordHasher implements PasswordHasher{

    private final PasswordEncoder encoder;
    public BCryptPasswordHasher(PasswordEncoder encoder){
        this.encoder = encoder;
    }

    @Override
    public String hashear(String passwordPlano) {
        return encoder.encode(passwordPlano);

    }

    @Override
    public boolean coincide(String passwordPlano, String passwordHash) {
        return encoder.matches(passwordPlano, passwordHash);
    }
}
