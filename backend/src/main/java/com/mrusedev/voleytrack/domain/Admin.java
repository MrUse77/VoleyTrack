package com.mrusedev.voleytrack.domain;

public class Admin extends Usuario {

    public Admin(Long id, String nombre, String apellido, String email,
                 Password password, String dni) {
        super(id, nombre, apellido, email, password, dni,0, RolUsuario.ADMIN, false);
    }
    public Admin(Long id, String nombre, String apellido, String email,
                 Password password, String dni,int tokenVersion ,boolean debeCambiarPassword) {
        super(id, nombre, apellido, email, password, dni,tokenVersion, RolUsuario.ADMIN, debeCambiarPassword);
    }

}
