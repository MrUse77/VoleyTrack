import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      // API REST del backend en desarrollo (no hay CORS en el backend).
      "/api": {
        target: "http://localhost:8080",
        changeOrigin: true,
      },
      // WebSocket de pizarras en vivo (/ws/partidos/*).
      "/ws": {
        target: "ws://localhost:8080",
        ws: true,
        changeOrigin: true,
      },
    },
  },
});
