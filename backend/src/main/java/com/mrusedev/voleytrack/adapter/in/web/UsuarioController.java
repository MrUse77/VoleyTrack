package com.mrusedev.voleytrack.adapter.in.web;

import com.mrusedev.voleytrack.application.dto.in.CambiarContraseñaDTO;
import com.mrusedev.voleytrack.application.dto.in.IniciarSesionDTO;
import com.mrusedev.voleytrack.application.dto.in.PlanilleroDTO;
import com.mrusedev.voleytrack.application.dto.out.PlanilleroCreadoDTO;
import com.mrusedev.voleytrack.application.dto.out.SesionIniciadaDTO;
import com.mrusedev.voleytrack.application.gestor.GestorPlanillero;
import com.mrusedev.voleytrack.application.gestor.GestorUsuarios;
import com.mrusedev.voleytrack.application.port.in.GestorPlanilleroPort;
import com.mrusedev.voleytrack.application.port.in.GestorUsuariosPort;
import jakarta.validation.Valid;
import java.net.URI;
import org.springframework.http.HttpStatus;
import com.mrusedev.voleytrack.domain.Usuario;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/usuarios")
public class UsuarioController {
    private final GestorUsuariosPort gestor;
    private final GestorPlanilleroPort gestorPlanillero;

    public UsuarioController(GestorUsuariosPort gestor, GestorPlanilleroPort gestorPlanillero) {
        this.gestor = gestor;
        this.gestorPlanillero = gestorPlanillero;
    }

    @PostMapping("/login")
    public SesionIniciadaDTO login(@Valid @RequestBody IniciarSesionDTO datos) {
        return gestor.iniciarSesion(datos);
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(@AuthenticationPrincipal Usuario usuario) {
        gestor.cerrarSesion(usuario.getId());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/planilleros")
    public ResponseEntity<PlanilleroCreadoDTO> crearPlanillero(@Valid @RequestBody PlanilleroDTO pedido){
        PlanilleroCreadoDTO creado = gestorPlanillero.crearPlanillero(pedido);
        return ResponseEntity.created(URI.create("/api/usuarios/" + creado.id())).body(creado);
    }

    @PutMapping("/password")
    public ResponseEntity<Void> cambiarPassword(
        @AuthenticationPrincipal Usuario usuario,
        @Valid @RequestBody CambiarContraseñaDTO datos) {
        gestor.cambiarContraseña(usuario.getId(), datos);
        return ResponseEntity.noContent().build();
    }
}
