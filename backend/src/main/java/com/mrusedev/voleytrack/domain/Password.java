package com.mrusedev.voleytrack.domain;

public class Password {
    private final String value;

    private Password(String raw){
        if (raw == null || raw.isBlank()) {
            throw new IllegalArgumentException("La contraseña no puede estar vacía");
        }

        this.value = raw;
    }
    public static Password crear(String password, PasswordHasher hasher){
        if (password == null || password.isBlank() || password.length() < 8) {
            throw new IllegalArgumentException("La contraseña debe tener al menos 8 caracteres");
        }
        return new Password(hasher.hashear(password));
    }

    public static Password desdeHash(String hash){
        return new Password(hash);
    }

    public String hash(){
        return value;
    }

    public boolean verificar(String password, PasswordHasher hasher){
        return hasher.coincide(password, value);
    }

    @Override
    public String toString(){
        return "Password(***)";
    }

    @Override
    public boolean equals(Object otro) {
        if (this == otro) return true;
        if (!(otro instanceof Password password)) return false;
        return value.equals(password.value);
    }

    @Override
    public int hashCode() {
        return value.hashCode();
    }


}
