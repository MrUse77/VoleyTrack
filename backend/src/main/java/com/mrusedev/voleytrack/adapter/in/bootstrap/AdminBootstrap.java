package com.mrusedev.voleytrack.adapter.in.bootstrap;

import com.mrusedev.voleytrack.application.port.out.UsuarioRepositoryPort;
import com.mrusedev.voleytrack.domain.Admin;
import com.mrusedev.voleytrack.domain.Password;
import com.mrusedev.voleytrack.domain.PasswordHasher;
import com.mrusedev.voleytrack.domain.RolUsuario;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

@Component
public class AdminBootstrap implements ApplicationRunner{
    private final UsuarioRepositoryPort usuarioRepo;
    private final PasswordHasher passwordHasher;
    private final String email;
    private final String password;

    public AdminBootstrap(UsuarioRepositoryPort usuarioRepo,
                          PasswordHasher passwordHasher,
                          @Value("${app.admin.email:}") String email,
                          @Value("${app.admin.password:}") String password) {
        this.usuarioRepo = usuarioRepo;
        this.passwordHasher = passwordHasher;
        this.email = email;
        this.password = password;
    }

    public void inicializar(){
        if(email == null || email.isBlank() || password == null || password.isBlank()) return;
        boolean yaHayAdmin = usuarioRepo.buscarTodos().stream().anyMatch(u->u.getRol() == RolUsuario.ADMIN);
        if(yaHayAdmin) return;
        Password pass = Password.crear(password, passwordHasher);
        usuarioRepo.guardar(new Admin("Admin", "VoleyTrack", email, pass, null));
    }

    @Override
    public void run(ApplicationArguments args) {
        inicializar();
    }
}
