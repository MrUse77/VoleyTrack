package com.mrusedev.voleytrack.adapter.out.persistence.mapper;

import com.mrusedev.voleytrack.adapter.out.persistence.entity.PartidoEntity;
import com.mrusedev.voleytrack.domain.Equipo;
import com.mrusedev.voleytrack.domain.EstadoPartido;
import com.mrusedev.voleytrack.domain.Lado;
import com.mrusedev.voleytrack.domain.Partido;
import com.mrusedev.voleytrack.domain.TipoLado;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class PartidoMapperTest {

    private UUID id;
    private LocalDateTime fechaHora;
    private UUID equipoLocalId;
    private UUID equipoVisitanteId;
    private Equipo equipoLocal;
    private Equipo equipoVisitante;
    private PartidoEntity entity;

    @BeforeEach
    void setUp() {
        id = UUID.randomUUID();
        fechaHora = LocalDateTime.of(2026, 12, 26, 18, 30);
        equipoLocalId = UUID.randomUUID();
        equipoVisitanteId = UUID.randomUUID();
        equipoLocal = new Equipo(equipoLocalId, "Club A", "Entrenador A");
        equipoVisitante = new Equipo(equipoVisitanteId, "Club B", "Entrenador B");
        entity = new PartidoEntity(id, fechaHora, EstadoPartido.PROGRAMADO,
                5, equipoLocalId, equipoVisitanteId);
    }

    @Test
    void toDomainConEquipoLocalNuloLanzaIllegalStateExceptionConId() {
        assertThatThrownBy(() -> PartidoMapper.toDomain(entity, null, equipoVisitante))
                .isInstanceOf(IllegalStateException.class)
                .hasMessage("No se encontró el equipo local del partido: " + entity.getEquipoLocalId());
    }

    @Test
    void toDomainConEquipoVisitanteNuloLanzaIllegalStateExceptionConId() {
        assertThatThrownBy(() -> PartidoMapper.toDomain(entity, equipoLocal, null))
                .isInstanceOf(IllegalStateException.class)
                .hasMessage("No se encontró el equipo visitante del partido: " + entity.getEquipoVisitanteId());
    }

    @Test
    void toDomainMapeaEstadoFechaCantSetsYLados() {
        Partido partido = PartidoMapper.toDomain(entity, equipoLocal, equipoVisitante);

        assertThat(partido.getId()).isEqualTo(id);
        assertThat(partido.getFechaHora()).isEqualTo(fechaHora);
        assertThat(partido.getEstado()).isEqualTo(EstadoPartido.PROGRAMADO);
        assertThat(partido.getCantSets().getCantidad()).isEqualTo(5);

        assertThat(partido.getLados()).hasSize(2);
        Lado ladoLocal = partido.getLados().get(0);
        Lado ladoVisitante = partido.getLados().get(1);
        assertThat(ladoLocal.getTipo()).isEqualTo(TipoLado.LOCAL);
        assertThat(ladoLocal.getEquipo()).isEqualTo(equipoLocal);
        assertThat(ladoVisitante.getTipo()).isEqualTo(TipoLado.VISITANTE);
        assertThat(ladoVisitante.getEquipo()).isEqualTo(equipoVisitante);
    }
}
