package com.mrusedev.voleytrack.adapter.in.web;

import com.mrusedev.voleytrack.application.dto.in.CrearPartidoDTO;
import com.mrusedev.voleytrack.application.dto.in.ConfirmacionPuntoDTO;
import com.mrusedev.voleytrack.application.dto.out.ConfirmacionDTO;
import com.mrusedev.voleytrack.application.dto.out.DatosInicioPartidoDTO;
import com.mrusedev.voleytrack.application.dto.out.EquiposDTO;
import com.mrusedev.voleytrack.application.dto.out.EstadisticasPartidoDTO;
import com.mrusedev.voleytrack.application.dto.out.PartidoDTO;
import com.mrusedev.voleytrack.application.dto.out.PizarraEnVivoDTO;
import com.mrusedev.voleytrack.application.port.in.GestorPartidoPort;
import com.mrusedev.voleytrack.application.port.in.GestorPizarraPort;
import jakarta.validation.Valid;
import java.net.URI;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/partidos")
public class PartidoController {

    private final GestorPartidoPort gestorPartidoPort;
    private final GestorPizarraPort gestorPizarraPort;

    public PartidoController(
        GestorPartidoPort gestorPartidoPort, GestorPizarraPort gestorPizarraPort) {
        this.gestorPartidoPort = gestorPartidoPort;
        this.gestorPizarraPort = gestorPizarraPort;
    }

    @GetMapping("/{partidoId}/inicio")
    public DatosInicioPartidoDTO cargarDatosInicio(@PathVariable UUID partidoId) {
        return gestorPartidoPort.cargarDatosInicio(partidoId);
    }

    @GetMapping("/{partidoId}/equipos")
    public EquiposDTO iniciarAnotacion(@PathVariable UUID partidoId) {
        return gestorPartidoPort.iniciarAnotacion(partidoId);
    }

    @PostMapping("/{partidoId}/confirmar-punto")
    public ConfirmacionDTO confirmarPunto(
        @PathVariable UUID partidoId, @Valid @RequestBody ConfirmacionPuntoDTO confirmacion) {
        return gestorPartidoPort.confirmarPunto(
            partidoId, confirmacion.equipoId(), confirmacion.jugadorId(), confirmacion.fundamento());
    }

    @PostMapping
    public ResponseEntity<PartidoDTO> crearPartido(@Valid @RequestBody CrearPartidoDTO partido) {
        PartidoDTO creado = gestorPartidoPort.crearPartido(partido);
        return ResponseEntity.created(URI.create("/api/partidos/" + creado.id())).body(creado);
    }

    @GetMapping("/{partidoId}/pizarra")
    public PizarraEnVivoDTO obtenerPizarra(@PathVariable UUID partidoId) {
        return gestorPizarraPort.obtenerPizarra(partidoId);
    }

    @GetMapping("/{partidoId}/estadisticas")
    public EstadisticasPartidoDTO obtenerEstadisticas(@PathVariable UUID partidoId) {
        return gestorPizarraPort.obtenerEstadisticas(partidoId);
    }

    @GetMapping
    public List<PartidoDTO> listarPartidos(@RequestParam(required = false) String estado,
                                           @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fecha) {
        return gestorPartidoPort.listarPartidos(estado, fecha);
    }

    @GetMapping("/{partidoId}")
    public PartidoDTO obtenerPartido(@PathVariable UUID partidoId) {
        return gestorPartidoPort.obtenerPartido(partidoId);
    }
}
