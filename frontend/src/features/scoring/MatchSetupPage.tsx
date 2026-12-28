import { useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { usePlanteles, type MiembroPlantelDTO } from "../../api/equipos";
import { useInicioPartido, usePartido, usePizarra } from "../../api/partidos";
import {
  etiquetaPosicionCancha,
  POSICIONES_CANCHA,
  useCrearSet,
  useGuardarAlineacion,
  useIniciarPartido,
  useSeleccionarSaqueInicial,
  type InicioSetDTO,
  type JugadorEnPosicion,
} from "../../api/scoring";
import { extraerMensaje } from "../../api/types";
import { Badge } from "../../components/primitives/Badge";
import { Card } from "../../components/primitives/Card";
import { EmptyState } from "../../components/primitives/EmptyState";
import { PageHeader } from "../../components/primitives/PageHeader";
import { buttonClasses } from "../../components/primitives/buttonClasses";
import { ErrorState, LoadingState } from "../../components/states/StateBoundary";
import { NavigationLink as Link } from "../../components/navigation/NavigationLink";
import { PlayerSelectionModal } from "./PlayerSelectionModal";

/**
 * La preparación real del partido (RF-7 a RF-9): el flujo que el panel de
 * planillero abre para un partido programado o para el set siguiente de uno
 * en curso. Cada bloque de esta pantalla es un tramo del servicio:
 *
 * 1. **Set**: se crea con el alta de set y su identificador queda en la propia
 *    URL (`?set=`) para no perder el set creado al recargar; las alineaciones y
 *    el saque inicial deben confirmarse nuevamente si se recarga la página.
 * 2. **Alineaciones**: seis titulares por equipo, elegidos del plantel real,
 *    con una única posición de cancha por jugador; se guardan por equipo.
 * 3. **Saque inicial**: se registra el equipo que arranca sacando.
 * 4. **Inicio**: confirma el inicio del partido (o del set siguiente) y abre
 *    la planilla con el set en la URL.
 *
 * La vista previa de rotaciones del diseño se conserva, alimentada con las
 * asignaciones reales de esta pantalla.
 */

const ORDEN_POSICIONES = POSICIONES_CANCHA.map((posicion) => posicion.value);

type Asignaciones = Record<string, Record<number, string>>;
type ObjetivoAsignacion = { equipoId: string; posicion: number } | null;

type Consulta = { data?: unknown; isPending: boolean; error: unknown };

export function MatchSetupPage() {
  const location = useLocation() as { search: Record<string, unknown> };
  const navigate = useNavigate({ from: "/admin/matches/setup" });
  // El diseño pone el foco en el título al entrar a la preparación; la
  // referencia lo vuelve programáticamente enfocable.
  const headingRef = useRef<HTMLHeadingElement>(null);

  const partidoId = typeof location.search.partido === "string" ? location.search.partido : "";
  const setIdEnUrl = typeof location.search.set === "string" ? location.search.set : "";

  const partidoConsulta = usePartido(partidoId || undefined) as Consulta;
  const inicioConsulta = useInicioPartido(partidoId || undefined) as Consulta;
  const pizarraConsulta = usePizarra(partidoId || undefined) as Consulta;
  const partido = partidoConsulta.data as
    | { id: string; equipoLocalId: string; equipoLocalNombre: string; equipoVisitanteId: string; equipoVisitanteNombre: string; estado: string }
    | undefined;
  const inicio = inicioConsulta.data as
    | { cantSets: number; setsParaGanar: number; estado: string }
    | undefined;
  const pizarra = pizarraConsulta.data as { estadoSet: string | null } | undefined;

  const equipoLocalId = partido?.equipoLocalId ?? "";
  const equipoVisitanteId = partido?.equipoVisitanteId ?? "";
  const plantelesConsulta = usePlanteles(
    equipoLocalId && equipoVisitanteId ? [equipoLocalId, equipoVisitanteId] : [],
  );

  const crearSet = useCrearSet();
  const guardarAlineacion = useGuardarAlineacion();
  const seleccionarSaque = useSeleccionarSaqueInicial();
  const iniciarPartido = useIniciarPartido();

  const [setCreado, dejarSetCreado] = useState<InicioSetDTO | null>(null);
  const [asignaciones, setAsignaciones] = useState<Asignaciones>({});
  const [alineacionesGuardadas, setAlineacionesGuardadas] = useState<Record<string, boolean>>({});
  const [saqueElegido, setSaqueElegido] = useState<string | null>(null);
  const [saqueGuardado, setSaqueGuardado] = useState(false);
  const [objetivo, setObjetivo] = useState<ObjetivoAsignacion>(null);
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");

  const setId = setCreado?.setId ?? setIdEnUrl;
  const estado = partido?.estado ?? inicio?.estado ?? "";
  const setEnCurso = pizarra?.estadoSet === "EN_CURSO";

  const plantelDe = (equipoId: string): MiembroPlantelDTO[] => {
    const indice = [equipoLocalId, equipoVisitanteId].indexOf(equipoId);
    return indice >= 0 ? (plantelesConsulta[indice]?.data as MiembroPlantelDTO[] | undefined) ?? [] : [];
  };

  const cargandoPlanteles = plantelesConsulta.some((consulta) => consulta.isPending);

  const asignadosDe = (equipoId: string) => asignaciones[equipoId] ?? {};
  const jugadorAsignado = (equipoId: string, posicion: number) => {
    const jugadorId = asignadosDe(equipoId)[posicion];
    return jugadorId ? plantelDe(equipoId).find((miembro) => miembro.id === jugadorId) : undefined;
  };

  const posicionesAsignadas = (equipoId: string) =>
    ORDEN_POSICIONES.filter((posicion) => asignadosDe(equipoId)[posicion]).length;

  const alineacionCompleta = (equipoId: string) => posicionesAsignadas(equipoId) === ORDEN_POSICIONES.length;
  const ambasCompletas = [equipoLocalId, equipoVisitanteId].every(alineacionCompleta);

  const prepararSet = async () => {
    setError("");
    setMensaje("");
    try {
      const nuevo = (await crearSet.mutateAsync({ partidoId })) as InicioSetDTO;
      dejarSetCreado(nuevo);
      setAlineacionesGuardadas({});
      setSaqueGuardado(false);
      setSaqueElegido(null);
      setMensaje(`Set ${nuevo.numeroSet} creado con límite de ${nuevo.limitePuntos} puntos.`);
      // El identificador viaja en la URL: recargar no pierde la preparación.
      navigate({ search: (previa) => ({ ...previa, set: nuevo.setId }) });
    } catch (causa) {
      setError(extraerMensaje(causa, "No se pudo crear el set."));
    }
  };

  const asignar = (jugadorId: string) => {
    if (!objetivo) return;
    const asignados = asignadosDe(objetivo.equipoId);
    const ocupada = ORDEN_POSICIONES.find(
      (posicion) => posicion !== objetivo.posicion && asignados[posicion] === jugadorId,
    );
    if (ocupada !== undefined) return;
    setAsignaciones((actual) => ({
      ...actual,
      [objetivo.equipoId]: { ...actual[objetivo.equipoId], [objetivo.posicion]: jugadorId },
    }));
    setAlineacionesGuardadas((actual) => ({ ...actual, [objetivo.equipoId]: false }));
    setSaqueGuardado(false);
    setMensaje("");
    setObjetivo(null);
  };

  const quitarAsignacion = () => {
    if (!objetivo) return;
    setAsignaciones((actual) => {
      const delEquipo = { ...actual[objetivo.equipoId] };
      delete delEquipo[objetivo.posicion];
      return { ...actual, [objetivo.equipoId]: delEquipo };
    });
    setAlineacionesGuardadas((actual) => ({ ...actual, [objetivo.equipoId]: false }));
    setSaqueGuardado(false);
    setObjetivo(null);
  };

  const guardarAlineacionDe = async (equipoId: string) => {
    if (!setId || !alineacionCompleta(equipoId)) return;
    setError("");
    const titulares: JugadorEnPosicion[] = ORDEN_POSICIONES.map((posicion) => ({
      jugadorId: asignadosDe(equipoId)[posicion],
      posicionEnCancha: posicion,
    }));
    try {
      await guardarAlineacion.mutateAsync({ partidoId, setId, equipoId, titulares });
      setAlineacionesGuardadas((actual) => ({ ...actual, [equipoId]: true }));
      setMensaje("Alineación guardada.");
    } catch (causa) {
      setError(extraerMensaje(causa, "No se pudo guardar la alineación."));
    }
  };

  const registrarSaque = async () => {
    if (!setId || !saqueElegido) return;
    setError("");
    try {
      await seleccionarSaque.mutateAsync({ partidoId, setId, equipoId: saqueElegido });
      setSaqueGuardado(true);
      setMensaje("Saque inicial registrado.");
    } catch (causa) {
      setError(extraerMensaje(causa, "No se pudo registrar el saque inicial."));
    }
  };

  const comenzar = async () => {
    if (!setId || !ambasCompletas) return;
    setError("");
    try {
      const confirmacion = (await iniciarPartido.mutateAsync({ partidoId, setId })) as {
        mensaje: string;
      };
      setMensaje(confirmacion.mensaje);
      navigate({
        to: `/admin/matches/${partidoId}/scoring`,
        search: { set: setId },
      });
    } catch (causa) {
      setError(extraerMensaje(causa, "No se pudo iniciar el partido."));
    }
  };

  const equipos = useMemo(
    () => [
      { id: equipoLocalId, nombre: partido?.equipoLocalNombre ?? "", lado: "Local" },
      { id: equipoVisitanteId, nombre: partido?.equipoVisitanteNombre ?? "", lado: "Visitante" },
    ],
    [equipoLocalId, equipoVisitanteId, partido?.equipoLocalNombre, partido?.equipoVisitanteNombre],
  );

  if (!partidoId) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Planillero"
          headingRef={headingRef}
          title="Preparación del partido"
        />
        <Card padded={false}>
          <EmptyState
            description="Elegí un partido programado desde el panel de planillero para preparar la planilla."
            title="Sin partido seleccionado"
          />
          <div className="px-5 pb-[18px]">
            <Link className={buttonClasses("ghost")} to="/planillero">
              Ir al panel de planillero
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  if (partidoConsulta.isPending || inicioConsulta.isPending || cargandoPlanteles) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Planillero"
          headingRef={headingRef}
          title="Preparación del partido"
        />
        <LoadingState />
      </div>
    );
  }

  if (partidoConsulta.error || inicioConsulta.error || !partido) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Planillero"
          headingRef={headingRef}
          title="Preparación del partido"
        />
        <ErrorState />
        <p className="text-center text-[13px] text-vt-danger">
          {extraerMensaje(partidoConsulta.error ?? inicioConsulta.error, "El partido no está disponible.")}
        </p>
      </div>
    );
  }

  const puedePreparar = estado === "PROGRAMADO" || estado === "EN_CURSO";

  if (!puedePreparar) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Planillero"
          headingRef={headingRef}
          title="Preparación del partido"
        />
        <Card padded={false}>
          <EmptyState
            description="Este partido ya finalizó. Podés revisar su resumen con las estadísticas reales."
            title="Partido finalizado"
          />
          <div className="px-5 pb-[18px]">
            <Link className={buttonClasses("ghost")} to={`/admin/matches/${partidoId}/summary`}>
              Ver resumen
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  if (setEnCurso) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Planillero"
          headingRef={headingRef}
          title="Preparación del partido"
        />
        <Card padded={false}>
          <EmptyState
            description="Hay un set en curso en este partido. Continuá la anotación desde la planilla."
            title="Set en curso"
          />
          <div className="px-5 pb-[18px]">
            <Link className={buttonClasses("ghost")} to={`/admin/matches/${partidoId}/scoring`}>
              Abrir planilla
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  const equipoObjetivo = objetivo ? equipos.find((equipo) => equipo.id === objetivo.equipoId) : undefined;

  return (
    <div className="space-y-6">
      <PageHeader
        description={`${partido.equipoLocalNombre} contra ${partido.equipoVisitanteNombre}${
          inicio ? ` · al mejor de ${inicio.cantSets} sets` : ""
        }`}
        eyebrow="Planillero"
        headingRef={headingRef}
        title="Preparación del partido"
      />

      <Card className="border-vt-border p-5" variant="raised">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-vt-muted">Contexto del partido</p>
            <h2 className="mt-2 text-xl font-bold text-vt-text">
              {partido.equipoLocalNombre} vs {partido.equipoVisitanteNombre}
            </h2>
            <p className="mt-1 text-sm text-vt-muted">
              {inicio
                ? `Se gana con ${inicio.setsParaGanar} sets de ${inicio.cantSets}.`
                : "Configuración del partido."}
            </p>
          </div>
          <Badge tone={estado === "EN_CURSO" ? "success" : "muted"}>
            {estado === "EN_CURSO" ? "En curso" : "Programado"}
          </Badge>
        </div>
      </Card>

      {/* 1. Set */}
      <Card className="border-vt-border p-5" variant="raised">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-vt-muted">Paso 1</p>
            <h2 className="mt-2 text-xl font-bold text-vt-text">Set</h2>
            <p className="mt-1 text-sm text-vt-muted">
              {setCreado
                ? `Set ${setCreado.numeroSet}${setCreado.esTieBreak ? " (tie-break)" : ""} con límite de ${setCreado.limitePuntos} puntos.`
                : setId
                  ? "Set activo en la URL: si recargaste la página, volvé a cargar y guardar las alineaciones y el saque inicial antes de iniciar."
                  : estado === "EN_CURSO"
                    ? "Creá el set siguiente para continuar la anotación."
                    : "Creá el primer set del partido."}
            </p>
          </div>
          {!setId ? (
            <button
              aria-label="Crear set"
              className={`${buttonClasses("primary")} disabled:cursor-not-allowed disabled:opacity-60`}
              data-testid="setup-crear-set"
              disabled={crearSet.isPending}
              onClick={prepararSet}
              type="button"
            >
              Crear set
            </button>
          ) : (
            <Badge tone="accent">{setId ? "Set listo" : "Sin set"}</Badge>
          )}
        </div>
      </Card>

      {/* 2. Alineaciones */}
      <div className="grid gap-4 xl:grid-cols-2">
        {equipos.map((equipo) => (
          <Card className="border-vt-border p-5" key={equipo.id} variant="raised">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-[0.18em] text-vt-muted">Alineación titular</p>
                <h2 className="mt-2 text-xl font-bold text-vt-text">{`Alineación titular - ${equipo.nombre}`}</h2>
              </div>
              <Badge tone="muted">{equipo.lado}</Badge>
            </div>
            <div aria-label={`Posiciones de ${equipo.nombre}`} className="mt-5 grid gap-2 sm:grid-cols-2" role="group">
              {ORDEN_POSICIONES.map((posicion) => {
                const miembro = jugadorAsignado(equipo.id, posicion);
                return (
                  <button
                    aria-label={`Asignar jugador a ${equipo.nombre}, posición ${posicion}`}
                    aria-pressed={Boolean(miembro)}
                    className={`flex min-h-12 items-center justify-between gap-3 rounded-lg border px-3 py-2 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vt-accent ${
                      miembro
                        ? "border-vt-accent bg-vt-accent/15 text-vt-text"
                        : "border-vt-border bg-vt-surface text-vt-muted hover:border-vt-accent"
                    }`}
                    data-testid={`setup-position-${equipo.id}-${posicion}`}
                    key={posicion}
                    onClick={() => {
                      setObjetivo({ posicion, equipoId: equipo.id });
                    }}
                    type="button"
                  >
                    <span>{`${etiquetaPosicionCancha(posicion)}: ${miembro ? `${miembro.nombre} ${miembro.apellido}` : "Seleccionar"}`}</span>
                    {miembro ? (
                      <span className="shrink-0 text-xs text-vt-muted">#{miembro.dorsal}</span>
                    ) : null}
                  </button>
                );
              })}
            </div>
            <div className="mt-5 flex items-center justify-between gap-3">
              <p className="text-sm text-vt-muted">
                {posicionesAsignadas(equipo.id)} de {ORDEN_POSICIONES.length} posiciones asignadas
              </p>
              <button
                aria-label={`Guardar alineación de ${equipo.nombre}`}
                className={`${buttonClasses("surface")} disabled:cursor-not-allowed disabled:opacity-60`}
                data-testid={`setup-guardar-alineacion-${equipo.id}`}
                disabled={!setId || !alineacionCompleta(equipo.id) || guardarAlineacion.isPending}
                onClick={() => guardarAlineacionDe(equipo.id)}
                type="button"
              >
                {alineacionesGuardadas[equipo.id] ? "Alineación guardada" : "Guardar alineación"}
              </button>
            </div>
          </Card>
        ))}
      </div>

      {/* Vista previa de rotaciones (diseño), con las asignaciones reales. */}
      <Card aria-labelledby="rotation-preview-title" className="border-vt-border p-5" variant="raised">
        <h2 className="text-lg font-bold text-vt-text" id="rotation-preview-title">Vista previa de rotaciones</h2>
        <p className="mt-1 text-sm text-vt-muted">
          Revisá la posición de cada titular antes de guardar las alineaciones.
        </p>
        <div
          aria-label="Cancha de vóley con dos mitades, red central, líneas de ataque y seis posiciones por equipo"
          className="relative mt-5 overflow-hidden rounded-xl border-2 border-vt-border bg-vt-surface p-3 sm:p-4"
          data-testid="rotation-court"
          role="img"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-3 top-1/2 z-20 h-1 -translate-y-1/2 bg-vt-accent md:inset-y-3 md:left-1/2 md:right-auto md:top-3 md:h-auto md:w-1 md:-translate-x-1/2 md:translate-y-0"
            data-testid="court-net"
          />
          <div className="relative grid gap-4 md:grid-cols-2 md:gap-0">
            {equipos.map((equipo, indice) => (
              <div
                className={`relative min-h-[22rem] rounded-xl border-2 border-vt-accent/40 bg-vt-panel/40 p-3 sm:p-4 ${
                  indice === 0 ? "md:rounded-l-xl md:rounded-r-none md:border-r-0" : "md:rounded-l-none md:rounded-r-xl md:border-l-0"
                }`}
                data-testid={`court-half-${equipo.id}`}
                key={equipo.id}
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-4 top-[42%] z-10 border-t-2 border-dashed border-vt-accent/70"
                  data-testid={`court-attack-line-${equipo.id}`}
                />
                <div className="relative z-10 flex items-center justify-between gap-2 text-xs font-bold uppercase tracking-[0.12em] text-vt-muted">
                  <span>{equipo.nombre}</span>
                  <span>{indice === 0 ? "Local" : "Visitante"}</span>
                </div>
                <div className="relative z-10 mt-4 grid h-[17rem] grid-cols-3 grid-rows-2 gap-2">
                  {ORDEN_POSICIONES.map((posicion) => {
                    const miembro = jugadorAsignado(equipo.id, posicion);
                    return (
                      <div
                        aria-label={`${etiquetaPosicionCancha(posicion)}: ${miembro ? `${miembro.nombre} ${miembro.apellido}` : "Sin asignar"}`}
                        className="flex min-w-0 items-center justify-center rounded-lg border border-vt-border/70 bg-vt-surface/90 p-2 text-center"
                        data-testid={`court-position-${equipo.id}-${posicion}`}
                        key={posicion}
                      >
                        <div className="min-w-0">
                          <span className="mx-auto flex size-8 items-center justify-center rounded-full bg-vt-accent text-xs font-bold text-vt-background">
                            {posicion}
                          </span>
                          <span className="mt-2 block truncate text-[11px] text-vt-text">
                            {miembro ? `${miembro.nombre} ${miembro.apellido}` : "Sin asignar"}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <span className="absolute left-1/2 top-[42%] z-10 -translate-x-1/2 -translate-y-1/2 bg-vt-panel px-1 text-[10px] uppercase tracking-[0.12em] text-vt-muted">
                  Línea de ataque
                </span>
              </div>
            ))}
          </div>
        </div>
      </Card>

      {/* 3. Saque inicial */}
      <Card className="border-vt-border p-5" variant="raised">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-vt-muted">Paso 2</p>
            <h2 className="mt-2 text-xl font-bold text-vt-text">Saque inicial</h2>
            <p className="mt-1 text-sm text-vt-muted">Elegí el equipo que arranca sacando este set.</p>
          </div>
          <div aria-label="Equipo que saca primero" className="grid gap-2 sm:grid-cols-2" role="group">
            {equipos.map((equipo) => (
              <button
                aria-label={`Saque inicial de ${equipo.nombre}`}
                aria-pressed={saqueElegido === equipo.id}
                className={`min-h-12 rounded-lg border px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vt-accent ${
                  saqueElegido === equipo.id
                    ? "border-vt-accent bg-vt-accent/15 text-vt-text"
                    : "border-vt-border bg-vt-surface text-vt-muted hover:border-vt-accent"
                }`}
                data-testid={`setup-saque-${equipo.id}`}
                disabled={!setId}
                key={equipo.id}
                onClick={() => {
                  setSaqueElegido(equipo.id);
                  setSaqueGuardado(false);
                }}
                type="button"
              >
                {equipo.nombre}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-4 flex justify-end">
          <button
            aria-label="Registrar saque inicial"
            className={`${buttonClasses("surface")} disabled:cursor-not-allowed disabled:opacity-60`}
            data-testid="setup-registrar-saque"
            disabled={!setId || !saqueElegido || saqueGuardado || seleccionarSaque.isPending}
            onClick={registrarSaque}
            type="button"
          >
            {saqueGuardado ? "Saque registrado" : "Registrar saque inicial"}
          </button>
        </div>
      </Card>

      {/* 4. Inicio */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p
          aria-atomic="true"
          aria-live="polite"
          className="text-sm font-semibold text-vt-muted"
          id="setup-actions-status"
          role="status"
        >
          {error ? error : mensaje ? mensaje : "Completá el set, las alineaciones y el saque inicial."}
        </p>
        <button
          aria-label={estado === "EN_CURSO" ? "Iniciar siguiente set" : "Iniciar partido"}
          className={`${buttonClasses("primary")} disabled:cursor-not-allowed disabled:opacity-50`}
          data-testid="setup-iniciar-partido"
          disabled={
            !setId ||
            !ambasCompletas ||
            iniciarPartido.isPending ||
            !alineacionesGuardadas[equipoLocalId] ||
            !alineacionesGuardadas[equipoVisitanteId] ||
            !saqueGuardado
          }
          onClick={comenzar}
          type="button"
        >
          {estado === "EN_CURSO" ? "Iniciar siguiente set" : "Iniciar partido"}
        </button>
      </div>

      <PlayerSelectionModal
        asignados={objetivo ? asignadosDe(objetivo.equipoId) : {}}
        equipoNombre={equipoObjetivo?.nombre ?? ""}
        isOpen={Boolean(objetivo && equipoObjetivo)}
        jugadores={objetivo ? plantelDe(objetivo.equipoId) : []}
        onClose={() => setObjetivo(null)}
        onQuitar={quitarAsignacion}
        onSeleccionar={asignar}
        posicion={objetivo?.posicion ?? null}
      />
    </div>
  );
}
