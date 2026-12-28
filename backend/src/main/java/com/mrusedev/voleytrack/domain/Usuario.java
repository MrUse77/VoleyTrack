package com.mrusedev.voleytrack.domain;

public abstract class Usuario {
    private final Long id;
    private String nombre;
    private String apellido;
    private String email;
    private Password password;
    private String dni;
    private int tokenVersion;
    private boolean debeCambiarPassword = false;
    private final RolUsuario rol;

    protected Usuario(Long id, String nombre, String apellido, String email,
                      Password password, String dni, int tokenVersion, RolUsuario rol, boolean debeCambiarPassword) {
        this.id = id;
        this.nombre = nombre;
        this.apellido = apellido;
        this.email = email;
        this.password = password;
        this.dni = dni;
        this.tokenVersion = tokenVersion;
        this.rol = rol;
        this.debeCambiarPassword = debeCambiarPassword;
    }

    public Long getId() {
        return id;
    }

    public String getNombre() {
        return nombre;
    }

    public String getApellido() {
        return apellido;
    }

    public String getEmail() {
        return email;
    }

    public Password getPassword() {
        return password;
    }

    public void cambiarPassword(Password newPassword) {
        this.debeCambiarPassword = false;
        this.password = newPassword;
        this.tokenVersion++;
    }

    public String getDni() {
        return dni;
    }

    public RolUsuario getRol() {
        return rol;
    }

    public int getTokenVersion() {
        return tokenVersion;
    }

    public boolean isDebeCambiarPassword() {
        return debeCambiarPassword;
    }

    public void setNombre(String nombre) {
        this.nombre = nombre;
    }

    public void setApellido(String apellido) {
        this.apellido = apellido;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public void setPassword(Password password) {
        this.password = password;
    }

    public void setDni(String dni) {
        this.dni = dni;
    }

    public void setTokenVersion(int tokenVersion) {
        this.tokenVersion = tokenVersion;
    }

    public void setDebeCambiarPassword(boolean debeCambiarPassword) {
        this.debeCambiarPassword = debeCambiarPassword;
    }

    public void cerrarSesion() {
        tokenVersion++;
    }
}
