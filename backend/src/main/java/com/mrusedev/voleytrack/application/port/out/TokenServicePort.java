package com.mrusedev.voleytrack.application.port.out;

import com.mrusedev.voleytrack.domain.Usuario;

public interface TokenServicePort {
    String generarToken(Usuario usuario);
    TokenValidado validarToken(String token);

    record TokenValidado(Long usuarioId, int tokenVersion) {}
}
