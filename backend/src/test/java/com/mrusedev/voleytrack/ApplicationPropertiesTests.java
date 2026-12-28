package com.mrusedev.voleytrack;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Properties;
import org.junit.jupiter.api.Test;

/**
 * Contrato de la configuración común (application.properties): perfil por
 * defecto, Flyway y Actuator. Los defaults de dev (datasource, JWT, admin,
 * CORS) viven en application-dev.yml y los de prod en application-prod.yml
 * (contrato cubierto en {@link config.PerfilesConfigTest}).
 */
class ApplicationPropertiesTests {

	@Test
	void commonConfigDefineDevComoPerfilPorDefectoYActuatorHealth() throws IOException {
		Properties properties = loadProperties("src/main/resources/application.properties");

		assertThat(properties.getProperty("spring.profiles.default")).isEqualTo("dev");
		assertThat(properties.getProperty("spring.flyway.enabled")).isEqualTo("true");
		assertThat(properties.getProperty("management.endpoints.web.exposure.include")).isEqualTo("health");
		assertThat(properties.getProperty("management.endpoint.health.show-details")).isEqualTo("never");
	}

	@Test
	void commonConfigNoDuplicaDefaultsEspecificosDePerfil() throws IOException {
		Properties properties = loadProperties("src/main/resources/application.properties");

		assertThat(properties.stringPropertyNames())
				.noneMatch(nombre -> nombre.startsWith("spring.datasource.")
						|| nombre.startsWith("app.jwt.")
						|| nombre.startsWith("app.admin.")
						|| nombre.startsWith("app.cors."));
	}

	@Test
	void testProfileUsesInMemoryDatasourceWithoutFlyway() throws IOException {
		Properties properties = loadProperties("src/test/resources/application-test.properties");

		assertThat(properties.getProperty("spring.datasource.url"))
				.contains("jdbc:h2:mem:voleytrack")
				.contains("MODE=PostgreSQL");
		assertThat(properties.getProperty("spring.datasource.driver-class-name"))
				.isEqualTo("org.h2.Driver");
		assertThat(properties.getProperty("spring.flyway.enabled")).isEqualTo("false");
		assertThat(properties.getProperty("app.cors.allowed-origins"))
				.isEqualTo("http://localhost:5173,http://127.0.0.1:5173");
	}

	private static Properties loadProperties(String path) throws IOException {
		Properties properties = new Properties();
		try (var input = Files.newInputStream(Path.of(path))) {
			properties.load(input);
		}
		return properties;
	}
}
