package com.mrusedev.voleytrack.domain;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class UsuarioSesionTest {

    @Test
    void constructoresDeCreacionGeneranIdEInicianVersionEnCeroConPlanilleroObligadoACambiar() {
        Admin admin = new Admin("Ana", "Admin", "ana@example.com",
                Password.desdeHash("hash-admin"), "30111222");
        Planillero planillero = new Planillero("Leo", "Planillero", "leo@example.com",
                Password.desdeHash("hash-planillero"), "30111223", "1155550000");

        assertThat(admin.getId()).isNull();
        assertThat(admin.getTokenVersion()).isZero();
        assertThat(admin.isDebeCambiarPassword()).isFalse();
        assertThat(planillero.getId()).isNull();
        assertThat(planillero.getTokenVersion()).isZero();
        assertThat(planillero.isDebeCambiarPassword()).isTrue();
    }

    @Test
    void constructorCompletoDeAdminPreservaVersionYFlag() {
        Admin admin = new Admin(10L, "Ana", "Admin", "ana@example.com",
                Password.desdeHash("hash-admin"), "30111222", 3, true);

        assertThat(admin.getRol()).isEqualTo(RolUsuario.ADMIN);
        assertThat(admin.getTokenVersion()).isEqualTo(3);
        assertThat(admin.isDebeCambiarPassword()).isTrue();
        assertThat(admin.getPassword().equals(Password.desdeHash("hash-admin"))).isTrue();
    }

    @Test
    void constructorCompletoDePlanilleroPreservaVersionFlagYTelefono() {
        Planillero planillero = new Planillero(11L, "Leo", "Planillero", "leo@example.com",
                Password.desdeHash("hash-planillero"), "30111223", "1155550000", 2, true);

        assertThat(planillero.getRol()).isEqualTo(RolUsuario.PLANILLERO);
        assertThat(planillero.getTokenVersion()).isEqualTo(2);
        assertThat(planillero.isDebeCambiarPassword()).isTrue();
        assertThat(planillero.getTelefono()).isEqualTo("1155550000");
    }

    @Test
    void cerrarSesionIncrementaVersionYConservaFlagYPassword() {
        Planillero planillero = new Planillero(3L, "Leo", "Planillero", "leo@example.com",
                Password.desdeHash("hash-actual"), "30111224", "1155550001", 1, true);

        planillero.cerrarSesion();

        assertThat(planillero.getTokenVersion()).isEqualTo(2);
        assertThat(planillero.isDebeCambiarPassword()).isTrue();
        assertThat(planillero.getPassword().equals(Password.desdeHash("hash-actual"))).isTrue();

        planillero.cerrarSesion();

        assertThat(planillero.getTokenVersion()).isEqualTo(3);
    }

    @Test
    void cambiarPasswordReemplazaHashLimpiaFlagEIncrementaVersion() {
        Planillero planillero = new Planillero(4L, "Leo", "Planillero", "leo@example.com",
                Password.desdeHash("hash-temporal"), "30111225", "1155550002", 4, true);

        planillero.cambiarPassword(Password.desdeHash("hash-nuevo"));

        assertThat(planillero.getPassword().hash()).isEqualTo("hash-nuevo");
        assertThat(planillero.isDebeCambiarPassword()).isFalse();
        assertThat(planillero.getTokenVersion()).isEqualTo(5);
    }

    @Test
    void cambiarPasswordEnAdminTambienIncrementaVersion() {
        Admin admin = new Admin(5L, "Ana", "Admin", "ana@example.com",
                Password.desdeHash("hash-viejo"), "30111226", 7, false);

        admin.cambiarPassword(Password.desdeHash("hash-nuevo-admin"));

        assertThat(admin.getPassword().equals(Password.desdeHash("hash-nuevo-admin"))).isTrue();
        assertThat(admin.isDebeCambiarPassword()).isFalse();
        assertThat(admin.getTokenVersion()).isEqualTo(8);
    }
}
