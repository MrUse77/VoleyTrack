import { LayoutDashboard, Shield, Users, Volleyball } from "lucide-react";
import { useMemo, type ReactNode } from "react";
import { NavigationLink as Link } from "../components/navigation/NavigationLink";
import { Badge } from "../components/primitives/Badge";
import { buttonClasses } from "../components/primitives/buttonClasses";
import { Card } from "../components/primitives/Card";
import { PageHeader } from "../components/primitives/PageHeader";
import { ErrorState, LoadingState, StateBoundary } from "../components/states/StateBoundary";
import { useEquipos } from "../api/equipos";
import { useJugadores } from "../api/jugadores";
import { usePartidos } from "../api/partidos";
import { extraerMensaje } from "../api/types";

/**
 * El landing de la administración con los datos reales del backend (M4.4):
 * el grid del diseño conserva su tarjeta y su trato, y cada tarjeta lleva la
 * lectura real del catálogo (equipos, jugadores, partidos) con su enlace de
 * navegación. Sin datos todavía, la tarjeta dice el estado en lugar de
 * imprimir un número sin respaldo.
 */
type AdminCard = {
	title: string;
	description: string;
	/** Lectura real del catálogo, o el estado vacío de la dimensión. */
	lectura: ReactNode;
	destino: string;
	enlace: string;
	icon: ReactNode;
};

export function AdminPage() {
	const equiposConsulta = useEquipos();
	const jugadoresConsulta = useJugadores();
	const partidosConsulta = usePartidos();

	const cargando = equiposConsulta.isPending || jugadoresConsulta.isPending || partidosConsulta.isPending;
	const error = equiposConsulta.error ?? jugadoresConsulta.error ?? partidosConsulta.error;

	const equipos = useMemo(() => equiposConsulta.data ?? [], [equiposConsulta.data]);
	const jugadores = useMemo(() => jugadoresConsulta.data ?? [], [jugadoresConsulta.data]);
	const partidos = useMemo(() => partidosConsulta.data ?? [], [partidosConsulta.data]);

	const activos = equipos.filter((equipo) => equipo.activo).length;
	const programados = partidos.filter((partido) => partido.estado === "PROGRAMADO").length;
	const enCurso = partidos.filter((partido) => partido.estado === "EN_CURSO").length;

	const cards: AdminCard[] = [
		{
			title: "Gestión de partidos",
			description: "Partidos de la programación y en juego, con su enlace de gestión.",
			lectura: enCurso + programados === 0
				? "Sin partidos aún"
				: `${programados} programados · ${enCurso} en curso`,
			destino: "Partidos",
			enlace: "/admin/matches",
			icon: <LayoutDashboard className="h-5 w-5" />,
		},
		{
			title: "Control de planteles",
			description: "Equipos y jugadores del catálogo, listos para curar y verificar.",
			lectura: `${equipos.length} ${equipos.length === 1 ? "equipo" : "equipos"} · ${jugadores.length} ${jugadores.length === 1 ? "jugador" : "jugadores"}`,
			destino: "Equipos",
			enlace: "/admin/teams",
			icon: <Users className="h-5 w-5" />,
		},
		{
			title: "Resultados y estadísticas",
			description: "Pizarras y estadísticas de los partidos, accesibles desde cada equipo.",
			lectura: `${activos} ${activos === 1 ? "equipo activo" : "equipos activos"}`,
			destino: "Equipos",
			enlace: "/admin/teams",
			icon: <Volleyball className="h-5 w-5" />,
		},
		{
			title: "Staff y planilleros",
			description: "Alta de planilleros con clave temporal de un solo uso.",
			lectura: "Alta de planilleros",
			destino: "Staff & gestión",
			enlace: "/admin/staff/register",
			icon: <Shield className="h-5 w-5" />,
		},
	];

	return (
		<StateBoundary>
			<div>
				<PageHeader
					className="mb-[22px]"
					description="Resumen del catálogo y accesos rápidos de gestión."
					title="Administración"
				/>
				{cargando ? (
					<LoadingState />
				) : error ? (
					<div className="space-y-3">
						<ErrorState />
						<p className="text-center text-sm text-vt-danger">{extraerMensaje(error)}</p>
					</div>
				) : (
					<div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
						{cards.map((card) => (
							<Card key={card.title} className="p-4 sm:p-5" padded={false}>
								<div className="flex items-start justify-between gap-4">
									<div className="space-y-3">
										<div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-vt-border bg-vt-panel text-vt-accent">
											{card.icon}
										</div>
										<div className="space-y-1">
											<h2 className="text-lg font-bold uppercase tracking-[-0.04em] text-vt-text">{card.title}</h2>
											<p className="max-w-md text-sm leading-6 text-vt-muted">{card.description}</p>
										</div>
									</div>
									<Badge tone="muted" className="shrink-0">{card.destino}</Badge>
								</div>
								<div className="mt-4 rounded-2xl border border-vt-border bg-vt-panel px-4 py-3 text-sm text-vt-text/80">
									{card.lectura}
								</div>
								<div className="mt-3">
									<Link className={buttonClasses("ghost", "sm")} to={card.enlace as string}>
										{card.destino} →
									</Link>
								</div>
							</Card>
						))}
					</div>
				)}
			</div>
		</StateBoundary>
	);
}
