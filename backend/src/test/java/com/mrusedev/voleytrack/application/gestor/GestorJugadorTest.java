package com.mrusedev.voleytrack.application.gestor;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.mrusedev.voleytrack.application.dto.in.CrearJugadorDTO;
import com.mrusedev.voleytrack.application.dto.in.EditarJugadorDTO;
import com.mrusedev.voleytrack.application.dto.out.JugadorDTO;
import com.mrusedev.voleytrack.application.exception.RecursoNoEncontradoException;
import com.mrusedev.voleytrack.application.port.out.JugadorRepositoryPort;
import com.mrusedev.voleytrack.domain.Jugador;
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
        return new CrearJugadorDTO("Ana", "Perez", LocalDate.of(2000, 1, 1));
    }

    private static Jugador jugador(UUID id, String nombre) {
        return new Jugador(id, nombre, "Perez", LocalDate.of(2000, 1, 1));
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
        assertThat(persistido.isActivo()).isTrue();

        assertThat(creado.id()).isEqualTo(persistido.getId());
        assertThat(creado.nombre()).isEqualTo("Ana");
        assertThat(creado.activo()).isTrue();
    }

    @Test
    void siElDominioRechazaElJugadorNoSePersisteNada() {
        CrearJugadorDTO sinNombre =
                new CrearJugadorDTO("", "Perez", LocalDate.of(2000, 1, 1));

        assertThatThrownBy(() -> gestor.crear(sinNombre))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("El nombre del jugador es obligatorio");
        verify(jugadorRepo, never()).guardar(any());
    }

    @Test
    void obtenerJugadorDevuelveElJugadorConSuEstado() {
        UUID id = UUID.randomUUID();
        Jugador jugador = jugador(id, "Ana");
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
    void obtenerJugadoresDevuelveTodosLosJugadoresConSuEstado() {
        UUID activoId = UUID.randomUUID();
        UUID inactivoId = UUID.randomUUID();
        Jugador activo = jugador(activoId, "Ana");
        Jugador inactivo = jugador(inactivoId, "Beto");
        inactivo.desactivar();
        when(jugadorRepo.buscarTodos()).thenReturn(List.of(activo, inactivo));

        List<JugadorDTO> jugadores = gestor.obtenerJugadores();

        assertThat(jugadores).extracting(JugadorDTO::id).containsExactly(activoId, inactivoId);
        assertThat(jugadores).extracting(JugadorDTO::activo).containsExactly(true, false);
        JugadorDTO dto = jugadores.getFirst();
        assertThat(dto.nombre()).isEqualTo("Ana");
        assertThat(dto.apellido()).isEqualTo("Perez");
        assertThat(dto.fechaNacimiento()).isEqualTo("2000-01-01");
    }

    @Test
    void obtenerJugadoresSinJugadoresDevuelveListaVacia() {
        when(jugadorRepo.buscarTodos()).thenReturn(List.of());

        assertThat(gestor.obtenerJugadores()).isEmpty();
    }

    @Test
    void actualizarJugadorDevuelveElJugadorActualizado() {
        UUID id = UUID.randomUUID();
        Jugador jugador = jugador(id, "Ana");
        when(jugadorRepo.buscarPorId(id)).thenReturn(Optional.of(jugador));
        when(jugadorRepo.guardar(any())).thenAnswer(inv -> inv.getArgument(0));

        JugadorDTO actualizado = gestor.actualizarJugador(
                id, new EditarJugadorDTO("Ana María", "Gomez", LocalDate.of(2001, 2, 2)));

        assertThat(actualizado.id()).isEqualTo(id);
        assertThat(actualizado.nombre()).isEqualTo("Ana María");
        assertThat(actualizado.apellido()).isEqualTo("Gomez");
        assertThat(actualizado.fechaNacimiento()).isEqualTo("2001-02-02");
        assertThat(actualizado.activo()).isTrue();
        ArgumentCaptor<Jugador> captor = ArgumentCaptor.forClass(Jugador.class);
        verify(jugadorRepo).guardar(captor.capture());
        assertThat(captor.getValue().getApellido()).isEqualTo("Gomez");
    }

    @Test
    void actualizarJugadorInexistenteLanzaRecursoNoEncontrado() {
        UUID id = UUID.randomUUID();
        when(jugadorRepo.buscarPorId(id)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> gestor.actualizarJugador(
                        id, new EditarJugadorDTO("Ana", "Perez", LocalDate.of(2000, 1, 1))))
                .isInstanceOf(RecursoNoEncontradoException.class)
                .hasMessage("Jugador no encontrado: " + id);
        verify(jugadorRepo, never()).guardar(any());
    }

    @Test
    void actualizarJugadorConNombreVacioNoGuarda() {
        UUID id = UUID.randomUUID();
        Jugador jugador = jugador(id, "Ana");
        when(jugadorRepo.buscarPorId(id)).thenReturn(Optional.of(jugador));

        assertThatThrownBy(() -> gestor.actualizarJugador(
                        id, new EditarJugadorDTO(" ", "Perez", LocalDate.of(2000, 1, 1))))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("El nombre del jugador es obligatorio");
        verify(jugadorRepo, never()).guardar(any());
    }

    @Test
    void darDeBajaJugadorDesactivaYGuardaElJugador() {
        UUID id = UUID.randomUUID();
        Jugador jugador = jugador(id, "Ana");
        when(jugadorRepo.buscarPorId(id)).thenReturn(Optional.of(jugador));

        gestor.darDeBajaJugador(id);

        assertThat(jugador.isActivo()).isFalse();
        ArgumentCaptor<Jugador> captor = ArgumentCaptor.forClass(Jugador.class);
        verify(jugadorRepo).guardar(captor.capture());
        assertThat(captor.getValue().isActivo()).isFalse();
    }

    @Test
    void darDeBajaJugadorInexistenteLanzaRecursoNoEncontrado() {
        UUID id = UUID.randomUUID();
        when(jugadorRepo.buscarPorId(id)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> gestor.darDeBajaJugador(id))
                .isInstanceOf(RecursoNoEncontradoException.class)
                .hasMessage("Jugador no encontrado: " + id);
        verify(jugadorRepo, never()).guardar(any());
    }

    @Test
    void darDeBajaJugadorYaInactivoEsIdempotente() {
        UUID id = UUID.randomUUID();
        Jugador jugador = jugador(id, "Ana");
        jugador.desactivar();
        when(jugadorRepo.buscarPorId(id)).thenReturn(Optional.of(jugador));

        assertThatCode(() -> gestor.darDeBajaJugador(id)).doesNotThrowAnyException();
        assertThat(jugador.isActivo()).isFalse();
    }
}
