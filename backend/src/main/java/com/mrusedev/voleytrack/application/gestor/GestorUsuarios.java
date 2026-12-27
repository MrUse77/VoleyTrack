package com.mrusedev.voleytrack.application.gestor;

import com.mrusedev.voleytrack.application.dto.in.*;
import com.mrusedev.voleytrack.application.dto.out.*;
import com.mrusedev.voleytrack.application.exception.CredencialesInvalidasException;
import com.mrusedev.voleytrack.application.exception.RecursoNoEncontradoException;
import com.mrusedev.voleytrack.application.exception.ReglaDeNegocioException;
import com.mrusedev.voleytrack.application.port.in.GestorUsuariosPort;
import com.mrusedev.voleytrack.application.port.out.*;
import com.mrusedev.voleytrack.domain.*;
import org.springframework.stereotype.Service;

@Service
public class GestorUsuarios implements GestorUsuariosPort {
    private final UsuarioRepositoryPort usuarioRepo;
    private final PasswordHasher passwordHasher;
    private final TokenServicePort tokenService;

    public GestorUsuarios(UsuarioRepositoryPort usuarioRepo, PasswordHasher hasher, TokenServicePort tokenService) {
        this.usuarioRepo = usuarioRepo;
        this.passwordHasher = hasher;
        this.tokenService = tokenService;
    }


    @Override
    public SesionIniciadaDTO iniciarSesion(IniciarSesionDTO user) {
        Usuario usuario = usuarioRepo.buscarPorEmail(user.email()).orElseThrow(() -> new CredencialesInvalidasException("Credenciales incorrectas"));
        if (!usuario.getPassword().verificar(user.password(), passwordHasher)) {
            throw new CredencialesInvalidasException("Credenciales incorrectas");
        }
        String jwt = tokenService.generarToken(usuario);
        return new SesionIniciadaDTO(jwt, usuario.isDebeCambiarPassword());
    }

    @Override
    public void cambiarContraseña(Long usuarioId, CambiarContraseñaDTO datos) {
        Usuario usuario = usuarioRepo.buscarPorId(usuarioId)
            .orElseThrow(() -> new RecursoNoEncontradoException("Usuario no encontrado: " + usuarioId));

        if (!usuario.getPassword().verificar(datos.oldPassword(), passwordHasher)) {
            throw new ReglaDeNegocioException("La contraseña actual es incorrecta");
        }
        if (!datos.newPassword().equals(datos.newPassword2())) {
            throw new ReglaDeNegocioException("La contraseña nueva no coincide con la confirmación");
        }

        Password nueva = Password.crear(datos.newPassword(), passwordHasher);
        usuario.cambiarPassword(nueva);
        usuarioRepo.guardar(usuario);
    }

    @Override
    public PlanilleroCreadoDTO crearPlanillero(PlanilleroDTO user) {
        return null;
    }

    @Override
    public void cerrarSesion(Long usuarioId) {
        Usuario usuario = usuarioRepo.buscarPorId(usuarioId).orElseThrow(() -> new RecursoNoEncontradoException("Usuario no encontrado: " + usuarioId));
        usuario.cerrarSesion();
        usuarioRepo.guardar(usuario);
    }
}
