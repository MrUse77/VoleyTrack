package com.mrusedev.voleytrack.application.gestor;

import java.security.SecureRandom;

public class PasswordGenerator {
    private static final String ALFABETO =
        "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
    private static final int LARGO = 12;
    private final SecureRandom random = new SecureRandom();

    public String generar() {
        StringBuilder sb = new StringBuilder(LARGO);
        for (int i = 0; i < LARGO; i++) {
            sb.append(ALFABETO.charAt(random.nextInt(ALFABETO.length())));
        }
        return sb.toString();
    }
}
