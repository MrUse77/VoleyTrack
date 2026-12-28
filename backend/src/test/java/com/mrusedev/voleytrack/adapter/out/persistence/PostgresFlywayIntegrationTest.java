package com.mrusedev.voleytrack.adapter.out.persistence;

import static org.assertj.core.api.Assertions.assertThat;

import com.mrusedev.voleytrack.application.port.out.EquipoRepositoryPort;
import com.mrusedev.voleytrack.application.port.out.JugadorRepositoryPort;
import com.mrusedev.voleytrack.application.port.out.PlantelRepositoryPort;
import com.mrusedev.voleytrack.application.port.out.UsuarioRepositoryPort;
import com.mrusedev.voleytrack.domain.Admin;
import com.mrusedev.voleytrack.domain.Equipo;
import com.mrusedev.voleytrack.domain.Jugador;
import com.mrusedev.voleytrack.domain.MiembroPlantel;
import com.mrusedev.voleytrack.domain.Password;
import com.mrusedev.voleytrack.domain.Planillero;
import com.mrusedev.voleytrack.domain.Posicion;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

/**
 * F5-2 (deuda #5): fidelidad de tests contra PostgreSQL real. Arranca un contenedor
 * {@code postgres:16-alpine} (misma imagen que docker-compose.yml) y verifica que
 * Flyway aplica V1..V6, que el esquema final cumple las invariantes de V3/V5/V6 y
 * que los adaptadores de persistencia hacen roundtrip real contra PostgreSQL
 * (incluye {@code miembro_plantel.posicion}, que fallaba en Postgres antes de V6).
 */
@SpringBootTest
@ActiveProfiles("test")
@Testcontainers(disabledWithoutDocker = true)
class PostgresFlywayIntegrationTest {

  @Container
  static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16-alpine");

  @DynamicPropertySource
  static void postgresProps(DynamicPropertyRegistry registry) {
    // stringtype=unspecified es la configuración real de dev/prod (Spring Data JDBC
    // bindea los enums PostgreSQL como varchar; deuda #5). El test la ejercita tal cual.
    // getJdbcUrl() ya trae query params (p.ej. ?loggerLevel=OFF), así que se usa &.
    registry.add("spring.datasource.url",
        () -> POSTGRES.getJdbcUrl() + "&stringtype=unspecified");
    registry.add("spring.datasource.username", POSTGRES::getUsername);
    registry.add("spring.datasource.password", POSTGRES::getPassword);
    registry.add("spring.datasource.driver-class-name", () -> "org.postgresql.Driver");
    // Flyway real sobre PostgreSQL: nada de schema.sql de H2.
    registry.add("spring.flyway.enabled", () -> "true");
    registry.add("spring.sql.init.mode", () -> "never");
    // Sin bootstrap de admin en este contexto (email vacío lo deshabilita).
    registry.add("app.admin.email", () -> "");
    registry.add("app.admin.password", () -> "");
  }

  @Autowired JdbcTemplate jdbc;
  @Autowired EquipoRepositoryPort equipos;
  @Autowired JugadorRepositoryPort jugadores;
  @Autowired PlantelRepositoryPort plantel;
  @Autowired UsuarioRepositoryPort usuarios;

  // ── Flyway V1..V6 ──────────────────────────────────────────────────────────

  @Test
  void flywayAplicaV1aV6Exitosamente() {
    List<Map<String, Object>> historial = jdbc.queryForList(
        "SELECT version, success FROM flyway_schema_history ORDER BY version");

    assertThat(historial).hasSize(6);
    assertThat(historial)
        .extracting(h -> (String) h.get("version"))
        .containsExactly("1", "2", "3", "4", "5", "6");
    assertThat(historial)
        .extracting(h -> (Boolean) h.get("success"))
        .containsOnly(true);
  }

  // ── Invariantes de esquema (V3/V5/V6) vía information_schema ───────────────

  @Test
  void esquemaFinalCumpleInvariantesDeV3V5YV6() {
    // V6: el dorsal y la posición pertenecen a miembro_plantel, no a jugadores.
    assertThat(columna("miembro_plantel", "posicion"))
        .as("miembro_plantel.posicion debe existir y ser NOT NULL (V6)")
        .isEqualTo("NO");
    assertThat(columna("miembro_plantel", "dorsal"))
        .as("miembro_plantel.dorsal debe ser NOT NULL (V3)")
        .isEqualTo("NO");
    assertThat(Optional.ofNullable(columna("jugadores", "posicion")))
        .as("jugadores.posicion debe estar ausente (V6)")
        .isEmpty();
    assertThat(Optional.ofNullable(columna("jugadores", "dorsal")))
        .as("jugadores.dorsal debe estar ausente (V3)")
        .isEmpty();

    // V5: autenticación.
    assertThat(columna("usuarios", "token_version"))
        .as("usuarios.token_version debe existir y ser NOT NULL (V5)")
        .isEqualTo("NO");
    assertThat(columna("usuarios", "debe_cambiar_password"))
        .as("usuarios.debe_cambiar_password debe existir y ser NOT NULL (V5)")
        .isEqualTo("NO");

    // V4: eventos por equipo.
    assertThat(Optional.ofNullable(columna("eventos", "equipo_id")))
        .as("eventos.equipo_id debe existir (V4)")
        .isPresent();
  }

  private String columna(String tabla, String columna) {
    List<String> nullable = jdbc.queryForList(
        "SELECT is_nullable FROM information_schema.columns "
            + "WHERE table_schema = 'public' AND table_name = ? AND column_name = ?",
        String.class, tabla, columna);
    return nullable.isEmpty() ? null : nullable.get(0);
  }

  // ── Roundtrip real de repositorios contra PostgreSQL ───────────────────────

  @Test
  void roundtripEquipoJugadorYPlantel() {
    Equipo equipo = equipos.guardar(new Equipo(
        UUID.randomUUID(), "PG Tigres " + UUID.randomUUID(), "Giménez"));
    Jugador jugador = jugadores.guardar(new Jugador(
        UUID.randomUUID(), "Juan", "Pérez", LocalDate.of(2000, 1, 1)));

    plantel.asignar(equipo.getId(), jugador.getId(), 7, Posicion.ARMADOR);

    List<MiembroPlantel> activos = plantel.listarActivosPorEquipo(equipo.getId());
    assertThat(activos).hasSize(1);
    assertThat(activos.get(0).jugador().getId()).isEqualTo(jugador.getId());
    assertThat(activos.get(0).dorsal()).isEqualTo(7);
    assertThat(activos.get(0).posicion()).isEqualTo(Posicion.ARMADOR);

    // Relectura por id de los dos agregados.
    assertThat(equipos.buscarPorId(equipo.getId()))
        .hasValueSatisfying(e -> assertThat(e.getNombreClub()).isEqualTo(equipo.getNombreClub()));
    assertThat(jugadores.buscarPorId(jugador.getId()))
        .hasValueSatisfying(j -> assertThat(j.getApellido()).isEqualTo("Pérez"));
  }

  @Test
  void roundtripUsuariosAdminYPlanillero() {
    Admin admin = (Admin) usuarios.guardar(new Admin(
        "Ana", "Admin", "pg-int-ana-" + UUID.randomUUID() + "@test.example",
        Password.desdeHash("$2a$10$hash-persistido-admin"), "30111222"));

    assertThat(admin.getId()).isNotNull();
    assertThat(usuarios.buscarPorId(admin.getId()))
        .hasValueSatisfying(u -> {
          assertThat(u.getEmail()).isEqualTo(admin.getEmail());
          assertThat(u.getRol()).isEqualTo(com.mrusedev.voleytrack.domain.RolUsuario.ADMIN);
          assertThat(u.getTokenVersion()).isZero();
          assertThat(u.isDebeCambiarPassword()).isFalse();
        });

    Planillero planillero = (Planillero) usuarios.guardar(new Planillero(
        "Leo", "Planillero", "pg-int-leo-" + UUID.randomUUID() + "@test.example",
        Password.desdeHash("$2a$10$hash-persistido-planillero"), "41122333", "2615551234"));
    assertThat(planillero.getId()).isNotNull();
    assertThat(usuarios.buscarPorId(planillero.getId()))
        .hasValueSatisfying(u -> {
          assertThat(u.getRol()).isEqualTo(com.mrusedev.voleytrack.domain.RolUsuario.PLANILLERO);
          assertThat(u.isDebeCambiarPassword()).as("clave temporal exige cambio").isTrue();
        });
    assertThat(usuarios.buscarPorEmail(planillero.getEmail())).isPresent();
  }

  @Test
  void emailsDeUsuariosSonUnicos() {
    String email = "pg-int-unico-" + UUID.randomUUID() + "@test.example";
    usuarios.guardar(new Admin(
        "Ana", "Uno", email, Password.desdeHash("$2a$10$hash-a"), "31111111"));

    org.assertj.core.api.Assertions.assertThatThrownBy(() -> usuarios.guardar(new Planillero(
            "Leo", "Dos", email, Password.desdeHash("$2a$10$hash-b"), "32222222", "2615554321")))
        .isInstanceOf(org.springframework.dao.DataIntegrityViolationException.class);
  }

  @Test
  void equipoExistePorNombreClub() {
    String nombreClub = "PG Club " + UUID.randomUUID();
    Equipo equipo = equipos.guardar(new Equipo(UUID.randomUUID(), nombreClub, "Entrenador"));
    assertThat(equipos.existePorNombreClub(nombreClub)).isTrue();
    assertThat(equipos.buscarPorIds(Set.of(equipo.getId()))).hasSize(1);
  }
}
