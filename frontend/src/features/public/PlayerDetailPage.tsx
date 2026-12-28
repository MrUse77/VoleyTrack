import { useMemo, type ReactNode } from "react";
import { useParams } from "@tanstack/react-router";
import { etiquetaPosicion, useEquipos, usePlanteles } from "../../api/equipos";
import { useJugador } from "../../api/jugadores";
import { extraerMensaje } from "../../api/types";
import { NavigationLink as Link } from "../../components/navigation/NavigationLink";
import { Card, CardBody, CardHeader } from "../../components/primitives/Card";
import { EmptyState } from "../../components/primitives/EmptyState";
import { buttonClasses } from "../../components/primitives/buttonClasses";
import { LoadingState } from "../../components/states/StateBoundary";
import { membresiasDeJugador } from "./datosPublicos";

/**
 * La ficha pública del jugador: identidad real, edad desde la fecha de
 * nacimiento y las membresías reales (equipo, dorsal y posición). Las
 * estadísticas agregadas por jugador (KPIs, desglose por fundamento y
 * últimos partidos con puntos) no tienen fuente todavía: la pantalla lo
 * declara con su bloque de sin datos en lugar de inventarlas.
 */

function edadEtiqueta(fechaNacimiento: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(fechaNacimiento);
  const fecha = match
    ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
    : new Date(fechaNacimiento);
  if (Number.isNaN(fecha.getTime())) return "—";
  const hoy = new Date();
  let edad = hoy.getFullYear() - fecha.getFullYear();
  const antesDelCumple =
    hoy.getMonth() < fecha.getMonth()
    || (hoy.getMonth() === fecha.getMonth() && hoy.getDate() < fecha.getDate());
  if (antesDelCumple) edad -= 1;
  return `${edad} años`;
}

export function PlayerDetailPage() {
	const { id } = useParams({ strict: false }) as { id: string };
	const jugadorConsulta = useJugador(id);
	const equiposConsulta = useEquipos();
	const equipos = useMemo(() => equiposConsulta.data ?? [], [equiposConsulta.data]);
	const ids = useMemo(() => equipos.map((equipo) => equipo.id), [equipos]);
	const planteles = usePlanteles(ids);

	const cargando = jugadorConsulta.isPending || equiposConsulta.isPending
		|| planteles.some((resultado) => resultado.isPending);
	const plantelesInfo = useMemo(
		() =>
			equipos.map((equipo, indice) => ({
				equipoId: equipo.id,
				equipoNombre: equipo.nombreClub,
				plantel: planteles[indice]?.data ?? [],
			})),
		[equipos, planteles],
	);
	const membresias = useMemo(
		() => (id ? membresiasDeJugador(id, plantelesInfo) : []),
		[id, plantelesInfo],
	);

	if (jugadorConsulta.error) {
		return (
			<NotFound mensaje={extraerMensaje(jugadorConsulta.error, "No existe un perfil público para este jugador.")} />
		);
	}

	if (cargando) {
		return (
			<StateBoundaryShell>
				<LoadingState />
			</StateBoundaryShell>
		);
	}

	const jugador = jugadorConsulta.data;
	if (!jugador) {
		return <NotFound mensaje="No existe un perfil público para este jugador." />;
	}

	const nombreCompleto = `${jugador.nombre} ${jugador.apellido}`;
	const membresiaPrincipal = membresias.at(0);
	const dorsal = membresiaPrincipal?.dorsal;

	return (
		<StateBoundaryShell>
			<div
				className="w-full max-w-[1104px] min-[1428px]:ml-3"
				data-testid="player-detail-content"
			>
				<Card
					aria-labelledby="player-name"
					className="relative overflow-hidden border-transparent p-6 sm:p-8 min-[1416px]:h-[180px] min-[1416px]:p-0"
					data-testid="player-hero"
				>
					<span
						aria-hidden="true"
						className="pointer-events-none absolute -right-1 -top-5 hidden text-[220px] font-black leading-none text-vt-text/[0.03] min-[720px]:block"
					>
						{dorsal ?? "—"}
					</span>

					<div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-center min-[1416px]:contents">
						<div
							aria-hidden="true"
							className="flex size-[100px] shrink-0 items-center justify-center rounded-full bg-vt-accent text-[40px] font-black leading-none text-vt-background min-[1416px]:absolute min-[1416px]:left-10 min-[1416px]:top-10"
						>
							{dorsal ?? "—"}
						</div>

						<div className="min-w-0 min-[1416px]:contents">
							<nav
								aria-label="Navegación del jugador"
								className="flex min-w-0 flex-wrap items-center gap-2 text-[11px] leading-[14px] text-vt-muted min-[1416px]:absolute min-[1416px]:left-[164px] min-[1416px]:top-5"
							>
								<Link
									className="font-semibold hover:text-vt-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vt-accent"
									to={"/players" as string}
								>
									Jugadores
								</Link>
								<span aria-hidden="true">/</span>
								<span aria-current="page" className="truncate">{nombreCompleto}</span>
							</nav>

							<h1
								className="mt-3 text-[32px] font-black leading-10 text-vt-text min-[1416px]:absolute min-[1416px]:left-[164px] min-[1416px]:top-[50px] min-[1416px]:mt-0 min-[1416px]:text-[36px]"
								id="player-name"
							>
								{nombreCompleto}
							</h1>
							<p className="mt-2 text-base font-bold leading-5 text-vt-muted min-[1416px]:absolute min-[1416px]:left-[164px] min-[1416px]:top-[100px] min-[1416px]:mt-0">
								{membresiaPrincipal ? etiquetaPosicion(membresiaPrincipal.posicion) : "—"}
								{membresias.length > 0 ? (
									<>
										<span aria-hidden="true"> | </span>
										{membresias.map((membresia, indice) => (
											<span key={membresia.equipoId}>
												{indice > 0 ? <span aria-hidden="true"> · </span> : null}
												<Link
													className="hover:text-vt-accent hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vt-accent"
													to={`/teams/${membresia.equipoId}` as string}
												>
													{membresia.equipoNombre}
												</Link>
											</span>
										))}
									</>
								) : null}
							</p>
							<p className="mt-2 text-sm leading-5 text-vt-muted min-[1416px]:absolute min-[1416px]:left-[164px] min-[1416px]:top-[130px] min-[1416px]:mt-0">
								{edadEtiqueta(jugador.fechaNacimiento)}
							</p>
						</div>
					</div>
				</Card>

				{membresias.length > 0 ? (
					<Card className="mt-6" data-testid="player-memberships" padded={false}>
						<CardHeader>
							<h2 className="text-[14px] font-extrabold tracking-[-0.01em]">Equipos del jugador</h2>
						</CardHeader>
						<CardBody className="space-y-2">
							{membresias.map((membresia) => (
								<div
									className="flex items-center gap-3 rounded-xl border border-vt-border-2 bg-vt-background p-3"
									data-testid="player-membership"
									key={membresia.equipoId}
								>
									<span
										aria-hidden="true"
										className={`size-2 rounded-full ${membresia.activo ? "bg-vt-success" : "bg-vt-muted"}`}
									/>
									<Link
										className="font-bold text-vt-text hover:text-vt-accent hover:underline"
										to={`/teams/${membresia.equipoId}` as string}
									>
										{membresia.equipoNombre}
									</Link>
									<span className="text-[12px] text-vt-muted">{etiquetaPosicion(membresia.posicion)}</span>
									<span className="ml-auto font-mono text-[12px] font-bold">#{membresia.dorsal}</span>
								</div>
							))}
						</CardBody>
					</Card>
				) : null}

				<Card className="mt-6" data-testid="player-stats-unavailable" padded={false}>
					<CardHeader>
						<h2 className="text-[14px] font-extrabold tracking-[-0.01em]">Estadísticas del jugador</h2>
					</CardHeader>
					<CardBody>
						<EmptyState
							description="Las estadísticas agregadas del jugador todavía no están publicadas."
							title="Sin estadísticas por ahora"
						/>
					</CardBody>
				</Card>
			</div>
		</StateBoundaryShell>
	);
}

function StateBoundaryShell({ children }: { children: ReactNode }) {
	return <div className="min-h-[40vh]">{children}</div>;
}

function NotFound({ mensaje }: { mensaje: string }) {
	return (
		<div className="min-h-[40vh]">
			<div className="w-full max-w-[1104px] min-[1428px]:ml-3">
				<Card data-testid="player-not-found" padded={false}>
					<EmptyState
						description={mensaje}
						title="Jugador no encontrado"
					/>
					<div className="px-5 pb-[18px]">
						<Link className={buttonClasses("ghost")} to={"/players" as string}>
							← Volver a jugadores
						</Link>
					</div>
				</Card>
			</div>
		</div>
	);
}
