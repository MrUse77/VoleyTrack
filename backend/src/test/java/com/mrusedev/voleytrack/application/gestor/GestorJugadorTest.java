package com.mrusedev.voleytrack.application.gestor;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.mrusedev.voleytrack.application.dto.in.CrearJugadorDTO;
import com.mrusedev.voleytrack.application.dto.out.JugadorDTO;
import com.mrusedev.voleytrack.application.port.out.JugadorRepositoryPort;
import com.mrusedev.voleytrack.domain.Jugador;
import com.mrusedev.voleytrack.domain.Posicion;
import com.mrusedev.voleytrack.application.exception.RecursoNoEncontradoException;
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
class GestorJugadorTest {

    @Mock private JugadorRepositoryPort jugadorRepo;

    @InjectMocks private GestorJugador gestor;

    private static CrearJugadorDTO unPedido() {
        return new CrearJugadorDTO(
                "Ana", "Perez", LocalDate.of(2000, 1, 1), 7, "PUNTA_RECEPTOR");
    }

    @Test
    void creaElJugadorActivoYLoDevuelveConSuId() {
        when(jugadorRepo.guardar(any())).thenAnswer(inv -> inv.getArgument(0));

        JugadorDTO creado = gestor.crear(unPedido());

        ArgumentCaptor<Jugador> captor = ArgumentCaptor.forClass(Jugador.class);
        verify(jugadorRepo).guardar(captor.capture());
        Jugador persistido = captor.getValue();
        assertThat(persistido.getId()).isNotNull();
        assertThat(persistido.getNombre()).isEqualTo("Ana");
        assertThat(persistido.getApellido()).isEqualTo("Perez");
        assertThat(persistido.getFechaNacimiento()).isEqualTo(LocalDate.of(2000, 1, 1));
        assertThat(persistido.getDorsal()).isEqualTo(7);
        assertThat(persistido.getPosicion()).isEqualTo(Posicion.PUNTA_RECEPTOR);
        assertThat(persistido.isActivo()).isTrue();

        assertThat(creado.id()).isEqualTo(persistido.getId());
        assertThat(creado.nombre()).isEqualTo("Ana");
        assertThat(creado.posicion()).isEqualTo("PUNTA_RECEPTOR");
        assertThat(creado.activo()).isTrue();
    }

    @Test
    void siElDominioRechazaElJugadorNoSePersisteNada() {
        CrearJugadorDTO sinNombre =
                new CrearJugadorDTO("", "Perez", LocalDate.of(2000, 1, 1), 7, "PUNTA_RECEPTOR");

        assertThatThrownBy(() -> gestor.crear(sinNombre))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("El nombre del jugador es obligatorio");
        verify(jugadorRepo, never()).guardar(any());
    }

    @Test
    void obtenerJugadorDevuelveElJugadorConSuEstado() {
        UUID id = UUID.randomUUID();
        Jugador jugador = new Jugador(id, "Ana", "Perez", LocalDate.of(2000, 1, 1), 7, Posicion.PUNTA_RECEPTOR);
        when(jugadorRepo.buscarPorId(id)).thenReturn(Optional.of(jugador));

        JugadorDTO encontrado = gestor.obtenerJugador(id);

        assertThat(encontrado.id()).isEqualTo(id);
        assertThat(encontrado.apellido()).isEqualTo("Perez");
        assertThat(encontrado.fechaNacimiento()).isEqualTo("2000-01-01");
        assertThat(encontrado.activo()).isTrue();
    }

    @Test
    void obtenerJugadorInexistenteLanzaRecursoNoEncontrado() {
        UUID id = UUID.randomUUID();
        when(jugadorRepo.buscarPorId(id)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> gestor.obtenerJugador(id))
                .isInstanceOf(RecursoNoEncontradoException.class)
                .hasMessage("Jugador no encontrado: " + id);
    }

    @Test
    void unaPosicionDesconocidaSeRechazaSinPersistir() {
        CrearJugadorDTO invalido =
                new CrearJugadorDTO("Ana", "Perez", LocalDate.of(2000, 1, 1), 7, "VOLADOR");

        assertThatThrownBy(() -> gestor.crear(invalido))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("Posición inválida: VOLADOR");
        verify(jugadorRepo, never()).guardar(any());
    }

    @Test
    void obtenerJugadoresDevuelveTodosLosJugadoresConSuEstado() {
        UUID activoId = UUID.randomUUID();
        UUID inactivoId = UUID.randomUUID();
        Jugador activo = new Jugador(
                activoId, "Ana", "Perez", LocalDate.of(2000, 1, 1), 7, Posicion.PUNTA_RECEPTOR);
        Jugador inactivo = new Jugador(
                inactivoId, "Beto", "Gomez", LocalDate.of(2001, 2, 2), 9, Posicion.LIBERO);
        inactivo.desactivar();
        when(jugadorRepo.buscarTodos()).thenReturn(List.of(activo, inactivo));

        List<JugadorDTO> jugadores = gestor.obtenerJugadores();

        assertThat(jugadores).extracting(JugadorDTO::id).containsExactly(activoId, inactivoId);
        assertThat(jugadores).extracting(JugadorDTO::activo).containsExactly(true, false);
        JugadorDTO dto = jugadores.getFirst();
        assertThat(dto.nombre()).isEqualTo("Ana");
        assertThat(dto.apellido()).isEqualTo("Perez");
        assertThat(dto.fechaNacimiento()).isEqualTo("2000-01-01");
        assertThat(dto.dorsal()).isEqualTo(7);
        assertThat(dto.posicion()).isEqualTo("PUNTA_RECEPTOR");
    }

    @Test
    void obtenerJugadoresSinJugadoresDevuelveListaVacia() {
        when(jugadorRepo.buscarTodos()).thenReturn(List.of());

        assertThat(gestor.obtenerJugadores()).isEmpty();
    }
}
