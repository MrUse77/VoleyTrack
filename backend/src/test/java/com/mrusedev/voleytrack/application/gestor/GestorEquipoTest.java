package com.mrusedev.voleytrack.application.gestor;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.mrusedev.voleytrack.application.dto.in.CrearEquipoDTO;
import com.mrusedev.voleytrack.application.dto.in.CrearJugadorEnEquipoDTO;
import com.mrusedev.voleytrack.application.dto.in.EditarEquipoDTO;
import com.mrusedev.voleytrack.application.dto.out.EquipoActivoDTO;
import com.mrusedev.voleytrack.application.dto.out.EquipoDTO;
import com.mrusedev.voleytrack.application.exception.RecursoNoEncontradoException;
import com.mrusedev.voleytrack.application.exception.ReglaDeNegocioException;
import com.mrusedev.voleytrack.application.port.out.EquipoRepositoryPort;
import com.mrusedev.voleytrack.application.port.out.JugadorRepositoryPort;
import com.mrusedev.voleytrack.application.port.out.PlantelRepositoryPort;
import com.mrusedev.voleytrack.domain.Equipo;
import com.mrusedev.voleytrack.domain.Jugador;
import com.mrusedev.voleytrack.domain.Posicion;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class GestorEquipoTest {

    @Mock private EquipoRepositoryPort equipoRepo;
    @Mock private JugadorRepositoryPort jugadorRepo;
    @Mock private PlantelRepositoryPort plantelRepo;

    @InjectMocks private GestorEquipo gestor;

    private static CrearJugadorEnEquipoDTO jugador(String nombre, int dorsal) {
        return new CrearJugadorEnEquipoDTO(
                nombre, "Perez", LocalDate.of(2000, 1, 1), "PUNTA_RECEPTOR", dorsal);
    }

    @Test
    void creaElEquipoConSusJugadoresYLasMembresias() {
        when(equipoRepo.existePorNombreClub("Club Local")).thenReturn(false);
        when(equipoRepo.guardar(any())).thenAnswer(inv -> inv.getArgument(0));
        when(jugadorRepo.guardar(any())).thenAnswer(inv -> inv.getArgument(0));

        EquipoDTO creado = gestor.crear(
                new CrearEquipoDTO("Club Local", "DT", List.of(jugador("Ana", 7), jugador("Beto", 9))));

        ArgumentCaptor<Equipo> equipo = ArgumentCaptor.forClass(Equipo.class);
        verify(equipoRepo).guardar(equipo.capture());
        assertThat(creado.nombreClub()).isEqualTo("Club Local");
        assertThat(creado.id()).isEqualTo(equipo.getValue().getId());
        assertThat(creado.activo()).isTrue();
        assertThat(equipo.getValue().getMiembros()).hasSize(2);

        verify(jugadorRepo, org.mockito.Mockito.times(2)).guardar(any());
        verify(plantelRepo).asignar(eq(creado.id()), any(), eq(7), eq(Posicion.PUNTA_RECEPTOR));
        verify(plantelRepo).asignar(eq(creado.id()), any(), eq(9), eq(Posicion.PUNTA_RECEPTOR));
    }

    @Test
    void rechazaUnNombreDeClubYaUsado() {
        when(equipoRepo.existePorNombreClub("Club Local")).thenReturn(true);

        assertThatThrownBy(() -> gestor.crear(new CrearEquipoDTO("Club Local", "DT", List.of())))
                .isInstanceOf(ReglaDeNegocioException.class)
                .hasMessage("Ya existe un equipo con ese nombre");
        verify(equipoRepo, never()).guardar(any());
        verify(jugadorRepo, never()).guardar(any());
    }

    @Test
    void unDorsalRepetidoEnLaRequestNoGuardaNada() {
        when(equipoRepo.existePorNombreClub("Club Local")).thenReturn(false);

        assertThatThrownBy(() ->
                        gestor.crear(
                                new CrearEquipoDTO(
                                        "Club Local",
                                        "DT",
                                        List.of(jugador("Ana", 7), jugador("Beto", 7)))))
                .isInstanceOf(ReglaDeNegocioException.class)
                .hasMessage("El dorsal 7 está repetido en el plantel del equipo");

        verify(equipoRepo, never()).guardar(any());
        verify(jugadorRepo, never()).guardar(any());
        verify(plantelRepo, never()).asignar(any(), any(), anyInt(), any());
    }

    @Test
    void unaPosicionDesconocidaNoGuardaNada() {
        when(equipoRepo.existePorNombreClub("Club Local")).thenReturn(false);

        assertThatThrownBy(() ->
                        gestor.crear(
                                new CrearEquipoDTO(
                                        "Club Local",
                                        "DT",
                                        List.of(new CrearJugadorEnEquipoDTO(
                                                "Ana", "Perez", LocalDate.of(2000, 1, 1), "VOLADOR", 7)))))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("Posición inválida: VOLADOR");

        verify(equipoRepo, never()).guardar(any());
        verify(jugadorRepo, never()).guardar(any());
        verify(plantelRepo, never()).asignar(any(), any(), anyInt(), any());
    }

    @Test
    void obtenerEquipoDevuelveElEquipoConSuEstado() {
        UUID id = UUID.randomUUID();
        Equipo equipo = new Equipo(id, "Club Local", "DT");
        when(equipoRepo.buscarPorId(id)).thenReturn(Optional.of(equipo));

        EquipoDTO encontrado = gestor.obtenerEquipo(id);

        assertThat(encontrado.id()).isEqualTo(id);
        assertThat(encontrado.nombreClub()).isEqualTo("Club Local");
        assertThat(encontrado.entrenador()).isEqualTo("DT");
        assertThat(encontrado.activo()).isTrue();
    }

    @Test
    void obtenerEquipoInexistenteLanzaRecursoNoEncontrado() {
        UUID id = UUID.randomUUID();
        when(equipoRepo.buscarPorId(id)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> gestor.obtenerEquipo(id))
                .isInstanceOf(RecursoNoEncontradoException.class)
                .hasMessage("Equipo no encontrado: " + id);
    }

    @Test
    void obtenerEquipoInactivoDevuelveElEquipoConActivoFalse() {
        UUID id = UUID.randomUUID();
        Equipo equipo = new Equipo(id, "Club Local", "DT");
        equipo.desactivar();
        when(equipoRepo.buscarPorId(id)).thenReturn(Optional.of(equipo));

        EquipoDTO encontrado = gestor.obtenerEquipo(id);

        assertThat(encontrado.id()).isEqualTo(id);
        assertThat(encontrado.activo()).isFalse();
    }

    @Test
    void obtenerEquiposDevuelveTodosLosEquiposConSuEstado() {
        UUID activoId = UUID.randomUUID();
        UUID inactivoId = UUID.randomUUID();
        Equipo activo = new Equipo(activoId, "Activo", "DT");
        Equipo inactivo = new Equipo(inactivoId, "Inactivo", "DT");
        inactivo.desactivar();
        when(equipoRepo.buscarTodos()).thenReturn(List.of(activo, inactivo));

        List<EquipoDTO> equipos = gestor.obtenerEquipos();

        assertThat(equipos).extracting(EquipoDTO::id).containsExactly(activoId, inactivoId);
        assertThat(equipos).extracting(EquipoDTO::activo).containsExactly(true, false);
    }

    @Test
    void obtenerEquiposSinEquiposDevuelveListaVacia() {
        when(equipoRepo.buscarTodos()).thenReturn(List.of());

        assertThat(gestor.obtenerEquipos()).isEmpty();
    }

    @Test
    void obtenerEquiposActivosDevuelveSoloLosActivos() {
        UUID activoId = UUID.randomUUID();
        UUID inactivoId = UUID.randomUUID();
        Equipo activo = new Equipo(activoId, "Activo", "DT");
        Equipo inactivo = new Equipo(inactivoId, "Inactivo", "DT");
        inactivo.desactivar();
        when(equipoRepo.buscarTodos()).thenReturn(List.of(activo, inactivo));

        List<EquipoActivoDTO> equipos = gestor.obtenerEquiposActivos();
        assertThat(equipos).extracting(EquipoActivoDTO::id).containsExactly(activoId);
    }

    @Test
    void obtenerEquiposActivosSinEquiposDevuelveListaVacia() {
        when(equipoRepo.buscarTodos()).thenReturn(List.of());

        assertThat(gestor.obtenerEquiposActivos()).isEmpty();
    }

    @Test
    void actualizarEquipoDevuelveElEquipoActualizado() {
        UUID id = UUID.randomUUID();
        Equipo equipo = new Equipo(id, "Club Local", "DT");
        when(equipoRepo.buscarPorId(id)).thenReturn(Optional.of(equipo));
        when(equipoRepo.guardar(any())).thenAnswer(inv -> inv.getArgument(0));

        EquipoDTO actualizado =
                gestor.actualizarEquipo(id, new EditarEquipoDTO("Club Nuevo", "DT Nuevo"));

        assertThat(actualizado.id()).isEqualTo(id);
        assertThat(actualizado.nombreClub()).isEqualTo("Club Nuevo");
        assertThat(actualizado.entrenador()).isEqualTo("DT Nuevo");
        assertThat(actualizado.activo()).isTrue();
        ArgumentCaptor<Equipo> captor = ArgumentCaptor.forClass(Equipo.class);
        verify(equipoRepo).guardar(captor.capture());
        assertThat(captor.getValue().getNombreClub()).isEqualTo("Club Nuevo");
        assertThat(captor.getValue().getEntrenador()).isEqualTo("DT Nuevo");
    }

    @Test
    void actualizarEquipoInexistenteLanzaRecursoNoEncontrado() {
        UUID id = UUID.randomUUID();
        when(equipoRepo.buscarPorId(id)).thenReturn(Optional.empty());

        assertThatThrownBy(
                        () -> gestor.actualizarEquipo(id, new EditarEquipoDTO("Club Nuevo", "DT")))
                .isInstanceOf(RecursoNoEncontradoException.class)
                .hasMessage("Equipo no encontrado: " + id);
        verify(equipoRepo, never()).guardar(any());
    }

    @Test
    void actualizarEquipoConNombreDeOtroEquipoLanzaReglaDeNegocio() {
        UUID id = UUID.randomUUID();
        Equipo equipo = new Equipo(id, "Club Local", "DT");
        when(equipoRepo.buscarPorId(id)).thenReturn(Optional.of(equipo));
        when(equipoRepo.existePorNombreClub("Club Nuevo")).thenReturn(true);

        assertThatThrownBy(
                        () -> gestor.actualizarEquipo(id, new EditarEquipoDTO("Club Nuevo", "DT")))
                .isInstanceOf(ReglaDeNegocioException.class)
                .hasMessage("Ya existe un equipo con ese nombre");
        verify(equipoRepo, never()).guardar(any());
    }

    @Test
    void actualizarEquipoConNombreInvalidoNoGuarda() {
        UUID id = UUID.randomUUID();
        Equipo equipo = new Equipo(id, "Club Local", "DT");
        when(equipoRepo.buscarPorId(id)).thenReturn(Optional.of(equipo));

        assertThatThrownBy(
                        () -> gestor.actualizarEquipo(id, new EditarEquipoDTO(" ", "DT")))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("El nombre del club es obligatorio");
        verify(equipoRepo, never()).guardar(any());
    }

    @Test
    void darDeBajaEquipoDesactivaYGuardaElEquipo() {
        UUID id = UUID.randomUUID();
        Equipo equipo = new Equipo(id, "Club Local", "DT");
        when(equipoRepo.buscarPorId(id)).thenReturn(Optional.of(equipo));

        gestor.darDeBajaEquipo(id);

        assertThat(equipo.isActivo()).isFalse();
        ArgumentCaptor<Equipo> captor = ArgumentCaptor.forClass(Equipo.class);
        verify(equipoRepo).guardar(captor.capture());
        assertThat(captor.getValue().isActivo()).isFalse();
    }

    @Test
    void darDeBajaEquipoInexistenteLanzaRecursoNoEncontrado() {
        UUID id = UUID.randomUUID();
        when(equipoRepo.buscarPorId(id)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> gestor.darDeBajaEquipo(id))
                .isInstanceOf(RecursoNoEncontradoException.class)
                .hasMessage("Equipo no encontrado: " + id);
        verify(equipoRepo, never()).guardar(any());
    }

    @Test
    void darDeBajaEquipoYaInactivoEsIdempotente() {
        UUID id = UUID.randomUUID();
        Equipo equipo = new Equipo(id, "Club Local", "DT");
        equipo.desactivar();
        when(equipoRepo.buscarPorId(id)).thenReturn(Optional.of(equipo));

        assertThatCode(() -> gestor.darDeBajaEquipo(id)).doesNotThrowAnyException();
        assertThat(equipo.isActivo()).isFalse();
    }
}
