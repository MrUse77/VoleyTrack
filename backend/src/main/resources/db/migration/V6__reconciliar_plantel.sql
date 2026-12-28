-- Reconciliación de la migración V3: la posición (rol) pertenece a la membresía
-- jugador↔equipo (miembro_plantel.posicion), no a jugadores.
-- V3 movió el dorsal pero dejó posicion en jugadores y sin posicion en miembro_plantel.

ALTER TABLE miembro_plantel ADD COLUMN IF NOT EXISTS posicion posicion_enum;

UPDATE miembro_plantel m
SET posicion = j.posicion
FROM jugadores j
WHERE j.id = m.jugador_id
  AND m.posicion IS NULL;

ALTER TABLE miembro_plantel ALTER COLUMN posicion SET NOT NULL;

ALTER TABLE jugadores DROP COLUMN IF EXISTS posicion;
