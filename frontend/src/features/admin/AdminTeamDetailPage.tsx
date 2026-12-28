import { useNavigate, useParams } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import type { EquipoDTO } from "../../api/equipos";
import { useEditarEquipo, useEliminarEquipo } from "../../api/equipos";
import { extraerMensaje } from "../../api/types";
import { Badge } from "../../components/primitives/Badge";
import { Button } from "../../components/primitives/Button";
import { Card, CardBody } from "../../components/primitives/Card";
import { Field, fieldControlClasses } from "../../components/primitives/Field";
import { InfoRow } from "../../components/primitives/InfoRow";
import { Modal } from "../../components/primitives/Modal";
import { buttonClasses } from "../../components/primitives/buttonClasses";
import { LoadingState } from "../../components/states/StateBoundary";
import { filasPartidosEquipo } from "../public/datosPublicos";
import { teamPerformanceBadges } from "../public/TeamJourney";
import { useVistaEquipo } from "../public/vistaEquipo";
import { AdminTeamNotFound } from "./AdminTeamNotFound";
import { AdminTeamShell } from "./AdminTeamShell";

/**
 * The admin team detail's landing, i.e. the design's `Detalle` tab.
 *
 * Design: frontend/design/html/voleytrack-admin-ver-equipo.html — a 320px / 1fr grid whose
 * first card is `Perfil` (a plain `<h3>` over `.info-row`s) and whose second is
 * `Rendimiento <small>ÚLTIMOS 5</small>` (a `.card-h` over result pills).
 *
 * Los datos reales (M4.4): el perfil se arma con la identidad del backend (nombre del club,
 * entrenador y cantidad de integrantes del plantel); el rendimiento con los pills que
 * comparte la pantalla pública, derivados de los partidos del equipo y las pizarras de los
 * finalizados. El diseño lista `Sede` y `Torneo`, que el backend no publica (los torneos
 * están fuera del MVP), así que esas filas no se renderizan en lugar de imprimir valores
 * inventados. La lectura `x / partido` del prototipo necesitaba el agregado del detalle, que
 * tampoco existe: el card se queda con los pills.
 *
 * La pantalla agrega las acciones de edición y baja que el registro real exige: `Editar
 * equipo` abre el diálogo del `EditarEquipoDTO` (nombre del club y entrenador, los únicos
 * campos que el backend permite cambiar) y `Borrar equipo` pide confirmación antes del
 * DELETE, volviendo al listado.
 */
export function AdminTeamDetailPage() {
  const { id } = useParams({ strict: false }) as { id: string };
  const vista = useVistaEquipo(id);

  if (vista.equipo.error) return <AdminTeamNotFound mensaje={vista.equipo.error} />;
  if (vista.cargando || !vista.equipo.data) return <LoadingState />;

  const equipo = vista.equipo.data;
  const plantel = vista.plantel.data ?? [];
  const partidos = filasPartidosEquipo(vista.partidosDelEquipo, equipo.id, vista.pizarrasPorPartido);
  const badges = teamPerformanceBadges(partidos, equipo.id);

  return (
    <AdminTeamShell
      activeTab="overview"
      context={{ equipo, rosterCount: plantel.length }}
      headerActions={<AccionesEquipo equipo={equipo} />}
    >
      <section
        aria-label="Resumen del equipo"
        className="grid gap-4 min-[901px]:grid-cols-[320px_1fr]"
        data-testid="admin-team-overview-grid"
      >
        <Card padded={false}>
          <div className="p-[18px]">
            <h2 className="mb-3 text-[16px] font-black text-vt-text">Perfil</h2>
            <InfoRow label="Nombre" value={equipo.nombreClub} />
            <InfoRow label="Entrenador" value={equipo.entrenador ?? "—"} />
            <InfoRow label="Jugadores" value={String(plantel.length)} />
          </div>
        </Card>

        <Card padded={false}>
          <div className="flex items-center justify-between gap-3 border-b border-vt-border-2 px-[18px] py-[14px]">
            <div>
              <p className="m-0 font-mono text-[9px] font-extrabold uppercase tracking-[0.08em] text-vt-muted">
                ÚLTIMOS 5
              </p>
              <h2 className="m-0 text-[16px] font-black text-vt-text">Rendimiento</h2>
            </div>
            <Badge variant={equipo.activo ? "ok" : "default"}>{equipo.activo ? "Activo" : "Inactivo"}</Badge>
          </div>
          <CardBody data-testid="admin-team-performance-card-body">
            {badges.length > 0 ? (
              <ul aria-label="Últimos resultados" className="m-0 mb-[14px] flex list-none flex-wrap gap-2 p-0">
                {badges.map((badge) => (
                  <li key={badge.id}>
                    <Badge variant={badge.variant}>{badge.label}</Badge>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="m-0 text-[13px] text-vt-muted">No hay resultados registrados para este equipo.</p>
            )}
          </CardBody>
        </Card>
      </section>
    </AdminTeamShell>
  );
}

function AccionesEquipo({ equipo }: { equipo: EquipoDTO }) {
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  return (
    <>
      <button className={buttonClasses("primary")} onClick={() => setIsEditOpen(true)} type="button">
        Editar equipo
      </button>
      <button
        className={`${buttonClasses("surface")} border-vt-danger text-vt-danger hover:border-vt-danger`}
        onClick={() => setIsDeleteOpen(true)}
        type="button"
      >
        Borrar equipo
      </button>
      {isEditOpen ? (
        <ModalEditarEquipo equipo={equipo} onClose={() => setIsEditOpen(false)} />
      ) : null}
      {isDeleteOpen ? (
        <ModalBorrarEquipo equipo={equipo} onClose={() => setIsDeleteOpen(false)} />
      ) : null}
    </>
  );
}

type FormularioEquipo = {
  nombreClub: string;
  entrenador: string;
};

function ModalEditarEquipo({ equipo, onClose }: { equipo: EquipoDTO; onClose: () => void }) {
  const [form, setForm] = useState<FormularioEquipo>({
    nombreClub: equipo.nombreClub,
    entrenador: equipo.entrenador ?? "",
  });
  const [error, setError] = useState<string | null>(null);
  const editar = useEditarEquipo();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nombreClub = form.nombreClub.trim();

    if (!nombreClub) {
      setError("Ingresá el nombre del club.");
      return;
    }

    editar.mutate(
      {
        equipoId: equipo.id,
        pedido: { nombreClub, entrenador: form.entrenador.trim() || null },
      },
      {
        onSuccess: onClose,
        onError: (causa) => setError(extraerMensaje(causa, "No se pudo guardar el equipo.")),
      },
    );
  };

  return (
    <Modal
      closeLabel="Cerrar"
      description="Los únicos datos que el backend permite cambiar del equipo."
      footer={
        <>
          <Button onClick={onClose} type="button" variant="ghost">
            Cancelar
          </Button>
          <Button disabled={editar.isPending} form="editar-equipo-form" type="submit">
            Guardar cambios
          </Button>
        </>
      }
      isOpen
      onClose={onClose}
      title="Editar equipo"
    >
      <form className="grid gap-[18px] min-[901px]:grid-cols-2" id="editar-equipo-form" noValidate onSubmit={submit}>
        <Field
          className="col-span-full"
          error={error ?? undefined}
          id="editar-equipo-nombre"
          label="Nombre del club"
        >
          <input
            className={fieldControlClasses}
            onChange={(event) => {
              setForm((current) => ({ ...current, nombreClub: event.target.value }));
              setError(null);
            }}
            value={form.nombreClub}
          />
        </Field>
        <Field className="col-span-full" id="editar-equipo-entrenador" label="Entrenador">
          <input
            className={fieldControlClasses}
            onChange={(event) => setForm((current) => ({ ...current, entrenador: event.target.value }))}
            value={form.entrenador}
          />
        </Field>
      </form>
    </Modal>
  );
}

function ModalBorrarEquipo({ equipo, onClose }: { equipo: EquipoDTO; onClose: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const eliminar = useEliminarEquipo();
  const navigate = useNavigate();

  const confirmar = () => {
    eliminar.mutate(equipo.id, {
      onSuccess: () => {
        onClose();
        void navigate({ to: "/admin/teams" });
      },
      onError: (causa) => setError(extraerMensaje(causa, "No se pudo borrar el equipo.")),
    });
  };

  return (
    <Modal
      closeLabel="Cerrar"
      description="El equipo deja de estar disponible en la administración y en el sitio público."
      footer={
        <>
          <Button onClick={onClose} type="button" variant="ghost">
            Cancelar
          </Button>
          <Button
            className="border-vt-danger text-vt-danger hover:border-vt-danger"
            disabled={eliminar.isPending}
            onClick={confirmar}
            variant="surface"
          >
            Borrar definitivamente
          </Button>
        </>
      }
      isOpen
      onClose={onClose}
      title={`Borrar ${equipo.nombreClub}`}
    >
      <p className="m-0 text-[13px] text-vt-muted">
        Esta acción no se puede deshacer. Los partidos jugados por el equipo quedan en el historial.
      </p>
      {error ? (
        <p aria-live="assertive" className="mt-3 text-[13px] font-semibold text-vt-danger" role="alert">
          {error}
        </p>
      ) : null}
    </Modal>
  );
}
