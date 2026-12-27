package com.mrusedev.voleytrack.domain;

public interface PasswordHasher {
    String hashear(String passwordPlano);

    boolean coincide(String passwordPlano, String passwordHash);
}
