package com.mrusedev.voleytrack.adapter.in.bootstrap;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;

import com.mrusedev.voleytrack.application.port.out.UsuarioRepositoryPort;
import com.mrusedev.voleytrack.domain.Admin;
import com.mrusedev.voleytrack.domain.Password;
import com.mrusedev.voleytrack.domain.PasswordHasher;
import com.mrusedev.voleytrack.domain.RolUsuario;
import com.mrusedev.voleytrack.domain.Usuario;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;

/**
 * RED (F3-4): contrato del bootstrap del primer admin, probado sin Spring con un
 * repositorio en memoria y un hasher falso (`hash(<clave>)`).
 *
 * <p>Contrato de {@code AdminBootstrap} (adapter/in/bootstrap, {@code @Component}
 * que implementa {@code ApplicationRunner}):
 * constructor público
 * {@code (UsuarioRepositoryPort usuarioRepo, PasswordHasher passwordHasher,
 * @Value("${app.admin.email:}") String email, @Value("${app.admin.password:}") String password)}
 * y método público {@code void inicializar()}; {@code run(ApplicationArguments)}
 * delega en {@code inicializar()}.
 */
class AdminBootstrapTest {

    private static final String EMAIL_CONFIGURADO = "admin@test.local";
    private static final String CLAVE_CONFIGURADA = "ClaveAdmin123";

    // ── Happy path: sin ningún ADMIN crea el admin semilla ────────────────

    @Test
    void inicializarCreaAdminCuandoNoHayNingunAdmin() {
        RepositorioEnMemoria repo = new RepositorioEnMemoria();
        HasherFalso hasher = new HasherFalso();

        new AdminBootstrap(repo, hasher, EMAIL_CONFIGURADO, CLAVE_CONFIGURADA).inicializar();

        assertThat(repo.usuarios).hasSize(1);
        Usuario guardado = repo.usuarios.get(0);
        assertThat(guardado).isInstanceOf(Admin.class);
        assertThat(guardado.getRol()).isEqualTo(RolUsuario.ADMIN);
        assertThat(guardado.getNombre()).isEqualTo("Admin");
        assertThat(guardado.getApellido()).isEqualTo("VoleyTrack");
        assertThat(guardado.getEmail()).isEqualTo(EMAIL_CONFIGURADO);
        // El dominio guarda sólo el hash del hasher (nunca la clave en claro).
        assertThat(guardado.getPassword().hash()).isEqualTo("hash(" + CLAVE_CONFIGURADA + ")");
        assertThat(guardado.getPassword().verificar(CLAVE_CONFIGURADA, hasher)).isTrue();
        assertThat(guardado.getPassword().verificar("OtraClave999", hasher)).isFalse();
        assertThat(guardado.isDebeCambiarPassword()).isFalse();
        assertThat(guardado.getTokenVersion()).isZero();
        // id null: lo asigna la secuencia bigserial al insertar.
        assertThat(guardado.getId()).isNull();
    }

    // ── Idempotencia: si ya existe un ADMIN, no crea ni modifica nada ──────

    @Test
    void inicializarNoDuplicaNiModificaSiYaExisteAdmin() {
        RepositorioEnMemoria repo = new RepositorioEnMemoria();
        Admin existente = new Admin(7L, "Otro", "Admin", "otro@admin.local",
                Password.desdeHash("hash-viejo"), "12345678", 2, false);
        repo.usuarios.add(existente);

        // Email/clave configurados distintos al admin existente: igualmente no-op.
        new AdminBootstrap(repo, new HasherFalso(), EMAIL_CONFIGURADO, CLAVE_CONFIGURADA)
                .inicializar();

        assertThat(repo.usuarios).hasSize(1).containsExactly(existente);
        assertThat(existente.getEmail()).isEqualTo("otro@admin.local");
        assertThat(existente.getPassword().hash()).isEqualTo("hash-viejo");
        assertThat(existente.getTokenVersion()).isEqualTo(2);
        assertThat(existente.isDebeCambiarPassword()).isFalse();
        assertThat(existente.getId()).isEqualTo(7L);
    }

    // ── Sin email/clave configurados: no-op sin excepción ──────────────────

    @Test
    void inicializarNoHaceNadaSiFaltanEmailOPassword() {
        List<String[]> combos = List.of(
                new String[]{null, CLAVE_CONFIGURADA},
                new String[]{EMAIL_CONFIGURADO, null},
                new String[]{"", CLAVE_CONFIGURADA},
                new String[]{EMAIL_CONFIGURADO, ""},
                new String[]{"   ", CLAVE_CONFIGURADA},
                new String[]{EMAIL_CONFIGURADO, "   "},
                new String[]{null, null});

        for (String[] combo : combos) {
            RepositorioEnMemoria repo = new RepositorioEnMemoria();

            assertThatCode(() -> new AdminBootstrap(repo, new HasherFalso(),
                            combo[0], combo[1]).inicializar())
                    .as("combo email=%s password=%s", combo[0], combo[1])
                    .doesNotThrowAnyException();
            assertThat(repo.usuarios)
                    .as("combo email=%s password=%s", combo[0], combo[1])
                    .isEmpty();
        }
    }

    // ── Segunda ejecución: idempotente, no duplica ──────────────────────────

    @Test
    void inicializarDosVecesEsIdempotente() {
        RepositorioEnMemoria repo = new RepositorioEnMemoria();
        AdminBootstrap bootstrap = new AdminBootstrap(repo, new HasherFalso(),
                EMAIL_CONFIGURADO, CLAVE_CONFIGURADA);

        bootstrap.inicializar();
        assertThat(repo.usuarios).hasSize(1);
        Usuario guardado = repo.usuarios.get(0);

        bootstrap.inicializar();

        assertThat(repo.usuarios).hasSize(1).containsExactly(guardado);
        assertThat(guardado.getEmail()).isEqualTo(EMAIL_CONFIGURADO);
        assertThat(guardado.getPassword().hash()).isEqualTo("hash(" + CLAVE_CONFIGURADA + ")");
    }

    // ── Fakes ───────────────────────────────────────────────────────────────

    /** Hasher determinista de test: {@code hashear(x) = "hash(x)"}; coincide compara eso. */
    private static final class HasherFalso implements PasswordHasher {
        @Override
        public String hashear(String passwordPlano) {
            return "hash(" + passwordPlano + ")";
        }

        @Override
        public boolean coincide(String passwordPlano, String passwordHash) {
            return ("hash(" + passwordPlano + ")").equals(passwordHash);
        }
    }

    /** Repositorio en memoria: {@code guardar} agrega el usuario tal cual (sin asignar id). */
    private static final class RepositorioEnMemoria implements UsuarioRepositoryPort {
        final List<Usuario> usuarios = new ArrayList<>();

        @Override
        public Usuario guardar(Usuario usuario) {
            usuarios.add(usuario);
            return usuario;
        }

        @Override
        public Optional<Usuario> buscarPorId(Long id) {
            return usuarios.stream().filter(u -> id.equals(u.getId())).findFirst();
        }

        @Override
        public Optional<Usuario> buscarPorEmail(String email) {
            return usuarios.stream().filter(u -> u.getEmail().equals(email)).findFirst();
        }

        @Override
        public List<Usuario> buscarTodos() {
            return List.copyOf(usuarios);
        }
    }
}
