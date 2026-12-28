import { useState } from "react";
import { useLocation, useNavigate, useParams } from "@tanstack/react-router";
import { etiquetaPosicion as etiquetaPosicionPlantel, usePlantel } from "../../api/equipos";
import {
  useOpcionesPunto,
  useRegistrarSustitucion,
} from "../../api/scoring";
import { extraerMensaje } from "../../api/types";
import { usePizarraEnVivo } from "../../api/pizarra";
import { Badge } from "../../components/primitives/Badge";
import { PageHeader } from "../../components/primitives/PageHeader";
import { Modal } from "../../components/primitives/Modal";
import { buttonClasses } from "../../components/primitives/buttonClasses";
import { NavigationLink as Link } from "../../components/navigation/NavigationLink";
import { LoadingState } from "../../components/states/StateBoundary";

/**
 * La planilla en vivo (RF-10, RF-12, RF-14): el marcador y los eventos llegan
 * del cuadro en vivo de la pizarra (el enlace de pizarra con respaldo del
 * snapshot), y cada acción de la planilla golpea los extremos reales.
 *
 * El identificador del set activo viaja en la URL (`?set=`): la preparación lo
 * deja al iniciar el partido y la propia planilla al pasar al set siguiente.
 * Sin ese identificador la planilla se ve, pero la anotación y las
 * sustituciones se deshabilitan y se ofrece volver a la preparación: la
 * proyección del partido no publica el set en curso, así que la pantalla no
 * adivina lo que el servicio no dice.
 */


const palabraEstadoSet = (estado: string | null): string => {
  if (estado === "EN_CURSO") return "En curso";
  if (estado === "FINALIZADO") return "Finalizado";
  if (estado === "PENDIENTE") return "Pendiente";
  return "—";
};

export function ScoringConsolePage() {
  const location = useLocation() as { search: Record<string, unknown> };
  const navigate = useNavigate({ from: "/admin/matches/$id/scoring" });
  const { id } = useParams({ strict: false }) as { id: string };

  const setId = typeof location.search.set === "string" ? location.search.set : "";
  const esSustitucionAbierta = location.search.modal === "substitution";

  const enVivo = usePizarraEnVivo(id);
  const pizarra = enVivo.pizarra;

  const setSustitucionAbierta = (abierta: boolean) => {
    navigate({
      search: (previous) => {
        const next = { ...previous };
        if (abierta) {
          next.modal = "substitution";
        } else {
          delete next.modal;
        }
        return next;
      },
    });
  };

  const puntoHabilitado =
    Boolean(pizarra) &&
    pizarra?.estadoPartido === "EN_CURSO" &&
    pizarra?.estadoSet === "EN_CURSO" &&
    setId !== "";

  const setTerminado = pizarra?.estadoSet === "FINALIZADO";

  return (
    <div className="space-y-6">
      <PageHeader
        actions={
          pizarra ? (
            <Badge tone={pizarra.estadoPartido === "EN_CURSO" ? "success" : "default"}>
              {pizarra.estadoPartido === "EN_CURSO"
                ? `En vivo · set ${palabraEstadoSet(pizarra.estadoSet)}`
                : pizarra.estadoPartido === "FINALIZADO"
                  ? "Finalizado"
                  : "Programado"}
            </Badge>
          ) : undefined
        }
        description="Marcador y eventos en vivo desde la pizarra. Los registros se confirman contra el servicio."
        eyebrow="Planillero"
        title="Planilla en vivo"
      />

      {!enVivo.pizarra && enVivo.estadoConexion !== "en_vivo" ? (
        <LoadingState />
      ) : !pizarra ? null : (
        <div className="space-y-6">
          <p aria-atomic="true" aria-live="polite" className="sr-only" role="status">
            {enVivo.estadoConexion === "en_vivo"
              ? "Planilla en vivo conectada."
              : "Sin enlace en vivo: se consulta el snapshot del servicio."}
          </p>

          {!setId && pizarra.estadoPartido !== "FINALIZADO" ? (
            <section aria-labelledby="sin-set-heading" className="rounded-2xl border border-vt-warn-soft-border bg-vt-warn-soft p-5 text-sm text-vt-warn-soft-text">
              <h2 className="text-lg font-bold" id="sin-set-heading">
                Sin set activo en la planilla
              </h2>
              <p className="mt-2 max-w-2xl">
                El marcador se muestra, pero la anotación y las sustituciones necesitan el set que la
                preparación dejó registrado. Volvé a la preparación para retomarlo.
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                <Link
                  className={buttonClasses("surface")}
                  search={{ partido: id }}
                  to="/admin/matches/setup"
                >
                  Ir a la preparación
                </Link>
              </div>
            </section>
          ) : null}

          {pizarra.estadoPartido === "FINALIZADO" ? (
            <section aria-labelledby="fin-partido-heading" className="rounded-2xl border border-vt-border bg-vt-surface p-5 text-sm text-vt-muted">
              <h2 className="text-lg font-bold text-vt-text" id="fin-partido-heading">
                Partido finalizado
              </h2>
              <p className="mt-2">
                Sets {pizarra.setsLocal} – {pizarra.setsVisitante}. El resumen con las estadísticas
                quedó disponible.
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                <Link className={buttonClasses("surface")} to={`/admin/matches/${id}/summary`}>
                  Ver resumen
                </Link>
              </div>
            </section>
          ) : setTerminado ? (
            <section aria-labelledby="fin-set-heading" className="rounded-2xl border border-vt-border bg-vt-surface p-5 text-sm text-vt-muted">
              <h2 className="text-lg font-bold text-vt-text" id="fin-set-heading">
                Set {pizarra.setActual?.numeroSet} finalizado
              </h2>
              <p className="mt-2">
                El partido sigue en curso. Prepará el set siguiente para continuar la anotación.
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                <Link
                  className={buttonClasses("surface")}
                  search={{ partido: id }}
                  to="/admin/matches/setup"
                >
                  Preparar set siguiente
                </Link>
              </div>
            </section>
          ) : null}

          {/* Marcador en vivo */}
          <section
            aria-labelledby="live-scoreboard-heading"
            className="rounded-2xl border border-vt-border bg-vt-raised p-5 sm:p-6"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-[0.18em] text-vt-muted">Partido en curso</p>
                <h2 className="mt-2 text-lg font-bold text-vt-text" id="live-scoreboard-heading">
                  Marcador actual
                </h2>
              </div>
              <div className="rounded-xl border border-vt-accent/40 bg-vt-accent/10 px-4 py-3 text-right">
                <p className="text-xs uppercase tracking-[0.16em] text-vt-muted">Set actual</p>
                <p className="mt-1 text-lg font-black text-vt-accent">
                  {pizarra.setActual
                    ? `Set ${pizarra.setActual.numeroSet}${pizarra.setActual.esTieBreak ? " · tie-break" : ""}`
                    : "—"}
                </p>
              </div>
            </div>

            <div
              aria-label="Marcador de ambos equipos"
              className="mt-6 grid items-center gap-4 md:grid-cols-[1fr_auto_1fr]"
            >
              {[pizarra.equipoLocal, pizarra.equipoVisitante].map((equipo, indice) => {
                const esLocal = indice === 0;
                return (
                  <div
                    className={`rounded-2xl border border-vt-border bg-vt-panel p-5 ${esLocal ? "" : "md:order-3"}`}
                    key={equipo.id}
                  >
                    <p className="text-xs uppercase tracking-[0.18em] text-vt-muted">
                      {esLocal ? "Local" : "Visitante"}
                      {pizarra.equipoSaqueId === equipo.id ? " · saque" : ""}
                    </p>
                    <h3 className="mt-2 text-lg font-bold text-vt-text">{equipo.nombre}</h3>
                    <p
                      aria-label={`Puntaje de ${equipo.nombre}`}
                      className="mt-4 text-6xl font-black leading-none text-vt-accent"
                    >
                      {esLocal ? pizarra.setActual?.puntosLocal ?? 0 : pizarra.setActual?.puntosVisitante ?? 0}
                    </p>
                    <p className="mt-3 text-sm text-vt-muted">
                      Sets ganados: {esLocal ? pizarra.setsLocal : pizarra.setsVisitante}
                    </p>
                  </div>
                );
              })}
              <div aria-hidden="true" className="text-center md:order-2">
                <p className="text-2xl font-black text-vt-muted">vs</p>
                <p className="mt-2 text-xs uppercase tracking-[0.16em] text-vt-muted">
                  {enVivo.estadoConexion === "en_vivo" ? "En vivo" : "Actualizando"}
                </p>
              </div>
            </div>
          </section>

          {/* Anotación */}
          <div className="grid gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(20rem,0.9fr)]">
            <section
              aria-labelledby="point-entry-heading"
              className="rounded-2xl border border-vt-border bg-vt-raised p-5 sm:p-6"
            >
              <p className="text-xs uppercase tracking-[0.18em] text-vt-muted">Anotación</p>
              <h2 className="mt-2 text-xl font-bold text-vt-text" id="point-entry-heading">
                Anotar punto
              </h2>
              <p className="mt-2 text-sm leading-6 text-vt-muted">
                Registrá el punto con el jugador y el fundamento. La confirmación golpea el servicio
                y la pizarra se actualiza en vivo.
              </p>
              <div aria-label="Equipo que anota el punto" className="mt-5 grid gap-3 sm:grid-cols-2" role="group">
                {[pizarra.equipoLocal, pizarra.equipoVisitante].map((equipo, indice) =>
                  puntoHabilitado ? (
                    <Link
                      aria-label={`Anotar punto para ${equipo.nombre}`}
                      className="min-h-14 rounded-xl border border-vt-accent bg-vt-accent px-4 py-3 text-left text-sm font-bold text-vt-background transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vt-accent"
                      key={equipo.id}
                      search={{ set: setId, equipo: equipo.id }}
                      to={`/admin/matches/${id}/point-entry`}
                    >
                      <span className="block text-xs uppercase tracking-[0.14em] opacity-70">
                        {indice === 0 ? "Punto para · Local" : "Punto para · Visitante"}
                      </span>
                      <span className="mt-1 block">{equipo.nombre}</span>
                    </Link>
                  ) : (
                    <span
                      aria-disabled="true"
                      aria-label={`Anotar punto para ${equipo.nombre} (deshabilitado)`}
                      className="min-h-14 cursor-not-allowed rounded-xl border border-vt-border bg-vt-surface px-4 py-3 text-left text-sm font-bold text-vt-muted"
                      key={equipo.id}
                    >
                      <span className="block text-xs uppercase tracking-[0.14em] opacity-70">
                        {indice === 0 ? "Punto para · Local" : "Punto para · Visitante"}
                      </span>
                      <span className="mt-1 block">{equipo.nombre}</span>
                    </span>
                  ),
                )}
              </div>
              {!puntoHabilitado && pizarra.estadoPartido === "EN_CURSO" && !setTerminado ? (
                <p className="mt-3 text-xs text-vt-muted">
                  La anotación se habilita con el set activo de la preparación.
                </p>
              ) : null}
            </section>

            <section
              aria-labelledby="safety-controls-heading"
              className="rounded-2xl border border-vt-border bg-vt-raised p-5 sm:p-6"
            >
              <p className="text-xs uppercase tracking-[0.18em] text-vt-muted">Operación</p>
              <h2 className="mt-2 text-xl font-bold text-vt-text" id="safety-controls-heading">
                Sustituciones
              </h2>
              <p className="mt-2 text-sm leading-6 text-vt-muted">
                Cambios dentro del set con el límite del servicio; los del líbero no descuentan.
              </p>
              <div className="mt-5 grid gap-3">
                <button
                  aria-expanded={esSustitucionAbierta}
                  aria-haspopup="dialog"
                  aria-label="Abrir modal de sustitución"
                  className="min-h-12 rounded-xl border border-vt-success/60 bg-vt-surface px-4 py-3 text-left text-sm font-bold text-vt-text transition hover:border-vt-success focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vt-accent disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={!puntoHabilitado}
                  onClick={() => setSustitucionAbierta(true)}
                  type="button"
                >
                  Sustitución
                </button>
              </div>
              <p className="mt-4 text-xs text-vt-muted">
                {puntoHabilitado
                  ? "Abrí el diálogo para registrar un cambio del set en curso."
                  : "Las sustituciones se habilitan con el set activo y el partido en juego."}
              </p>
            </section>
          </div>

          {/* Historial de sets: los totales por set llegan en las estadísticas de la pizarra. */}
          <section aria-labelledby="set-history-heading" className="rounded-2xl border border-vt-border bg-vt-raised p-5 sm:p-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-[0.18em] text-vt-muted">Historial del partido</p>
                <h2 className="mt-2 text-xl font-bold text-vt-text" id="set-history-heading">
                  Sets del partido
                </h2>
              </div>
              <p
                aria-label={`Sets ganados: ${pizarra.setsLocal} a ${pizarra.setsVisitante}`}
                className="text-sm font-bold text-vt-accent"
              >
                Sets ganados {pizarra.setsLocal} - {pizarra.setsVisitante}
              </p>
            </div>
            {pizarra.estadisticas?.sets?.length ? (
              <ol className="mt-5 grid gap-3 sm:grid-cols-3">
                {pizarra.estadisticas.sets.map((set) => {
                  const enCurso = set.estado === "EN_CURSO";
                  const esActual = pizarra.setActual?.numeroSet === set.numeroSet;
                  return (
                    <li
                      aria-current={esActual ? "true" : undefined}
                      aria-label={`Set ${set.numeroSet}: ${set.equipoLocal.totales.puntos} a ${set.equipoVisitante.totales.puntos}${enCurso ? ", en curso" : ""}`}
                      className={`rounded-xl border p-4 ${esActual ? "border-vt-accent bg-vt-accent/10" : "border-vt-border bg-vt-panel"}`}
                      key={set.numeroSet}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-xs uppercase tracking-[0.18em] text-vt-muted">
                          Set {set.numeroSet}{set.esTieBreak ? " (tie-break)" : ""}
                        </p>
                        <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-vt-muted">
                          {enCurso ? "En curso" : set.estado === "FINALIZADO" ? "Finalizado" : "Pendiente"}
                        </span>
                      </div>
                      <p className="mt-3 text-xl font-bold text-vt-text">
                        {set.equipoLocal.totales.puntos} - {set.equipoVisitante.totales.puntos}
                      </p>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <p className="mt-5 rounded-xl border border-dashed border-vt-border p-4 text-sm text-vt-muted" role="status">
                Todavía no hay sets registrados en las estadísticas de este partido.
              </p>
            )}
          </section>

          {/* Jugadores en cancha: la lista del servicio para el set activo. */}
          {setId ? (
            <section aria-labelledby="en-cancha-heading" className="rounded-2xl border border-vt-border bg-vt-raised p-5 sm:p-6">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="text-xs uppercase tracking-[0.18em] text-vt-muted">Contexto de cancha</p>
                  <h2 className="mt-2 text-xl font-bold text-vt-text" id="en-cancha-heading">
                    Jugadores en cancha
                  </h2>
                </div>
                <p className="text-sm text-vt-muted">Titulares y cambios del set activo</p>
              </div>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-vt-muted">
                La proyección entrega la lista de quienes están en cancha por equipo; la posición
                exacta de cada uno queda en la preparación.
              </p>
              <div className="mt-5 grid gap-4 md:grid-cols-2">
                {[pizarra.equipoLocal, pizarra.equipoVisitante].map((equipo) => (
                  <EnCanchaDeEquipo key={equipo.id} equipoId={equipo.id} equipoNombre={equipo.nombre} setId={setId} />
                ))}
              </div>
            </section>
          ) : null}
        </div>
      )}

      <ModalSustitucion
        isOpen={esSustitucionAbierta && puntoHabilitado}
        onClose={() => setSustitucionAbierta(false)}
        partidoId={id}
        pizarra={pizarra}
        setId={setId}
      />
    </div>
  );
}

function EnCanchaDeEquipo({ equipoId, equipoNombre, setId }: { equipoId: string; equipoNombre: string; setId: string }) {
  const opciones = useOpcionesPunto(setId, equipoId);

  if (opciones.isPending) {
    return (
      <div className="rounded-xl border border-vt-border bg-vt-surface p-4 text-sm text-vt-muted" data-testid="en-cancha-cargando">
        Cargando jugadores…
      </div>
    );
  }
  if (opciones.error) {
    return (
      <div className="rounded-xl border border-vt-border bg-vt-surface p-4 text-sm text-vt-danger">
        {extraerMensaje(opciones.error, "No se pudieron leer los jugadores del set.")}
      </div>
    );
  }

  const datos = opciones.data;
  if (!datos || datos.jugadores.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-vt-border bg-vt-surface p-4 text-sm text-vt-muted">
        Sin alineación guardada para {equipoNombre} en este set.
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-vt-border bg-vt-panel p-4">
      <h3 className="text-sm font-bold text-vt-text">{datos.equipoNombre}</h3>
      <ul aria-label={`Jugadores en cancha de ${datos.equipoNombre}`} className="mt-3 grid gap-2">
        {datos.jugadores.map((jugador) => (
          <li
            className="flex items-center justify-between gap-3 rounded-lg border border-vt-border bg-vt-surface px-3 py-2 text-sm"
            key={jugador.id}
          >
            <span className="text-vt-text">
              {jugador.nombre} {jugador.apellido}
            </span>
            <span className="text-xs text-vt-muted">#{jugador.dorsal}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

type PizarraVista = {
  equipoLocal: { id: string; nombre: string };
  equipoVisitante: { id: string; nombre: string };
};

function ModalSustitucion({
  isOpen,
  onClose,
  partidoId,
  pizarra,
  setId,
}: {
  isOpen: boolean;
  onClose: () => void;
  partidoId: string;
  pizarra: PizarraVista | null;
  setId: string;
}) {
  const [equipoId, setEquipoId] = useState("");
  const [jugadorSaleId, setJugadorSaleId] = useState("");
  const [jugadorEntraId, setJugadorEntraId] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");
  const sustitucion = useRegistrarSustitucion();
  const equipos = pizarra ? [pizarra.equipoLocal, pizarra.equipoVisitante] : [];
  // Sin elección explícita el diálogo arranca en el equipo local.
  const equipoActivo = equipoId || equipos[0]?.id || "";
  const plantel = usePlantel(equipoActivo || undefined);
  const opciones = useOpcionesPunto(setId || undefined, equipoActivo || undefined);

  if (!isOpen || !pizarra) return null;

  const equipoElegido = equipos.find((equipo) => equipo.id === equipoActivo) ?? equipos[0];
  const enCancha = opciones.data?.jugadores ?? [];
  const enCanchaIds = new Set(enCancha.map((jugador) => jugador.id));
  const suplentes = (plantel.data ?? []).filter(
    (miembro) => !enCanchaIds.has(miembro.id) && miembro.activo,
  );

  const puedeConfirmar = Boolean(
    equipoElegido && jugadorSaleId && jugadorEntraId && jugadorSaleId !== jugadorEntraId,
  );

  const elegirEquipo = (id: string) => {
    setEquipoId(id);
    setJugadorSaleId("");
    setJugadorEntraId("");
    setError("");
    setMensaje("");
  };

  const confirmar = async () => {
    if (!puedeConfirmar || !setId || !equipoElegido) return;
    setError("");
    try {
      const registrada = (await sustitucion.mutateAsync({
        partidoId,
        setId,
        pedido: {
          equipoId: equipoElegido.id,
          jugadorSaleId,
          jugadorEntraId,
        },
      })) as { tipo: string; cambiosRestantes: number };
      setMensaje(
        `Sustitución registrada (${registrada.tipo === "LIBERO" ? "líbero" : "regular"}). Cambios restantes del equipo: ${registrada.cambiosRestantes}.`,
      );
      setJugadorSaleId("");
      setJugadorEntraId("");
    } catch (causa) {
      setError(extraerMensaje(causa, "No se pudo registrar la sustitución."));
    }
  };

  return (
    <Modal isOpen onClose={onClose} title={`Sustitución - ${equipoElegido.nombre}`}>
      <p className="mb-5 text-sm text-vt-muted">
        Seleccioná quién entra a la cancha y quién va a la banca.
      </p>
      <div aria-label="Equipo del cambio" className="mb-5 grid gap-2 sm:grid-cols-2" role="group">
        {equipos.map((equipo) => (
          <button
            aria-label={`Sustitución de ${equipo.nombre}`}
            aria-pressed={equipoElegido.id === equipo.id}
            className={`min-h-10 rounded-lg border px-3 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vt-accent ${
              equipoElegido.id === equipo.id
                ? "border-vt-accent bg-vt-accent/15 text-vt-text"
                : "border-vt-border bg-vt-surface text-vt-muted hover:border-vt-accent"
            }`}
            key={equipo.id}
            onClick={() => elegirEquipo(equipo.id)}
            type="button"
          >
            {equipo.nombre}
          </button>
        ))}
      </div>
      <div className="grid gap-4">
        <label className="grid gap-2 text-sm font-semibold text-vt-text" htmlFor="substitution-leaving-player">
          Jugador que SALE (en cancha)
          <select
            aria-label="Jugador que SALE (en cancha)"
            className="min-h-12 rounded-lg border border-vt-border bg-vt-surface px-3 py-2 text-sm font-normal text-vt-text"
            id="substitution-leaving-player"
            onChange={(event) => setJugadorSaleId(event.target.value)}
            value={jugadorSaleId}
          >
            <option value="">Seleccioná un jugador</option>
            {enCancha.map((jugador) => (
              <option key={jugador.id} value={jugador.id}>
                #{jugador.dorsal} {jugador.nombre} {jugador.apellido}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-2 text-sm font-semibold text-vt-text" htmlFor="substitution-entering-player">
          Jugador que ENTRA (banca)
          <select
            aria-label="Jugador que ENTRA (banca)"
            className="min-h-12 rounded-lg border border-vt-border bg-vt-surface px-3 py-2 text-sm font-normal text-vt-text"
            id="substitution-entering-player"
            onChange={(event) => setJugadorEntraId(event.target.value)}
            value={jugadorEntraId}
          >
            <option value="">Seleccioná un jugador</option>
            {suplentes.map((miembro) => (
              <option key={miembro.id} value={miembro.id}>
                #{miembro.dorsal} {miembro.nombre} {miembro.apellido} · {etiquetaPosicionPlantel(miembro.posicion)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p
        aria-atomic="true"
        aria-live="polite"
        className={`mt-4 text-sm font-semibold ${error ? "text-vt-danger" : "text-vt-success"}`}
        role="status"
      >
        {error || mensaje}
      </p>
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <button
          className="min-h-11 rounded-lg border border-vt-border bg-vt-surface px-4 py-2 text-sm font-semibold text-vt-text hover:border-vt-accent"
          onClick={onClose}
          type="button"
        >
          Cancelar
        </button>
        <button
          aria-disabled={!puedeConfirmar}
          className="min-h-11 rounded-lg bg-vt-accent px-4 py-2 text-sm font-semibold text-vt-background transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vt-accent"
          data-testid="confirmar-sustitucion"
          disabled={!puedeConfirmar || sustitucion.isPending}
          onClick={confirmar}
          type="button"
        >
          Confirmar Sustitución
        </button>
      </div>
    </Modal>
  );
}
