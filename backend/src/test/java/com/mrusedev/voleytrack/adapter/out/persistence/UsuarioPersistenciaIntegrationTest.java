package com.mrusedev.voleytrack.adapter.out.persistence;

import com.mrusedev.voleytrack.application.port.out.UsuarioRepositoryPort;
import com.mrusedev.voleytrack.domain.Admin;
import com.mrusedev.voleytrack.domain.Password;
import com.mrusedev.voleytrack.domain.Planillero;
import com.mrusedev.voleytrack.domain.RolUsuario;
import com.mrusedev.voleytrack.domain.Usuario;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.jdbc.Sql;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@ActiveProfiles("test")
@Sql(scripts = "/schema.sql", executionPhase = Sql.ExecutionPhase.BEFORE_TEST_CLASS)
class UsuarioPersistenciaIntegrationTest {

    @Autowired
    private UsuarioRepositoryPort usuarioRepo;

    @Test
    void guardarYRecuperarAdminConVersionYFlag() {
        Usuario guardado = usuarioRepo.guardar(new Admin(null, "Ana", "Admin",
                "admin.f31@example.com", Password.desdeHash("hash-admin"), "30111222", 2, true));

        assertThat(guardado.getId()).isNotNull();

        Usuario encontrado = usuarioRepo.buscarPorEmail("admin.f31@example.com").orElseThrow();
        assertThat(encontrado).isInstanceOf(Admin.class);
        assertThat(encontrado.getRol()).isEqualTo(RolUsuario.ADMIN);
        assertThat(encontrado.getPassword().hash()).isEqualTo("hash-admin");
        assertThat(encontrado.getTokenVersion()).isEqualTo(2);
        assertThat(encontrado.isDebeCambiarPassword()).isTrue();
        assertThat(usuarioRepo.buscarPorId(encontrado.getId())).isPresent();
    }

    @Test
    void guardarYRecuperarPlanilleroConVersionFlagYTelefono() {
        Usuario guardado = usuarioRepo.guardar(new Planillero(null, "Leo", "Planillero",
                "planillero.f31@example.com", Password.desdeHash("hash-planillero"), "30111223", "1155550000", 3, true));

        assertThat(guardado.getId()).isNotNull();

        Usuario encontrado = usuarioRepo.buscarPorEmail("planillero.f31@example.com").orElseThrow();
        assertThat(encontrado).isInstanceOf(Planillero.class);
        assertThat(encontrado.getRol()).isEqualTo(RolUsuario.PLANILLERO);
        assertThat(((Planillero) encontrado).getTelefono()).isEqualTo("1155550000");
        assertThat(encontrado.getPassword().equals(Password.desdeHash("hash-planillero"))).isTrue();
        assertThat(encontrado.getTokenVersion()).isEqualTo(3);
        assertThat(encontrado.isDebeCambiarPassword()).isTrue();
    }

    @Test
    void valoresDefaultDeSesionSePersisten() {
        usuarioRepo.guardar(new Admin(null, "Beto", "Default",
                "admin.default.f31@example.com", Password.desdeHash("hash-default"), "30111224", 0, false));

        Usuario encontrado = usuarioRepo.buscarPorEmail("admin.default.f31@example.com").orElseThrow();
        assertThat(encontrado.getTokenVersion()).isZero();
        assertThat(encontrado.isDebeCambiarPassword()).isFalse();
    }

    @Test
    void actualizarSesionYPasswordPersisteSinDuplicarFila() {
        Usuario guardado = usuarioRepo.guardar(new Planillero(null, "Carla", "Cambio",
                "planillero.cambio.f31@example.com", Password.desdeHash("hash-temporal"), "30111225", "1155550001", 0, true));
        Long id = guardado.getId();

        guardado.cerrarSesion();
        usuarioRepo.guardar(guardado);

        Usuario trasLogout = usuarioRepo.buscarPorId(id).orElseThrow();
        assertThat(trasLogout.getTokenVersion()).isEqualTo(1);
        assertThat(trasLogout.isDebeCambiarPassword()).isTrue();

        trasLogout.cambiarPassword(Password.desdeHash("hash-nuevo"));
        usuarioRepo.guardar(trasLogout);

        Usuario trasCambio = usuarioRepo.buscarPorId(id).orElseThrow();
        assertThat(trasCambio.getPassword().hash()).isEqualTo("hash-nuevo");
        assertThat(trasCambio.getTokenVersion()).isEqualTo(2);
        assertThat(trasCambio.isDebeCambiarPassword()).isFalse();

        long filas = usuarioRepo.buscarTodos().stream()
                .filter(u -> u.getEmail().equals("planillero.cambio.f31@example.com"))
                .count();
        assertThat(filas).isEqualTo(1);
    }
}
