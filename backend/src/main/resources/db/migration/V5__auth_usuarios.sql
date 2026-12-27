-- Autenticación y usuarios (RF-15, RF-17, RF-18; RNF-03/RNF-04).
-- token_version: invalida JWT previamente emitidos en logout/cambio de contraseña.
-- debe_cambiar_password: obliga al planillero a cambiar la clave temporal antes de operar.

ALTER TABLE usuarios ADD COLUMN token_version integer NOT NULL DEFAULT 0;
ALTER TABLE usuarios ADD COLUMN debe_cambiar_password boolean NOT NULL DEFAULT false;
