import { useParams } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import type { MiembroPlantelDTO, PosicionJugador } from "../../api/equipos";
import { etiquetaPosicion, posiciones, useAsignarJugador, useEditarMiembro, useDesasignarJugador } from "../../api/equipos";
import { useJugadores } from "../../api/jugadores";
import { extraerMensaje } from "../../api/types";
import { Button } from "../../components/primitives/Button";
import { Card } from "../../components/primitives/Card";
import { DataTable, type DataTableColumn } from "../../components/primitives/DataTable";
import { EmptyState } from "../../components/primitives/EmptyState";
import { Field, fieldControlClasses } from "../../components/primitives/Field";
import { Modal } from "../../components/primitives/Modal";
import { buttonClasses } from "../../components/primitives/buttonClasses";
import { LoadingState } from "../../components/states/StateBoundary";
import { useVistaEquipo } from "../public/vistaEquipo";
import { AdminTeamNotFound } from "./AdminTeamNotFound";
import { AdminTeamShell } from "./AdminTeamShell";

/**
 * The admin team detail's `Plantel` tab.
 *
 * Design: frontend/design/html/voleytrack-admin-ver-equipo.html — a `.card` wrapping the
 * design's `.roster-table` (Jugador | Posición | Altura | Dorsal, the last two marked
 * `.num`) with the table's own frame flattened into the card.
 *
 * Los datos reales (M4.4): las filas son las membresías reales del plantel. `Altura` no la
 * publica el backend, así que la celda queda en "—" en lugar de inventar una medida.
 *
 * La administración exige alta/edición/baja de membresías y el diseño no tenía acciones de
 * fila, así que la tabla agrega una columna de acciones (partida registrada): `Editar` abre
 * el diálogo de dorsal y posición del `EditarMiembroDTO` y `Quitar` hace el DELETE de la
 * membresía; el botón `Asignar jugador` del encabezado abre el diálogo de
 * `AsignarJugadorDTO`, que elige entre los jugadores del catálogo que todavía no integran
 * el plantel. La creación de jugadores nuevos es la pantalla propia del catálogo
 * (`/admin/players/create`), como exige el flujo en dos pasos del backend.
 */
export function AdminTeamRosterPage() {
  const { id } = useParams({ strict: false }) as { id: string };
  const vista = useVistaEquipo(id);

  if (vista.equipo.error) return <AdminTeamNotFound mensaje={vista.equipo.error} />;
  if (vista.cargando || !vista.equipo.data) return <LoadingState />;

  const equipo = vista.equipo.data;
  const plantel = vista.plantel.data ?? [];

  return (
    <AdminTeamShell activeTab="roster" context={{ equipo, rosterCount: plantel.length }}>
      <PlantelPanel equipoId={equipo.id} plantel={plantel} />
    </AdminTeamShell>
  );
}

function PlantelPanel({ equipoId, plantel }: { equipoId: string; plantel: readonly MiembroPlantelDTO[] }) {
  const [asignarAbierto, setAsignarAbierto] = useState(false);
  const [miembroEditando, setMiembroEditando] = useState<MiembroPlantelDTO | null>(null);
  const [quitando, setQuitando] = useState<MiembroPlantelDTO | null>(null);

  // La columna de acciones y la de altura (que el backend no publica) son
  // columnas de la fila, no del tipo del backend: la fila de la tabla extiende
  // la membresía con sus huecos.
  const columns: DataTableColumn<FilaPlantel>[] = [
    {
      header: "Jugador",
      key: "fullName",
      render: (miembro) => (
        <span className="font-bold text-vt-text">{`${miembro.nombre} ${miembro.apellido}`}</span>
      ),
    },
    { header: "Posición", key: "posicion", render: (miembro) => etiquetaPosicion(miembro.posicion) },
    // `Altura` no existe en el backend: la celda se queda en la raya del diseño.
    { header: "Altura", key: "altura", render: () => "—" },
    { header: "Dorsal", key: "dorsal", numeric: true },
    {
      header: "Acciones",
      key: "acciones",
      render: (miembro) => (
        <span className="flex justify-end gap-2 whitespace-nowrap">
          <button
            aria-label={`Editar a ${miembro.nombre} ${miembro.apellido}`}
            className={buttonClasses("surface", "sm")}
            onClick={() => setMiembroEditando(miembro)}
            type="button"
          >
            Editar
          </button>
          <button
            aria-label={`Quitar a ${miembro.nombre} ${miembro.apellido} del plantel`}
            className={`${buttonClasses("ghost", "sm")} text-vt-danger hover:border-vt-danger`}
            onClick={() => setQuitando(miembro)}
            type="button"
          >
            Quitar
          </button>
        </span>
      ),
    },
  ];

  const filas: FilaPlantel[] = plantel.map((miembro) => ({ ...miembro, fullName: `${miembro.nombre} ${miembro.apellido}`, altura: "—" as const, acciones: null }));

  return (
    <Card padded={false}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-vt-border-2 px-[18px] py-[14px]">
        <p className="m-0 font-mono text-[9px] font-extrabold uppercase tracking-[0.08em] text-vt-muted">
          {plantel.length} {plantel.length === 1 ? "INTEGRANTE" : "INTEGRANTES"}
        </p>
        <Button onClick={() => setAsignarAbierto(true)} size="sm">
          Asignar jugador
        </Button>
      </div>
      {plantel.length > 0 ? (
        <DataTable
          columns={columns}
          getRowKey={(miembro) => miembro.id}
          rows={filas}
          wrapperClassName="rounded-none border-0 bg-transparent"
        />
      ) : (
        <EmptyState
          description="Asigná jugadores del catálogo con su dorsal y su posición."
          title="Plantel vacío"
        />
      )}
      {asignarAbierto ? (
        <ModalAsignarJugador
          equipoId={equipoId}
          idsEnPlantel={plantel.map((miembro) => miembro.id)}
          onClose={() => setAsignarAbierto(false)}
        />
      ) : null}
      {miembroEditando ? (
        <ModalEditarMiembro
          equipoId={equipoId}
          miembro={miembroEditando}
          onClose={() => setMiembroEditando(null)}
        />
      ) : null}
      {quitando ? (
        <ModalQuitarMiembro
          equipoId={equipoId}
          miembro={quitando}
          onClose={() => setQuitando(null)}
        />
      ) : null}
    </Card>
  );
}

function ModalQuitarMiembro({
  equipoId,
  miembro,
  onClose,
}: {
  equipoId: string;
  miembro: MiembroPlantelDTO;
  onClose: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const desasignar = useDesasignarJugador(equipoId);

  const confirmar = () => {
    setError(null);
    desasignar.mutate(miembro.id, {
      onSuccess: onClose,
      onError: (causa) => setError(extraerMensaje(causa, "No se pudo quitar al jugador del plantel.")),
    });
  };

  return (
    <Modal
      closeLabel="Cerrar"
      description={`${miembro.nombre} ${miembro.apellido}`}
      footer={
        <>
          <Button onClick={onClose} type="button" variant="ghost">
            Cancelar
          </Button>
          <Button
            className="border-vt-danger text-vt-danger hover:border-vt-danger"
            disabled={desasignar.isPending}
            onClick={confirmar}
            variant="surface"
          >
            Quitar del plantel
          </Button>
        </>
      }
      isOpen
      onClose={onClose}
      title="Quitar integrante del plantel"
    >
      <p className="m-0 text-[13px] text-vt-muted">
        El jugador deja de pertenecer a este plantel, pero permanece en el catálogo general.
      </p>
      {error ? (
        <p aria-live="assertive" className="mt-3 text-[13px] font-semibold text-vt-danger" role="alert">
          {error}
        </p>
      ) : null}
    </Modal>
  );
}

type FilaPlantel = MiembroPlantelDTO & {
  fullName: string;
  altura: "—";
  acciones: null;
};

type FormularioAsignar = {
  jugadorId: string;
  dorsal: string;
  posicion: PosicionJugador | "";
};

function ModalAsignarJugador({
  equipoId,
  idsEnPlantel,
  onClose,
}: {
  equipoId: string;
  idsEnPlantel: readonly string[];
  onClose: () => void;
}) {
  const jugadores = useJugadores();
  const asignar = useAsignarJugador(equipoId);
  const [form, setForm] = useState<FormularioAsignar>({ jugadorId: "", dorsal: "", posicion: "" });
  const [errors, setErrors] = useState<Partial<Record<keyof FormularioAsignar, string>>>({});
  const [errorDePedido, setErrorDePedido] = useState<string | null>(null);

  const disponibles = (jugadores.data ?? []).filter(
    (jugador) => jugador.activo && !idsEnPlantel.includes(jugador.id),
  );

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const errores: Partial<Record<keyof FormularioAsignar, string>> = {};
    const dorsal = Number(form.dorsal);

    if (!form.jugadorId) errores.jugadorId = "Elegí el jugador.";
    if (!form.dorsal.trim()) errores.dorsal = "Ingresá el dorsal.";
    else if (!Number.isInteger(dorsal) || dorsal < 1 || dorsal > 99) errores.dorsal = "Ingresá un dorsal entre 1 y 99.";
    if (!form.posicion) errores.posicion = "Elegí la posición.";

    setErrors(errores);
    if (Object.keys(errores).length > 0) return;

    setErrorDePedido(null);
    asignar.mutate(
      { jugadorId: form.jugadorId, dorsal, posicion: form.posicion as PosicionJugador },
      { onSuccess: onClose, onError: (causa) => setErrorDePedido(extraerMensaje(causa, "No se pudo asignar al jugador.")) },
    );
  };

  return (
    <Modal
      closeLabel="Cerrar"
      description="El dorsal debe ser único dentro del plantel del equipo."
      footer={
        <>
          <Button onClick={onClose} type="button" variant="ghost">
            Cancelar
          </Button>
          <Button disabled={asignar.isPending} form="asignar-jugador-form" type="submit">
            Asignar
          </Button>
        </>
      }
      isOpen
      onClose={onClose}
      title="Asignar jugador"
    >
      <form className="grid gap-[18px]" id="asignar-jugador-form" noValidate onSubmit={submit}>
        <Field error={errors.jugadorId} id="asignar-jugador-select" label="Jugador">
          <select
            className={fieldControlClasses}
            onChange={(event) => {
              setForm((current) => ({ ...current, jugadorId: event.target.value }));
              setErrors((current) => ({ ...current, jugadorId: undefined }));
            }}
            value={form.jugadorId}
          >
            <option value="">Seleccionar jugador</option>
            {disponibles.map((jugador) => (
              <option key={jugador.id} value={jugador.id}>
                {`${jugador.apellido}, ${jugador.nombre}`}
              </option>
            ))}
          </select>
        </Field>
        {disponibles.length === 0 ? (
          <p className="m-0 text-[12px] text-vt-muted" role="status">
            No hay jugadores libres en el catálogo. Creá uno primero desde el listado de jugadores.
          </p>
        ) : null}
        <Field error={errors.dorsal} id="asignar-jugador-dorsal" label="Dorsal">
          <input
            className={fieldControlClasses}
            inputMode="numeric"
            max="99"
            min="1"
            onChange={(event) => {
              setForm((current) => ({ ...current, dorsal: event.target.value }));
              setErrors((current) => ({ ...current, dorsal: undefined }));
            }}
            step="1"
            type="number"
            value={form.dorsal}
          />
        </Field>
        <Field error={errors.posicion} id="asignar-jugador-posicion" label="Posición">
          <select
            className={fieldControlClasses}
            onChange={(event) => {
              setForm((current) => ({ ...current, posicion: event.target.value as PosicionJugador | "" }));
              setErrors((current) => ({ ...current, posicion: undefined }));
            }}
            value={form.posicion}
          >
            <option value="">Seleccionar posición</option>
            {posiciones.map((posicion) => (
              <option key={posicion.value} value={posicion.value}>{posicion.label}</option>
            ))}
          </select>
        </Field>
        {errorDePedido ? (
          <p aria-live="assertive" className="m-0 text-[13px] font-semibold text-vt-danger" role="alert">
            {errorDePedido}
          </p>
        ) : null}
      </form>
    </Modal>
  );
}

function ModalEditarMiembro({
  equipoId,
  miembro,
  onClose,
}: {
  equipoId: string;
  miembro: MiembroPlantelDTO;
  onClose: () => void;
}) {
  const [dorsal, setDorsal] = useState(String(miembro.dorsal));
  const [posicion, setPosicion] = useState<PosicionJugador>(miembro.posicion as PosicionJugador);
  const [errors, setErrors] = useState<{ dorsal?: string; posicion?: string }>({});
  const [errorDePedido, setErrorDePedido] = useState<string | null>(null);
  const editar = useEditarMiembro(equipoId);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const errores: { dorsal?: string; posicion?: string } = {};
    const numero = Number(dorsal);

    if (!dorsal.trim()) errores.dorsal = "Ingresá el dorsal.";
    else if (!Number.isInteger(numero) || numero < 1 || numero > 99) errores.dorsal = "Ingresá un dorsal entre 1 y 99.";

    setErrors(errores);
    if (Object.keys(errores).length > 0) return;

    setErrorDePedido(null);
    editar.mutate(
      { jugadorId: miembro.id, pedido: { dorsal: numero, posicion } },
      { onSuccess: onClose, onError: (causa) => setErrorDePedido(extraerMensaje(causa, "No se pudo guardar el cambio.")) },
    );
  };

  return (
    <Modal
      closeLabel="Cerrar"
      description={`${miembro.nombre} ${miembro.apellido}`}
      footer={
        <>
          <Button onClick={onClose} type="button" variant="ghost">
            Cancelar
          </Button>
          <Button disabled={editar.isPending} form="editar-miembro-form" type="submit">
            Guardar cambios
          </Button>
        </>
      }
      isOpen
      onClose={onClose}
      title="Editar integrante"
    >
      <form className="grid gap-[18px]" id="editar-miembro-form" noValidate onSubmit={submit}>
        <Field error={errors.dorsal} id="editar-miembro-dorsal" label="Dorsal">
          <input
            className={fieldControlClasses}
            inputMode="numeric"
            max="99"
            min="1"
            onChange={(event) => {
              setDorsal(event.target.value);
              setErrors((current) => ({ ...current, dorsal: undefined }));
            }}
            step="1"
            type="number"
            value={dorsal}
          />
        </Field>
        <Field error={errors.posicion} id="editar-miembro-posicion" label="Posición">
          <select
            className={fieldControlClasses}
            onChange={(event) => setPosicion(event.target.value as PosicionJugador)}
            value={posicion}
          >
            {posiciones.map((item) => (
              <option key={item.value} value={item.value}>{item.label}</option>
            ))}
          </select>
        </Field>
        {errorDePedido ? (
          <p aria-live="assertive" className="m-0 text-[13px] font-semibold text-vt-danger" role="alert">
            {errorDePedido}
          </p>
        ) : null}
      </form>
    </Modal>
  );
}

