import { NavigationLink as Link } from "../../components/navigation/NavigationLink";
import { buttonClasses } from "../../components/primitives/buttonClasses";
import { Card, CardBody } from "../../components/primitives/Card";
import { EmptyState } from "../../components/primitives/EmptyState";
import { PageHeader } from "../../components/primitives/PageHeader";
import { ErrorState, LoadingState, StateBoundary } from "../../components/states/StateBoundary";
import { usePartidos } from "../../api/partidos";
import { extraerMensaje } from "../../api/types";
import { fechaHoraEtiqueta } from "./formato";
import { LiveMatchPresentation } from "./LiveMatchPresentation";
import { EstadoEnlace } from "./EstadoEnlace";
import { useDetalleEnVivo } from "./vistaEnVivo";

/**
 * El destino `En vivo` del shell público. El primer partido EN_CURSO del
 * listado es el que se muestra, y su pizarra se actualiza por la sesión en
 * vivo (con respaldo y reconexión), dentro del shell.
 */
export function LiveNowPage() {
  const enCurso = usePartidos({ estado: "EN_CURSO" });
  const destacado = enCurso.data?.at(0);
  const vista = useDetalleEnVivo(destacado?.id);

  if (enCurso.isPending) {
    return (
      <StateBoundary>
        <div className="mx-auto w-full max-w-[1104px]" data-testid="live-now-content">
          <PageHeader className="mb-[22px]" description="Vista pública del partido en directo." title="En vivo" />
          <LoadingState />
        </div>
      </StateBoundary>
    );
  }

  if (enCurso.error) {
    return (
      <StateBoundary>
        <div className="mx-auto w-full max-w-[1104px]" data-testid="live-now-content">
          <PageHeader className="mb-[22px]" description="Vista pública del partido en directo." title="En vivo" />
          <ErrorState />
          <p className="mt-3 text-center text-[13px] text-vt-danger">{extraerMensaje(enCurso.error)}</p>
        </div>
      </StateBoundary>
    );
  }

  if (!destacado) {
    return (
      <StateBoundary>
        <div className="mx-auto w-full max-w-[1104px]" data-testid="live-now-content">
          <PageHeader className="mb-[22px]" description="Vista pública del partido en directo." title="En vivo" />
          <Card padded={false}>
            <CardBody>
              <EmptyState
                description="No hay ningún partido en curso en este momento."
                title="Sin partidos en vivo"
              />
              <div className="mt-4">
                <Link className={buttonClasses("surface")} to="/matches">
                  Ver todos los partidos
                </Link>
              </div>
            </CardBody>
          </Card>
        </div>
      </StateBoundary>
    );
  }

  if (!vista.detalle) {
    const conectando = vista.estadoConexion === "conectando" || vista.estadoConexion === "reconectando";
    return (
      <StateBoundary>
        <div className="mx-auto w-full max-w-[1104px]" data-testid="live-now-content">
          <PageHeader className="mb-[22px]" description="Vista pública del partido en directo." title="En vivo" />
          {conectando ? <LoadingState /> : <ErrorState />}
        </div>
      </StateBoundary>
    );
  }

  const { detalle } = vista;

  return (
    <StateBoundary>
      <div className="mx-auto w-full max-w-[1104px]" data-testid="live-now-content">
        <PageHeader
          actions={
            <Link className={buttonClasses("surface")} to="/matches">
              ← Volver
            </Link>
          }
          className="mb-[22px]"
          description={fechaHoraEtiqueta(destacado.fechaHora)}
          title={`En vivo — ${detalle.match.homeTeamName} vs ${detalle.match.awayTeamName}`}
        />
        <EstadoEnlace estado={vista.estadoConexion} />
        <LiveMatchPresentation detail={detalle} />
      </div>
    </StateBoundary>
  );
}
