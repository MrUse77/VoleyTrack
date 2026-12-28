import { useNavigate } from "@tanstack/react-router";
import { useRef, useState, type FormEvent } from "react";
import {
  posiciones,
  useCrearEquipo,
  type CrearJugadorEnEquipoDTO,
  type PosicionJugador,
} from "../../api/equipos";
import { extraerMensaje } from "../../api/types";
import { NavigationLink as Link } from "../../components/navigation/NavigationLink";
import { Button } from "../../components/primitives/Button";
import { buttonClasses } from "../../components/primitives/buttonClasses";
import { Card, CardBody, CardHeader } from "../../components/primitives/Card";
import { Field, fieldControlClasses } from "../../components/primitives/Field";
import { Modal } from "../../components/primitives/Modal";
import { PageHeader } from "../../components/primitives/PageHeader";

/**
 * Design: frontend/design/html/voleytrack-admin-crear-equipo.html — a `.page-head` ("Crear
 * equipo") over two `.card`s: `Datos del club <small>OBLIGATORIO</small>` (Nombre del club,
 * Entrenador) and `Plantel <small>JUGADORES</small>` (the `.squad-list` of removable
 * `.squad-item` chips, its `.squad-empty` line and the "Agregar jugador" ghost button), closed
 * by the `.error-msg` line and the `.form-actions` row.
 *
 * Los datos reales (M4.4): el formulario envía el `CrearEquipoDTO` del backend en una sola
 * operación (CU-08). Cada jugador del plantel lleva nombre, apellido, fecha de nacimiento,
 * posición del dominio (las cinco que el backend acepta) y dorsal; el entrenador es
 * opcional. El backend permite el listado vacío, así que el equipo puede nacer sin plantel y
 * completarse desde la pestaña Plantel. La regla de duplicados y la validez del dorsal las
 * valida el dominio del backend: sus mensajes llegan por la línea de error del diseño.
 *
 * The modal machinery, aligned as before: the design's single "Crear jugador" dialog
 * (`.modal-overlay#player-overlay` with `role="dialog"`, `aria-modal`, the `Integrante del
 * plantel` eyebrow and a `.modal-foot` of Cancelar + Agregar) is component state, opened by
 * the "Agregar jugador" button exactly as the design's own `openPlayerModal()` does, and the
 * route therefore declares no search contract. It edits an unsaved in-memory roster on an
 * unsaved form, so there is no record id to link to.
 *
 * The design's `Escudo` field is not rendered. Its `.file-field` needs an upload path, and
 * the app has none anywhere; a file control that accepts a file and drops it would be a
 * control that does nothing, so the region is recorded as unbuilt rather than shipped inert.
 */
export function CreateTeamPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState<{ clubName: string; coach: string }>({ clubName: "", coach: "" });
  const [clubError, setClubError] = useState<string | null>(null);
  const [rosterPlayers, setRosterPlayers] = useState<(CrearJugadorEnEquipoDTO & { id: string })[]>([]);
  const [isPlayerModalOpen, setIsPlayerModalOpen] = useState(false);
  const siguienteIdLocalRef = useRef(1);
  const crear = useCrearEquipo();

  const updateField = <FieldKey extends "clubName" | "coach">(field: FieldKey, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
    setClubError(null);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const clubName = form.clubName.trim();

    if (!clubName) {
      setClubError("Completá el nombre del club.");
      return;
    }

    setClubError(null);
    crear.mutate(
      {
        nombreClub: clubName,
        entrenador: form.coach.trim() || null,
        jugadores: rosterPlayers.map((jugador) => ({
          nombre: jugador.nombre,
          apellido: jugador.apellido,
          fechaNacimiento: jugador.fechaNacimiento,
          posicion: jugador.posicion,
          dorsal: jugador.dorsal,
        })),
      },
      {
        onSuccess: () => void navigate({ to: "/admin/teams" }),
        onError: (causa) => setClubError(extraerMensaje(causa, "No se pudo crear el equipo.")),
      },
    );
  };

  const removePlayer = (playerId: string) => {
    setRosterPlayers((current) => current.filter((player) => player.id !== playerId));
  };

  return (
    <div>
      <PageHeader
        actions={
          <Link className={buttonClasses("ghost")} to={"/admin/teams" as string}>
            ← Volver
          </Link>
        }
        className="mb-[22px]"
        description="Registrá un club con su entrenador y su plantel de jugadores."
        title="Crear equipo"
      />

      <form noValidate onSubmit={handleSubmit}>
        <Card padded={false}>
          <CardHeader>
            Datos del club
            <small>OBLIGATORIO</small>
          </CardHeader>
          <CardBody data-testid="create-team-club-card-body">
            {/* Design: voleytrack-admin.css:175-176 `.form-grid` — two columns with an 18px
                gap, one column below 900px. The design's third field (`Escudo`) is not
                rendered; see the module note. */}
            <div className="grid gap-[18px] min-[901px]:grid-cols-2">
              <Field full id="team-club-name" label="Nombre del club">
                <input
                  className={fieldControlClasses}
                  name="clubName"
                  onChange={(event) => updateField("clubName", event.target.value)}
                  placeholder="Ej: UPCN San Juan"
                  value={form.clubName}
                />
              </Field>
              <Field hint="Opcional" id="team-coach" label="Entrenador">
                <input
                  className={fieldControlClasses}
                  name="coach"
                  onChange={(event) => updateField("coach", event.target.value)}
                  placeholder="Ej: Juan Pérez"
                  value={form.coach}
                />
              </Field>
            </div>
          </CardBody>
        </Card>

        <Card className="mt-4" padded={false}>
          <CardHeader>
            Plantel
            <small>JUGADORES</small>
          </CardHeader>
          <CardBody data-testid="create-team-roster-card-body">
            {rosterPlayers.length === 0 ? (
              /* Design: voleytrack-admin.css:273 `.squad-empty`. */
              <p
                className="m-0 rounded-[14px] border border-dashed border-vt-border px-6 py-6 text-center text-[13px] text-vt-muted"
                role="status"
              >
                Todavía no cargaste jugadores. Usá &quot;+ Agregar jugador&quot; para incorporar el plantel,
                o creá el equipo sin él y completalo después.
              </p>
            ) : (
              /* Design: voleytrack-admin.css:266-272 `.squad-list` / `.squad-item` /
                 `.num-badge` / `.squad-remove`. */
              <ul className="m-0 flex list-none flex-col gap-2 p-0" data-testid="create-team-squad-list">
                {rosterPlayers.map((player) => (
                  <li
                    className="flex items-center gap-3 rounded-xl border border-vt-border-2 bg-vt-background p-[10px] pl-3"
                    data-testid="create-team-squad-item"
                    key={player.id}
                  >
                    <span
                      aria-hidden="true"
                      className="grid size-[30px] shrink-0 place-items-center rounded-[9px] bg-vt-accent font-mono text-[12px] font-extrabold text-vt-background"
                    >
                      {player.dorsal}
                    </span>
                    <div className="min-w-0">
                      <b className="block text-[13px] leading-[1.2] text-vt-text">
                        {player.apellido}, {player.nombre}
                      </b>
                      <small className="block text-[11px] text-vt-muted">
                        {etiquetaDePosicion(player.posicion)} · Nació el {player.fechaNacimiento} · Dorsal #{player.dorsal}
                      </small>
                    </div>
                    <button
                      aria-label={`Quitar a ${player.apellido}, ${player.nombre} del plantel`}
                      className="ml-auto grid size-[30px] shrink-0 place-items-center rounded-full border border-vt-border bg-vt-background text-[15px] leading-none text-vt-muted transition-colors hover:border-vt-danger hover:text-vt-danger focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vt-accent"
                      onClick={() => removePlayer(player.id)}
                      type="button"
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-[14px]">
              <Button onClick={() => setIsPlayerModalOpen(true)} variant="ghost">
                <svg aria-hidden="true" fill="none" height="16" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" width="16">
                  <path d="M12 5v14" />
                  <path d="M5 12h14" />
                </svg>
                Agregar jugador
              </Button>
            </div>
          </CardBody>
        </Card>

        {/* Design: voleytrack-admin.css:276 `.error-msg` — the danger 13px/600 line. */}
        {clubError ? (
          <p
            className="mt-3 min-h-4 text-[13px] font-semibold text-vt-danger"
            role="alert"
          >
            {clubError}
          </p>
        ) : null}

        {/* Design: voleytrack-admin.css:187 `.form-actions` — 22px above, an 18px --border-2
            rule, a 10px gap and right alignment. */}
        <div className="mt-[22px] flex flex-wrap justify-end gap-2.5 border-t border-vt-border-2 pt-[18px]">
          <Link className={buttonClasses("ghost")} to={"/admin/teams" as string}>
            Cancelar
          </Link>
          <Button disabled={crear.isPending} type="submit">Crear</Button>
        </div>
      </form>

      {isPlayerModalOpen ? (
        <ModalJugadorNuevo
          onClose={() => setIsPlayerModalOpen(false)}
          onAgregar={(jugador) => {
            const idLocal = `jugador-local-${siguienteIdLocalRef.current}`;
            siguienteIdLocalRef.current += 1;
            setRosterPlayers((current) => [
              ...current,
              { ...jugador, id: idLocal },
            ]);
          }}
        />
      ) : null}
    </div>
  );
}

function etiquetaDePosicion(posicion: PosicionJugador): string {
  return posiciones.find((item) => item.value === posicion)?.label ?? posicion;
}

type FormularioJugador = {
  nombre: string;
  apellido: string;
  fechaNacimiento: string;
  dorsal: string;
  posicion: PosicionJugador | "";
};

const playerFieldIds: Record<keyof FormularioJugador, string> = {
  nombre: "new-player-nombre",
  apellido: "new-player-apellido",
  fechaNacimiento: "new-player-fecha-nacimiento",
  dorsal: "new-player-dorsal",
  posicion: "new-player-posicion",
};

const playerFormId = "create-team-player-form";

function ModalJugadorNuevo({
  onClose,
  onAgregar,
}: {
  onClose: () => void;
  onAgregar: (jugador: CrearJugadorEnEquipoDTO) => void;
}) {
  const [form, setForm] = useState<FormularioJugador>({
    nombre: "",
    apellido: "",
    fechaNacimiento: "",
    dorsal: "",
    posicion: "",
  });
  const [errors, setErrors] = useState<Partial<Record<keyof FormularioJugador, string>>>({});

  const updateField = <FieldKey extends keyof FormularioJugador>(field: FieldKey, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => {
      const next = { ...current };
      delete next[field];
      return next;
    });
  };

  const handleAddPlayer = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const errores: Partial<Record<keyof FormularioJugador, string>> = {};
    const dorsal = Number(form.dorsal);

    if (!form.nombre.trim()) errores.nombre = "Ingresá el nombre.";
    if (!form.apellido.trim()) errores.apellido = "Ingresá el apellido.";
    if (!form.fechaNacimiento.trim()) errores.fechaNacimiento = "Ingresá la fecha de nacimiento.";
    if (!form.dorsal.trim()) errores.dorsal = "Ingresá el dorsal.";
    else if (!Number.isInteger(dorsal) || dorsal < 1 || dorsal > 99) errores.dorsal = "Ingresá un dorsal entre 1 y 99.";
    if (!form.posicion) errores.posicion = "Elegí la posición.";

    setErrors(errores);
    if (Object.keys(errores).length > 0) {
      const firstError = Object.keys(errores)[0] as keyof FormularioJugador | undefined;
      if (firstError) document.getElementById(playerFieldIds[firstError])?.focus();
      return;
    }

    onAgregar({
      apellido: form.apellido.trim(),
      dorsal,
      fechaNacimiento: form.fechaNacimiento,
      nombre: form.nombre.trim(),
      posicion: form.posicion as PosicionJugador,
    });
    onClose();
  };

  return (
    <Modal
      closeLabel="Cerrar"
      description="Integrante del plantel"
      footer={
        <>
          <Button onClick={onClose} variant="ghost">
            Cancelar
          </Button>
          <Button form={playerFormId} type="submit">
            Agregar
          </Button>
        </>
      }
      isOpen
      onClose={onClose}
      title="Crear jugador"
    >
      <form className="grid gap-[18px] min-[901px]:grid-cols-2" id={playerFormId} noValidate onSubmit={handleAddPlayer}>
        <Field error={errors.nombre} id={playerFieldIds.nombre} label="Nombre">
          <input
            aria-required="true"
            autoComplete="given-name"
            className={fieldControlClasses}
            onChange={(event) => updateField("nombre", event.target.value)}
            placeholder="Ej: Lucía"
            value={form.nombre}
          />
        </Field>
        <Field error={errors.apellido} id={playerFieldIds.apellido} label="Apellido">
          <input
            aria-required="true"
            autoComplete="family-name"
            className={fieldControlClasses}
            onChange={(event) => updateField("apellido", event.target.value)}
            placeholder="Ej: Álvarez"
            value={form.apellido}
          />
        </Field>
        <Field error={errors.fechaNacimiento} id={playerFieldIds.fechaNacimiento} label="Fecha de nacimiento">
          <input
            aria-required="true"
            className={fieldControlClasses}
            onChange={(event) => updateField("fechaNacimiento", event.target.value)}
            type="date"
            value={form.fechaNacimiento}
          />
        </Field>
        <Field error={errors.dorsal} id={playerFieldIds.dorsal} label="Dorsal">
          <input
            aria-required="true"
            className={fieldControlClasses}
            max="99"
            min="1"
            onChange={(event) => updateField("dorsal", event.target.value)}
            placeholder="7"
            type="number"
            value={form.dorsal}
          />
        </Field>
        <Field error={errors.posicion} id={playerFieldIds.posicion} label="Posición">
          <select
            aria-required="true"
            className={fieldControlClasses}
            onChange={(event) => updateField("posicion", event.target.value)}
            value={form.posicion}
          >
            <option value="">Seleccionar posición</option>
            {posiciones.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </Field>
        {Object.keys(errors).length > 0 ? (
          <p aria-live="assertive" className="col-span-full m-0 text-[13px] font-semibold text-vt-danger" role="alert">
            Completá los campos obligatorios antes de agregar el jugador.
          </p>
        ) : null}
      </form>
    </Modal>
  );
}
