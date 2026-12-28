package com.mrusedev.voleytrack.adapter.in.security;

import com.auth0.jwt.exceptions.JWTVerificationException;
import com.mrusedev.voleytrack.adapter.in.web.ApiError;
import com.mrusedev.voleytrack.application.port.out.TokenServicePort;
import com.mrusedev.voleytrack.application.port.out.UsuarioRepositoryPort;
import com.mrusedev.voleytrack.domain.Usuario;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.web.filter.OncePerRequestFilter;
import tools.jackson.databind.json.JsonMapper;

public class JwtAuthenticationFilter extends OncePerRequestFilter {
    private final TokenServicePort tokenService;
    private final UsuarioRepositoryPort usuarioRepo;
    private final AuthenticationEntryPoint entryPoint;
    private final JsonMapper objectMapper;
    public JwtAuthenticationFilter(TokenServicePort tokenService, UsuarioRepositoryPort usuarioRepo, AuthenticationEntryPoint entryPoint, JsonMapper objectMapper){
        this.tokenService= tokenService;
        this.usuarioRepo = usuarioRepo;
        this.entryPoint = entryPoint;
        this.objectMapper = objectMapper;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain) throws ServletException, IOException {
        String header = request.getHeader(HttpHeaders.AUTHORIZATION);
        if(header == null || !header.startsWith("Bearer ")){
            filterChain.doFilter(request, response);
            return;
        }
        String token = header.substring(7);
        try{
            TokenServicePort.TokenValidado datos = tokenService.validarToken(token);
            Usuario usuario = usuarioRepo.buscarPorId(datos.usuarioId()).filter(u->u.getTokenVersion() == datos.tokenVersion()).orElseThrow(()->new BadCredentialsException("Token invalido"));
            var auth = new UsernamePasswordAuthenticationToken(usuario, null,List.of(new SimpleGrantedAuthority("ROLE_"+usuario.getRol().name())));
            SecurityContextHolder.getContext().setAuthentication(auth);
            if(usuario.isDebeCambiarPassword() && rutaBloquedaPorCambioObligatorio(request)){
                writeError(response,403, "Forbidden", "Debe cambiar la contraseña");
                return;
            }
            filterChain.doFilter(request,response);
        }catch(JWTVerificationException|BadCredentialsException|NumberFormatException ex){
            SecurityContextHolder.clearContext();
            entryPoint.commence(request,response,new BadCredentialsException("No autenticado", ex));
        }
    }
    private boolean rutaBloquedaPorCambioObligatorio(HttpServletRequest req){
        String method = req.getMethod();
        String path = req.getRequestURI();
        if ("GET".equalsIgnoreCase(method) || "OPTIONS".equalsIgnoreCase(method)) return false;
        if ("PUT".equalsIgnoreCase(method) && path.equals("/api/usuarios/password")) return false;
        if ("POST".equalsIgnoreCase(method) && path.equals("/api/usuarios/logout")) return false;
        if ("POST".equalsIgnoreCase(method) && path.equals("/api/usuarios/login")) return false;
        return true;
    }

    private void writeError(HttpServletResponse response, int status, String error, String mensaje)
    throws IOException {
        response.setStatus(status);
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        objectMapper.writeValue(response.getOutputStream(), new ApiError(status, error, mensaje));
    }
}
