import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClientProvider } from "@tanstack/react-query";
import "./index.css";
import { App } from "./App";
import { queryClient } from "./api/queryClient";
import { setCambioObligatorioHandler, setUnauthorizedHandler } from "./api/http";
import { navegarACambioPassword, navegarALogin } from "./api/navegacion";

// Manejo global de sesión: en un 401 el interceptor ya limpió la sesión y la
// app lleva al login (el pedido de login está excluido del manejo). El 403
// "Debe cambiar la contraseña" mantiene la sesión y lleva al cambio.
setUnauthorizedHandler(() => {
  queryClient.clear();
  void navegarALogin();
});
setCambioObligatorioHandler(() => {
  void navegarACambioPassword();
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>,
);
