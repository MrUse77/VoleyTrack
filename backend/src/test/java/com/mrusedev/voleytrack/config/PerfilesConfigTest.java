package com.mrusedev.voleytrack.config;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.boot.env.PropertySourceLoader;
import org.springframework.boot.env.YamlPropertySourceLoader;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.env.PropertySource;

/**
 * F5-1 (S3): contrato de los perfiles dev/prod. {@code application-dev.yml}
 * conserva defaults locales (DB localhost, secret/admin de desarrollo, CORS
 * local) con overrides por entorno; {@code application-prod.yml} exige
 * variables de entorno sin secretos hardcodeados. Es un test liviano de
 * parseo: no levanta contexto con esos perfiles.
 */
class PerfilesConfigTest {

	private static final String DEV_SECRET =
			"a1bc4d36af5b446ccdcbda14fb4d3a382860f915094fd33432f6469f4d84686d";

	private final PropertySourceLoader yamlLoader = new YamlPropertySourceLoader();

	@Test
	void devPerfilUsaDatasourceLocalConOverridesDeEntorno() throws IOException {
		PropertySource<?> dev = cargarYaml("application-dev");

		assertThat(dev.getProperty("spring.datasource.url"))
				.isEqualTo("${SPRING_DATASOURCE_URL:jdbc:postgresql://localhost:5432/voleytrack?stringtype=unspecified}");
		assertThat(dev.getProperty("spring.datasource.username"))
				.isEqualTo("${SPRING_DATASOURCE_USERNAME:voleytrack}");
		assertThat(dev.getProperty("spring.datasource.password"))
				.isEqualTo("${SPRING_DATASOURCE_PASSWORD:voleytrack}");
		assertThat(dev.getProperty("spring.datasource.driver-class-name"))
				.isEqualTo("org.postgresql.Driver");
	}

	@Test
	void devPerfilMantieneDefaultsDeDesarrollo() throws IOException {
		PropertySource<?> dev = cargarYaml("application-dev");

		assertThat(dev.getProperty("app.jwt.secret")).isEqualTo("${APP_JWT_SECRET:" + DEV_SECRET + "}");
		assertThat(dev.getProperty("app.jwt.expiration-minutes")).isEqualTo("${APP_JWT_EXPIRATION_MINUTES:480}");
		assertThat(dev.getProperty("app.admin.email")).isEqualTo("${APP_ADMIN_EMAIL:admin@voleytrack.local}");
		assertThat(dev.getProperty("app.admin.password")).isEqualTo("${APP_ADMIN_PASSWORD:admin1234}");
		assertThat(dev.getProperty("app.cors.allowed-origins"))
				.isEqualTo("${APP_CORS_ALLOWED_ORIGINS:http://localhost:5173,http://127.0.0.1:5173}");
	}

	@Test
	void prodPerfilExigeDatasourceYSecretPorEntornoSinDefaults() throws IOException {
		PropertySource<?> prod = cargarYaml("application-prod");

		// Placeholders sin default: si falta la variable, el arranque falla.
		assertThat(prod.getProperty("spring.datasource.url")).isEqualTo("${SPRING_DATASOURCE_URL}");
		assertThat(prod.getProperty("spring.datasource.username")).isEqualTo("${SPRING_DATASOURCE_USERNAME}");
		assertThat(prod.getProperty("spring.datasource.password")).isEqualTo("${SPRING_DATASOURCE_PASSWORD}");
		assertThat(prod.getProperty("app.jwt.secret")).isEqualTo("${APP_JWT_SECRET}");

		// No queda ningún default de desarrollo filtrado en prod.
		assertThat((String) prod.getProperty("app.jwt.secret")).doesNotContain(DEV_SECRET);
		assertThat(prod.getProperty("spring.datasource.driver-class-name")).isEqualTo("org.postgresql.Driver");
	}

	@Test
	void prodPerfilDefineAdminYCorsVaciosPorDefecto() throws IOException {
		PropertySource<?> prod = cargarYaml("application-prod");

		// Admin vacío → bootstrap no-op; CORS vacío → sin orígenes cross-origin.
		assertThat(prod.getProperty("app.admin.email")).isEqualTo("${APP_ADMIN_EMAIL:}");
		assertThat(prod.getProperty("app.admin.password")).isEqualTo("${APP_ADMIN_PASSWORD:}");
		assertThat(prod.getProperty("app.cors.allowed-origins")).isEqualTo("${APP_CORS_ALLOWED_ORIGINS:}");
		assertThat(prod.getProperty("app.jwt.expiration-minutes")).isEqualTo("${APP_JWT_EXPIRATION_MINUTES:480}");
	}

	private PropertySource<?> cargarYaml(String nombre) throws IOException {
		String ruta = "src/main/resources/" + nombre + ".yml";
		List<PropertySource<?>> fuentes =
				yamlLoader.load(nombre, new FileSystemResource(ruta));
		assertThat(fuentes).as("El perfil %s debe cargar exactamente un documento YAML", nombre).hasSize(1);
		return fuentes.get(0);
	}
}
