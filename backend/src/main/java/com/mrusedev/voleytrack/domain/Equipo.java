package com.mrusedev.voleytrack.domain;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public class Equipo {
    private final UUID id;
    private String nombreClub;
    private String entrenador;
    private boolean activo;
    private final List<MiembroPlantel> miembros;

    public Equipo(UUID id, String nombreClub, String entrenador) {
        validarNombreClub(nombreClub);
        this.id = id;
        this.nombreClub = nombreClub;
        this.entrenador = entrenador;
        this.activo = true;
        this.miembros = new ArrayList<>();
    }

    public UUID getId() { return id; }

    public String getNombreClub() { return nombreClub; }

    public String getEntrenador() { return entrenador; }

    public boolean isActivo() { return activo; }

    public List<MiembroPlantel> getMiembros() {
        return Collections.unmodifiableList(miembros);
    }

    public List<MiembroPlantel> getMiembrosActivos() {
        return miembros.stream()
                .filter(m -> m.jugador().isActivo())
                .toList();
    }

    public List<Jugador> getJugadores() {
        return miembros.stream()
                .map(MiembroPlantel::jugador)
                .toList();
    }

    public List<Jugador> getJugadoresActivos() {
        return miembros.stream()
                .map(MiembroPlantel::jugador)
                .filter(Jugador::isActivo)
                .toList();
    }


    /**
     * Suma un jugador al plantel validando la regla del CU-11: un dorsal no se repite entre los
     * jugadores activos del equipo. Devuelve el motivo cuando no lo agrega.
     */
    public ResultadoAsignacion agregarJugador(Jugador jugador, int dorsal, Posicion posicion) {
        if (buscarMiembro(jugador).isPresent()) {
            return ResultadoAsignacion.YA_EN_EL_PLANTEL;
        }
        boolean dorsalTomado =
                miembros.stream()
                        .filter(m -> m.jugador().isActivo())
                        .anyMatch(m -> m.dorsal() == dorsal);
        if (dorsalTomado) {
            return ResultadoAsignacion.DORSAL_DUPLICADO;
        }
        miembros.add(new MiembroPlantel(jugador, dorsal, posicion));
        return ResultadoAsignacion.OK;
    }

    /** Rehidratación desde persistencia: agrega sin aplicar invariantes del alta. */
    public void rehidratarJugador(Jugador jugador, int dorsal, Posicion posicion) {
        if (buscarMiembro(jugador).isEmpty()) {
            miembros.add(new MiembroPlantel(jugador, dorsal, posicion));
        }
    }

    /** Actualiza dorsal y posición del jugador dentro de este equipo. */
    public ResultadoAsignacion actualizarMiembro(Jugador jugador, int dorsal, Posicion posicion) {
        MiembroPlantel actual = buscarMiembro(jugador)
                .orElseThrow(() -> new IllegalStateException(
                        "El jugador no pertenece al equipo: " + jugador.getId()));
        if (dorsal <= 0) {
            throw new IllegalArgumentException("El dorsal debe ser mayor a 0");
        }
        if (posicion == null) {
            throw new IllegalArgumentException("La posición del jugador es obligatoria");
        }
        boolean dorsalTomado =
                miembros.stream()
                        .filter(m -> !m.jugador().equals(jugador))
                        .filter(m -> m.jugador().isActivo())
                        .anyMatch(m -> m.dorsal() == dorsal);
        if (dorsalTomado) {
            return ResultadoAsignacion.DORSAL_DUPLICADO;
        }
        miembros.set(
                miembros.indexOf(actual), new MiembroPlantel(actual.jugador(), dorsal, posicion));
        return ResultadoAsignacion.OK;
    }

    /** Dorsal del jugador en este equipo. */
    public int dorsalDe(Jugador jugador) {
        return buscarMiembro(jugador)
                .map(MiembroPlantel::dorsal)
                .orElseThrow(() -> new IllegalStateException(
                        "El jugador no pertenece al equipo: " + jugador.getId()));
    }

    public boolean removerJugador(Jugador jugador) {

        return miembros.removeIf(m -> m.jugador().equals(jugador));
    }

    public void desactivar() {
        this.activo = false;
    }

    public void actualizarDatos(String nombreClub, String entrenador) {
        validarNombreClub(nombreClub);
        this.nombreClub = nombreClub;
        this.entrenador = entrenador;
    }

    private static void validarNombreClub(String nombreClub) {
        if (nombreClub == null || nombreClub.isBlank()) {
            throw new IllegalArgumentException("El nombre del club es obligatorio");
        }
    }

    private Optional<MiembroPlantel> buscarMiembro(Jugador jugador) {
        return miembros.stream()
                .filter(m -> m.jugador().equals(jugador))
                .findFirst();
    }


    /**
     * Identity by persisted id only. Domain entities survive rehydration as
     * fresh instances, so set/alignment lookups must not rely on object identity.
     */
    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof Equipo otro)) return false;
        return id != null && id.equals(otro.id);
    }

    @Override
    public int hashCode() {
        return id != null ? id.hashCode() : 0;
    }
}
