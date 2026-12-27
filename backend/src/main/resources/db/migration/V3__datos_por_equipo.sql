-- El dorsal pasa a ser parte de la membresía jugador↔equipo (un jugador puede tener
-- números distintos en equipos distintos) y la tabla plantel se renombra a miembro_plantel.

ALTER TABLE plantel RENAME TO miembro_plantel;

ALTER INDEX idx_plantel_equipo RENAME TO idx_miembro_plantel_equipo;
ALTER INDEX idx_plantel_jugador RENAME TO idx_miembro_plantel_jugador;

ALTER TABLE miembro_plantel ADD COLUMN dorsal integer;

UPDATE miembro_plantel m
SET dorsal = j.dorsal
FROM jugadores j
WHERE j.id = m.jugador_id;

ALTER TABLE miembro_plantel ALTER COLUMN dorsal SET NOT NULL;

ALTER TABLE jugadores DROP COLUMN dorsal;

ALTER TABLE miembro_plantel
    ADD CONSTRAINT miembro_plantel_dorsal_positivo CHECK (dorsal > 0);

CREATE UNIQUE INDEX miembro_plantel_equipo_dorsal_activo
    ON miembro_plantel (equipo_id, dorsal)
    WHERE activo = true;
