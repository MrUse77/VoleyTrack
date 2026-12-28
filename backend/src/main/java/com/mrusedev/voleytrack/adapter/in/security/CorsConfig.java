package com.mrusedev.voleytrack.adapter.in.security;

import java.util.Arrays;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

/**
 * CORS (F5-1, S3): orígenes explícitos desde {@code app.cors.allowed-origins}
 * (lista separada por coma). Nunca se usa {@code *}: sólo orígenes declarados.
 * El valor vacío (perfil prod sin {@code APP_CORS_ALLOWED_ORIGINS}) deja la
 * configuración sin orígenes → toda petición cross-origin es rechazada por el
 * processor de CORS; las peticiones same-origin no pasan por CORS.
 */
@Configuration
public class CorsConfig {

	@Bean
	CorsConfigurationSource corsConfigurationSource(
			@Value("${app.cors.allowed-origins:http://localhost:5173,http://127.0.0.1:5173}") String allowedOrigins) {
		List<String> origenes = Arrays.stream(allowedOrigins.split(","))
			.map(String::trim)
			.filter(origen -> !origen.isBlank())
			.toList();

		CorsConfiguration configuracion = new CorsConfiguration();
		configuracion.setAllowedOrigins(origenes);
		configuracion.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE", "OPTIONS"));
		configuracion.setAllowedHeaders(List.of("Authorization", "Content-Type"));
		configuracion.setExposedHeaders(List.of("Location"));
		configuracion.setAllowCredentials(false);
		configuracion.setMaxAge(3600L);

		UrlBasedCorsConfigurationSource fuente = new UrlBasedCorsConfigurationSource();
		fuente.registerCorsConfiguration("/**", configuracion);
		return fuente;
	}
}
