// Cliente de react-query compartido por toda la app (se monta en main.tsx).
// Consultas tolerantes (1 reintento, sin refetch por foco) y mutaciones sin
// reintento automático: los errores de negocio (409/403) se muestran al usuario.

import { QueryClient } from "@tanstack/react-query";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: 0,
    },
  },
});
