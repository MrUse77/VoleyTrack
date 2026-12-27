-- Equipo acreditado del evento para proyectar estadísticas por equipo (RF-14).
-- Nullable para filas históricas; los eventos nuevos siempre lo informan.

ALTER TABLE eventos ADD COLUMN equipo_id uuid REFERENCES equipos(id);
