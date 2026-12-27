package com.mrusedev.voleytrack.domain;

public class Planillero extends Usuario {
    private String telefono;

    public Planillero(Long id, String nombre, String apellido, String email,
                 Password password, String dni, String telefono) {
        super(id, nombre, apellido, email, password, dni,0, RolUsuario.PLANILLERO, false);
        this.telefono = telefono;
    }
    public Planillero(Long id, String nombre, String apellido, String email,
                 Password password, String dni,String telefono,int tokenVersion ,boolean debeCambiarPassword) {
        super(id, nombre, apellido, email, password, dni,tokenVersion, RolUsuario.PLANILLERO, debeCambiarPassword);
        this.telefono = telefono;
    }

    public String getTelefono() { return telefono; }
}
