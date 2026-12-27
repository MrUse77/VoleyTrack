package com.mrusedev.voleytrack.domain;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class PasswordTest {

    /** Hasher de dominio (puro) usado en tests: envuelve el plano para hacerlo observable. */
    private static class FakeHasher implements PasswordHasher {
        String ultimoPlanoRecibido;

        @Override
        public String hashear(String passwordPlano) {
            ultimoPlanoRecibido = passwordPlano;
            return "hash(" + passwordPlano + ")";
        }

        @Override
        public boolean coincide(String passwordPlano, String passwordHash) {
            return passwordHash.equals("hash(" + passwordPlano + ")");
        }
    }

    @Test
    void crearHasheaConElHasherYVerificaContraseñaCorrectaEIncorrecta() {
        FakeHasher hasher = new FakeHasher();

        Password password = Password.crear("secretoPlano", hasher);

        assertThat(hasher.ultimoPlanoRecibido).isEqualTo("secretoPlano");
        assertThat(password.hash()).isEqualTo("hash(secretoPlano)");

        assertThat(password.verificar("secretoPlano", hasher)).isTrue();
        assertThat(password.verificar("otraClave", hasher)).isFalse();
    }

    @Test
    void crearRechazaNuloBlancoSieteCaracteresYOchoEspacios() {
        FakeHasher hasher = new FakeHasher();

        assertThatThrownBy(() -> Password.crear(null, hasher))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("La contraseña debe tener al menos 8 caracteres");

        assertThatThrownBy(() -> Password.crear("", hasher))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("La contraseña debe tener al menos 8 caracteres");

        assertThatThrownBy(() -> Password.crear("corta12", hasher)).isInstanceOf(IllegalArgumentException.class)
                .hasMessage("La contraseña debe tener al menos 8 caracteres");

        assertThatThrownBy(() -> Password.crear("siete12", hasher)).isInstanceOf(IllegalArgumentException.class)
                .hasMessage("La contraseña debe tener al menos 8 caracteres");

        assertThatThrownBy(() -> Password.crear("        ", hasher))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("La contraseña debe tener al menos 8 caracteres");
    }

    @Test
    void crearRechazaHashVacioDelHasher() {
        PasswordHasher hasherRoto = new PasswordHasher() {
            @Override
            public String hashear(String passwordPlano) {
                return "   ";
            }

            @Override
            public boolean coincide(String passwordPlano, String passwordHash) {
                return false;
            }
        };

        assertThatThrownBy(() -> Password.crear("clavelarga123", hasherRoto))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("La contraseña no puede estar vacía");
    }

    @Test
    void desdeHashAceptaHashYRechazaNuloOBlanco() {
        Password password = Password.desdeHash("hash-persistido");

        assertThat(password.hash()).isEqualTo("hash-persistido");

        assertThatThrownBy(() -> Password.desdeHash(null))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("La contraseña no puede estar vacía");

        assertThatThrownBy(() -> Password.desdeHash(""))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("La contraseña no puede estar vacía");

        assertThatThrownBy(() -> Password.desdeHash("   "))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("La contraseña no puede estar vacía");
    }

    @Test
    void esValueObjectConIgualdadPorHash() {
        Password password = Password.desdeHash("hash-bcrypt");
        Password igual = Password.desdeHash("hash-bcrypt");
        Password distinto = Password.desdeHash("hash-otro");

        assertThat(password).isEqualTo(igual);
        assertThat(igual).isEqualTo(password);
        assertThat(password).isNotEqualTo(distinto);
        assertThat(password).hasSameHashCodeAs(igual);
        assertThat(password.hashCode()).isNotEqualTo(distinto.hashCode());
    }

    @Test
    void toStringEnmascaraElHashYNoFiltraNiHashNiPlano() {
        String hash = "hash-bcrypt-secreto";
        Password password = Password.crear("secretoPlanoVisible", new FakeHasher());

        assertThat(password.toString()).isEqualTo("Password(***)");
        assertThat(password.toString()).doesNotContain(hash);
        assertThat(password.toString()).doesNotContain("secretoPlanoVisible");
        assertThat(password.toString()).doesNotContain("hash(");
    }
}
