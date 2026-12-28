import { useState } from "react";
import { useLocation, useNavigate, useParams } from "@tanstack/react-router";
import { useEquiposPartido, usePizarra } from "../../api/partidos";
import {
  esFundamentoValido,
  etiquetaFundamento,
  useConfirmarPunto,
  useOpcionesPunto,
  type Fundamento,
} from "../../api/scoring";
import { extraerMensaje } from "../../api/types";
import { Badge } from "../../components/primitives/Badge";
import { Card } from "../../components/primitives/Card";
import { EmptyState } from "../../components/primitives/EmptyState";
import { PageHeader } from "../../components/primitives/PageHeader";
import { Button } from "../../components/primitives/Button";
import { buttonClasses } from "../../components/primitives/buttonClasses";
import { NavigationLink as Link } from "../../components/navigation/NavigationLink";
import { LoadingState } from "../../components/states/StateBoundary";

/**
 * El registro de un punto contra el servicio (RF-10): equipo → jugador en
 * cancha → fundamento del dominio → confirmación. Las cuatro etapas del
 * diseño conservan sus identificadores en la URL (`?step=`, `?equipo=`) y el
 * set activo llega por la planilla (`?set=`), porque las opciones de punto
 * del servicio viven por set y equipo.
 */

type Consulta = { data?: unknown; isPending: boolean; error: unknown };

const PASOS = [
  { id: "point-step-team", label: "Seleccionar equipo que anota", description: "Elegí el equipo que ganó este punto." },
  { id: "point-step-action", label: "Seleccionar jugador", description: "Elegí quién anotó el punto para ese equipo." },
  { id: "point-step-type", label: "Seleccionar tipo de punto", description: "Elegí el fundamento que describe la acción." },
  { id: "point-step-confirm", label: "Revisar y confirmar punto", description: "Revisá el punto antes de confirmarlo." },
] as const;

type PasoId = (typeof PASOS)[number]["id"];

export function PointEntryPage() {
  const location = useLocation() as { search: Record<string, unknown> };
  const navigate = useNavigate({ from: "/admin/matches/$id/point-entry" });
  const { id } = useParams({ strict: false }) as { id: string };

  const setIdDesdeUrl = typeof location.search.set === "string" ? location.search.set : "";
  const pizarraConsulta = usePizarra(id) as Consulta;
  const setId =
    (pizarraConsulta.data as { setActual?: { setId?: string } | null } | undefined)?.setActual
      ?.setId ||
    setIdDesdeUrl ||
    "";

  const equiposConsulta = useEquiposPartido(id) as Consulta;
  const equipos = equiposConsulta.data as
    | { local: { id: string; nombre: string }; visitante: { id: string; nombre: string } }
    | undefined;

  const equipoInicial = typeof location.search.equipo === "string" ? location.search.equipo : "";
  const [pasoIndex, setPasoIndex] = useState(() => {
    const pasoBuscado = PASOS.findIndex((item) => item.id === location.search.step);
    if (pasoBuscado >= 0) return pasoBuscado;
    // El atajo de la planilla llega con el equipo ya elegido: arranca en la
    // selección de jugador.
    return equipoInicial ? 1 : 0;
  });
  const [equipoId, setEquipoId] = useState(equipoInicial);
  const paso = PASOS[pasoIndex].id;
  const [jugadorId, setJugadorId] = useState("");
  const [fundamento, setFundamento] = useState<Fundamento | "">("");
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");

  const opciones = useOpcionesPunto(setId || undefined, equipoId || undefined) as Consulta;
  const opcionesPunto = opciones.data as
    | { equipoId: string; equipoNombre: string; jugadores: { id: string; nombre: string; apellido: string; dorsal: number; enCancha: boolean }[]; Fundamentos: string[] }
    | undefined;
  const confirmarPunto = useConfirmarPunto();

  const equipoElegido = equipos
    ? [{ id: equipos.local.id, nombre: equipos.local.nombre, lado: "Local" },
       { id: equipos.visitante.id, nombre: equipos.visitante.nombre, lado: "Visita" }].find(
        (equipo) => equipo.id === equipoId,
      )
    : undefined;

  const jugadorElegido = opcionesPunto?.jugadores.find((jugador) => jugador.id === jugadorId);
  const fundamentos = (opcionesPunto?.Fundamentos ?? []).filter(esFundamentoValido);

  const puedeAvanzar =
    pasoIndex === 0
      ? equipoId !== ""
      : pasoIndex === 1
        ? jugadorId !== ""
        : pasoIndex === 2
          ? fundamento !== ""
          : equipoId !== "" && jugadorId !== "" && fundamento !== "";

  const irAPaso = (pasoId: PasoId) => {
    setMensaje("");
    setError("");
    setPasoIndex(PASOS.findIndex((item) => item.id === pasoId));
    navigate({ search: (previous) => ({ ...previous, step: pasoId }) });
  };

  const elegirEquipo = (nuevoEquipoId: string) => {
    if (equipoId !== nuevoEquipoId) {
      setJugadorId("");
      setFundamento("");
      setMensaje("");
      setError("");
    }
    setEquipoId(nuevoEquipoId);
    setPasoIndex(1);
    navigate({ search: (previous) => ({ ...previous, equipo: nuevoEquipoId, step: PASOS[1].id }) });
  };

  const avanzar = async () => {
    if (!puedeAvanzar) return;
    if (pasoIndex < PASOS.length - 1) {
      irAPaso(PASOS[pasoIndex + 1].id);
      return;
    }
    setError("");
    try {
      const confirmacion = (await confirmarPunto.mutateAsync({
        partidoId: id,
        pedido: { equipoId, jugadorId, fundamento: fundamento as Fundamento },
      })) as { mensaje: string };
      setMensaje(confirmacion.mensaje);
    } catch (causa) {
      setError(extraerMensaje(causa, "No se pudo registrar el punto."));
    }
  };

  const reiniciar = () => {
    setEquipoId("");
    setJugadorId("");
    setFundamento("");
    setMensaje("");
    setError("");
    irAPaso(PASOS[0].id);
  };

  if (!setId) {
    if (pizarraConsulta.isPending) {
      return (
        <div className="space-y-6">
          <PageHeader
            description="El registro de puntos necesita el set activo que deja la preparación."
            eyebrow="Planillero"
            title="Anotar punto"
          />
          <LoadingState />
        </div>
      );
    }
    return (
      <div className="space-y-6">
        <PageHeader
          description="El registro de puntos necesita el set activo que deja la preparación."
          eyebrow="Planillero"
          title="Anotar punto"
        />
        <Card padded={false}>
          <EmptyState
            description="Volvé a la planilla del partido para retomar el set en curso."
            title="Sin set activo"
          />
          <div className="px-5 pb-[18px]">
            <Link className={buttonClasses("ghost")} to={`/admin/matches/${id}/scoring`}>
              Volver a la planilla
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  if (equiposConsulta.isPending || (equipoId && opciones.isPending)) {
    return (
      <div className="space-y-6">
        <PageHeader
          description="El registro de puntos necesita el set activo que deja la preparación."
          eyebrow="Planillero"
          title="Anotar punto"
        />
        <LoadingState />
      </div>
    );
  }

  if (equiposConsulta.error || !equipos) {
    return (
      <div className="space-y-6">
        <PageHeader
          description="El registro de puntos necesita el set activo que deja la preparación."
          eyebrow="Planillero"
          title="Anotar punto"
        />
        <Card padded={false}>
          <EmptyState
            description={extraerMensaje(equiposConsulta.error, "El partido no está disponible.")}
            title="No se pudo cargar el partido"
          />
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        description={PASOS[pasoIndex].description}
        eyebrow="Planillero"
        title="Anotar punto"
      />
      <nav aria-label="Progreso del registro de punto">
        <ol className="grid gap-2 sm:grid-cols-4">
          {PASOS.map((pasoDefinido, index) => {
            const esActual = index === pasoIndex;
            const completado = index < pasoIndex;
            return (
              <li key={pasoDefinido.id}>
                <button
                  aria-current={esActual ? "step" : undefined}
                  aria-label={`Paso ${index + 1}: ${pasoDefinido.label}`}
                  className={`flex min-h-12 w-full items-center gap-3 rounded-lg border px-3 py-2 text-left text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vt-accent ${
                    esActual
                      ? "border-vt-accent bg-vt-accent/15 text-vt-accent"
                      : completado
                        ? "border-vt-success/40 bg-vt-success/10 text-vt-success hover:border-vt-accent"
                        : "border-vt-border bg-vt-surface text-vt-muted"
                  }`}
                  disabled={index > pasoIndex}
                  onClick={() => {
                    if (index <= pasoIndex) irAPaso(pasoDefinido.id);
                  }}
                  type="button"
                >
                  <span aria-hidden="true" className="flex size-6 shrink-0 items-center justify-center rounded-full border border-current text-[10px]">
                    {index + 1}
                  </span>
                  <span>{pasoDefinido.label}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      <Card className="border-vt-border p-5" variant="raised">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-vt-muted">
              Paso {pasoIndex + 1} de {PASOS.length}
            </p>
            <h2 className="mt-2 text-xl font-bold text-vt-text">{PASOS[pasoIndex].label}</h2>
            <p className="mt-1 text-sm text-vt-muted">{PASOS[pasoIndex].description}</p>
          </div>
          <Badge tone={mensaje ? "success" : "accent"}>{mensaje ? "Registrado" : "En curso"}</Badge>
        </div>
      </Card>

      {paso === "point-step-team" && (
        <Card className="border-vt-border p-5" variant="raised">
          <p className="text-sm text-vt-muted">Seleccioná el equipo que ganó este punto.</p>
          <div aria-label="Equipos que pueden anotar" className="mt-5 grid gap-4 sm:grid-cols-2" role="group">
            {[
              { id: equipos.local.id, nombre: equipos.local.nombre, lado: "Local" },
              { id: equipos.visitante.id, nombre: equipos.visitante.nombre, lado: "Visita" },
            ].map((equipo) => (
              <button
                aria-label={`Seleccionar ${equipo.nombre}`}
                aria-pressed={equipoId === equipo.id}
                className={`min-h-28 rounded-xl border p-5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vt-accent ${
                  equipoId === equipo.id
                    ? "border-vt-accent bg-vt-accent text-vt-background"
                    : "border-vt-border bg-vt-surface text-vt-text hover:border-vt-accent"
                }`}
                key={equipo.id}
                onClick={() => elegirEquipo(equipo.id)}
                type="button"
              >
                <span className="block text-xs font-bold uppercase tracking-[0.18em] opacity-70">{equipo.lado}</span>
                <span className="mt-2 block text-lg font-bold">{equipo.nombre}</span>
              </button>
            ))}
          </div>
        </Card>
      )}

      {paso === "point-step-action" && (
        <Card className="border-vt-border p-5" variant="raised">
          <p className="text-sm text-vt-muted">
            {equipoElegido
              ? `Jugadores en cancha de ${equipoElegido.nombre}:`
              : "Primero seleccioná el equipo que anota."}
          </p>
          {equipoElegido ? (
            opciones.error ? (
              <p className="mt-5 rounded-lg border border-vt-border bg-vt-surface p-4 text-sm text-vt-danger">
                {extraerMensaje(opciones.error, "No se pudieron leer los jugadores del set.")}
              </p>
            ) : (
              <div aria-label={`Jugadores en cancha de ${equipoElegido.nombre}`} className="mt-5 grid gap-3 sm:grid-cols-2" role="group">
                {(opcionesPunto?.jugadores ?? []).length > 0 ? opcionesPunto!.jugadores.map((jugador) => (
                  <button
                    aria-label={`Seleccionar ${jugador.nombre} ${jugador.apellido}`}
                    aria-pressed={jugadorId === jugador.id}
                    className={`flex min-h-20 items-center justify-between rounded-xl border p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vt-accent ${
                      jugadorId === jugador.id
                        ? "border-vt-accent bg-vt-accent text-vt-background"
                        : "border-vt-border bg-vt-surface text-vt-text hover:border-vt-accent"
                    }`}
                    key={jugador.id}
                    onClick={() => {
                      setJugadorId(jugador.id);
                      setMensaje("");
                      setError("");
                    }}
                    type="button"
                  >
                    <span>
                      <span className="block font-semibold">{jugador.nombre} {jugador.apellido}</span>
                      <span className="mt-1 block text-xs opacity-75">#{jugador.dorsal}</span>
                    </span>
                    <span aria-hidden="true" className="text-lg">{jugadorId === jugador.id ? "✓" : "→"}</span>
                  </button>
                )) : (
                  <p className="rounded-lg border border-vt-border bg-vt-surface p-4 text-sm text-vt-muted">
                    No hay jugadores en cancha para este equipo en este set.
                  </p>
                )}
              </div>
            )
          ) : null}
        </Card>
      )}

      {paso === "point-step-type" && (
        <Card className="border-vt-border p-5" variant="raised">
          <p className="text-sm text-vt-muted">Elegí el fundamento que describe la acción.</p>
          <div aria-label="Tipos de punto" className="mt-5 grid gap-3 sm:grid-cols-2" role="group">
            {fundamentos.map((nombre) => (
              <button
                aria-label={`Seleccionar tipo de punto: ${etiquetaFundamento(nombre)}`}
                aria-pressed={fundamento === nombre}
                className={`min-h-14 rounded-xl border px-4 py-3 text-left text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vt-accent ${
                  fundamento === nombre
                    ? "border-vt-accent bg-vt-accent text-vt-background"
                    : "border-vt-border bg-vt-surface text-vt-text hover:border-vt-accent"
                }`}
                key={nombre}
                onClick={() => {
                  setFundamento(nombre as Fundamento);
                  setMensaje("");
                  setError("");
                }}
                type="button"
              >
                {etiquetaFundamento(nombre)}
              </button>
            ))}
          </div>
        </Card>
      )}

      {paso === "point-step-confirm" && (
        <Card className="border-vt-border p-5" variant="raised">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-vt-muted">Punto a registrar</p>
          <p className="mt-3 text-xl font-bold text-vt-text">
            {equipoElegido?.nombre ?? "Equipo sin seleccionar"} +1
          </p>
          <dl className="mt-5 grid gap-3 border-t border-vt-border pt-4 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-vt-muted">Equipo que anota</dt>
              <dd className="mt-1 font-semibold text-vt-text">{equipoElegido?.nombre ?? "Sin seleccionar"}</dd>
            </div>
            <div>
              <dt className="text-vt-muted">Jugador</dt>
              <dd className="mt-1 font-semibold text-vt-text">
                {jugadorElegido ? `${jugadorElegido.nombre} ${jugadorElegido.apellido}` : "Sin seleccionar"}
              </dd>
            </div>
            <div>
              <dt className="text-vt-muted">Tipo de punto</dt>
              <dd className="mt-1 font-semibold text-vt-text">
                {fundamento ? etiquetaFundamento(fundamento) : "Sin seleccionar"}
              </dd>
            </div>
          </dl>
        </Card>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <Button aria-label="Paso anterior" disabled={pasoIndex === 0} onClick={() => irAPaso(PASOS[Math.max(pasoIndex - 1, 0)].id)} variant="ghost">
            Anterior
          </Button>
          <Link className={buttonClasses("ghost")} search={{ set: setId }} to={`/admin/matches/${id}/scoring`}>
            Volver a la planilla
          </Link>
        </div>
        {mensaje && pasoIndex === PASOS.length - 1 ? (
          <Button aria-label="Anotar otro punto" onClick={reiniciar} variant="surface">
            Anotar otro punto
          </Button>
        ) : (
          <Button
            aria-label={pasoIndex === PASOS.length - 1 ? "Confirmar punto" : "Siguiente paso"}
            disabled={!puedeAvanzar || confirmarPunto.isPending || (Boolean(mensaje) && pasoIndex === PASOS.length - 1)}
            onClick={avanzar}
          >
            {pasoIndex === PASOS.length - 1 ? "Confirmar punto" : "Siguiente"}
          </Button>
        )}
      </div>

      <p
        aria-atomic="true"
        aria-live="polite"
        className={`text-sm font-semibold ${error ? "text-vt-danger" : mensaje ? "text-vt-success" : "text-vt-muted"}`}
        role="status"
      >
        {error || mensaje}
      </p>
    </div>
  );
}
