
package com.mrusedev.voleytrack.application.gestor;

import com.mrusedev.voleytrack.application.dto.in.*;
import com.mrusedev.voleytrack.application.dto.out.*;
import com.mrusedev.voleytrack.application.exception.ReglaDeNegocioException;
import com.mrusedev.voleytrack.application.port.in.GestorPlanilleroPort;
import com.mrusedev.voleytrack.application.port.out.*;
import com.mrusedev.voleytrack.domain.*;
import java.security.SecureRandom;
import org.springframework.stereotype.Service;

@Service
public class GestorPlanillero implements GestorPlanilleroPort {
    private final UsuarioRepositoryPort usuarioRepo;
    private final PasswordHasher passwordHasher;
    private final TokenServicePort tokenService;

    public GestorPlanillero(UsuarioRepositoryPort usuarioRepo, PasswordHasher hasher, TokenServicePort tokenService) {
        this.usuarioRepo = usuarioRepo;
        this.passwordHasher = hasher;
        this.tokenService = tokenService;
    }



    @Override
    public PlanilleroCreadoDTO crearPlanillero(PlanilleroDTO planillero) {
        if (usuarioRepo.buscarPorEmail(planillero.email()).isPresent()) {
            throw new ReglaDeNegocioException("El email ya está registrado: " + planillero.email());
        }
        String password = new PasswordGenerator().generar();
        Planillero p = new Planillero(planillero.nombre(), planillero.apellido(), planillero.email(),
                Password.crear(password, passwordHasher), planillero.dni(), planillero.telefono());
        Usuario guardado = usuarioRepo.guardar(p);
        return new PlanilleroCreadoDTO(guardado.getId(), guardado.getNombre(), guardado.getApellido(),
                guardado.getDni(), ((Planillero) guardado).getTelefono(), guardado.getEmail(), password);
    }
}
