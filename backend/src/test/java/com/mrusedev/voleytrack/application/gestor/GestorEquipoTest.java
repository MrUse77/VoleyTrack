package com.mrusedev.voleytrack.application.gestor;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.mrusedev.voleytrack.application.dto.in.CrearEquipoDTO;
import com.mrusedev.voleytrack.application.dto.in.CrearJugadorDTO;
import com.mrusedev.voleytrack.application.dto.out.EquipoDTO;
import com.mrusedev.voleytrack.application.exception.ReglaDeNegocioException;
import com.mrusedev.voleytrack.application.port.out.EquipoRepositoryPort;
import com.mrusedev.voleytrack.application.port.out.JugadorRepositoryPort;
import com.mrusedev.voleytrack.application.port.out.PlantelRepositoryPort;
import com.mrusedev.voleytrack.domain.Equipo;
import com.mrusedev.voleytrack.domain.Jugador;
import java.time.LocalDate;
import java.util.List;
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

    private static CrearJugadorDTO jugador(String nombre, int dorsal) {
        return new CrearJugadorDTO(nombre, "Perez", LocalDate.of(2000, 1, 1), dorsal, "PUNTA_RECEPTOR");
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
        assertThat(equipo.getValue().getJugadores()).hasSize(2);

        verify(jugadorRepo, times(2)).guardar(any());
        verify(plantelRepo, times(2)).asignar(eq(creado.id()), any());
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
        verify(plantelRepo, never()).asignar(any(), any());
    }
}
