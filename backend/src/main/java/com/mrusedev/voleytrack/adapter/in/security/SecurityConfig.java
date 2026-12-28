package com.mrusedev.voleytrack.adapter.in.security;

import com.mrusedev.voleytrack.application.port.out.TokenServicePort;
import com.mrusedev.voleytrack.application.port.out.UsuarioRepositoryPort;
import jakarta.servlet.DispatcherType;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import tools.jackson.databind.json.JsonMapper;

@Configuration
@EnableWebSecurity
public class SecurityConfig {
    @Bean
    PasswordEncoder passwordEncoder(){
        return new BCryptPasswordEncoder();
    }
    @Bean
    JwtAuthenticationFilter jwtAuthenticationFilter(
        TokenServicePort tokenService,
        UsuarioRepositoryPort usuarioRepo,
        ApiAuthenticationEntryPoint entryPoint,
        JsonMapper objectMapper) {
        return new JwtAuthenticationFilter(tokenService, usuarioRepo, entryPoint, objectMapper);
    }
    @Bean
    SecurityFilterChain securityFilterChain(
        HttpSecurity http,
        JwtAuthenticationFilter jwtFilter,
        ApiAuthenticationEntryPoint entryPoint,
        ApiAccessDeniedHandler accessDeniedHandler) throws Exception {
        http
            .csrf(AbstractHttpConfigurer::disable)
            .sessionManagement(sm -> sm.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .formLogin(AbstractHttpConfigurer::disable)
            .httpBasic(AbstractHttpConfigurer::disable)
            .logout(AbstractHttpConfigurer::disable)
            .cors(Customizer.withDefaults())
            .authorizeHttpRequests(auth -> auth
                                   .dispatcherTypeMatchers(DispatcherType.ERROR).permitAll()
                                   .requestMatchers("/api/usuarios/login").permitAll()
                                   .requestMatchers(HttpMethod.GET, "/actuator/health").permitAll()
                                   .requestMatchers("/ws/**").permitAll()
                                   .requestMatchers(HttpMethod.GET, "/api/**").permitAll()
                                   .requestMatchers(HttpMethod.POST, "/api/usuarios/planilleros").hasRole("ADMIN")
                                   .requestMatchers("/api/equipos/**", "/api/jugadores/**").hasRole("ADMIN")
                                   .requestMatchers("/api/partidos/**", "/api/sets/**")
                                   .hasAnyRole("ADMIN", "PLANILLERO")
                                   .requestMatchers("/api/usuarios/logout", "/api/usuarios/password").authenticated()
                                   .anyRequest().denyAll()
                                  )
            .exceptionHandling(ex -> ex
                               .authenticationEntryPoint(entryPoint)
                               .accessDeniedHandler(accessDeniedHandler)
                              )
            .addFilterBefore(jwtFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }
}
