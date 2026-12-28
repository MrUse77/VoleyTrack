import {
	Outlet,
	createRoute,
	createRootRoute,
	createRouter,
	lazyRouteComponent,
	notFound,
	redirect,
	useLocation,
} from "@tanstack/react-router";
import { AdminShell, isScorerPath } from "./layouts/AdminShell";
import { PublicShell } from "./layouts/PublicShell";
import { obtenerSesion, type Sesion } from "./api/session";
import { registrarNavegador } from "./api/navegacion";
import type { SidebarNavigationGroup } from "./components/navigation/Sidebar";
import { NotFoundView, RouteErrorView } from "./components/states/RouteFallbacks";

const rootRoute = createRootRoute({
	component: () => <Outlet />,
	errorComponent: RouteErrorView,
});

// Guardas de sesión (F4-2): sin sesión → /login; con cambio de contraseña
// pendiente → /change-password (también para admins). El shell admin exige
// sesión para todo su subárbol y, fuera de las rutas de planillero, rol ADMIN:
// un planillero cae en su panel. Las rutas públicas, /login y /matches/$id/live
// no exigen nada, y /login redirige según la sesión vigente.
function exigirSesion(): Sesion {
	const sesion = obtenerSesion();
	if (!sesion) throw redirect({ to: "/login" });
	if (sesion.debeCambiarPassword) throw redirect({ to: "/change-password" });
	return sesion;
}

// /change-password exige sesión vigente pero no debe redirigir a sí misma
// cuando el cambio es obligatorio.
function exigirSesionParaCambio(): Sesion {
	const sesion = obtenerSesion();
	if (!sesion) throw redirect({ to: "/login" });
	return sesion;
}

function exigirAccesoAdmin(pathname: string): void {
	const sesion = exigirSesion();
	if (sesion.rol === "ADMIN" || isScorerPath(pathname)) return;
	throw redirect({ to: "/planillero" });
}

function redirigirSegunSesion(): void {
	const sesion = obtenerSesion();
	if (!sesion) return;
	if (sesion.debeCambiarPassword) throw redirect({ to: "/change-password" });
	throw redirect({ to: sesion.rol === "ADMIN" ? "/admin" : "/planillero" });
}

// The design's public sidebar is Dashboard / Partidos / Torneos / Equipos / Jugadores /
// En vivo (frontend/design/html/voleytrack-live.html, `sidebar-public-nav`), but the
// design pack predates the MVP cut: torneos are out of the MVP (M4.7 / F4-6), so their
// nav entry and routes were removed while the tournament screens stay in the repo as
// post-MVP design exploration. What remains is the design list minus Torneos, and every
// entry still points at a destination that renders. Equipos and Jugadores joined the
// list in the same change that replaced their PlaceholderPage routes with the real
// screens; `En vivo` had been withheld because it had no destination and now points at
// `/live`, which resolves the match that is live right now inside this same public shell.
// It deliberately does NOT point at `/matches/$id/live`: that route is a focused,
// standalone view (no public sidebar), so linking the nav to it would remove the very
// navigation the user just clicked — the live presentation is shared instead.
// The app-only "Estadísticas" entry was removed because it was the only entry point of
// `placeholderRoute(publicShellRoute, "/stats")`, which rendered no screen — the real
// statistics view lives at /teams/$id/stats and stays reachable from its own page.
// T10 then removed the app-only shell subtree (`/shell` and its `/results`, `/gallery` and
// `/fantasy` PlaceholderPage children) together with the legacy shell it existed to feed.
const publicNavigation: SidebarNavigationGroup[] = [
	{
		items: [
			{ href: "/", icon: "01", label: "Dashboard" },
			{ href: "/matches", icon: "02", label: "Partidos" },
			{ href: "/teams", icon: "04", label: "Equipos" },
			{ href: "/players", icon: "05", label: "Jugadores" },
			// Design: the `En vivo` entry is the only nav item whose mark is a live dot rather
			// than an icon (`<span class="live-dot">`, voleytrack-live.html). This nav renders
			// every public item's mark as the app's own two-digit glyph, and a nested element here
			// would also land inside the `span:last-child` label read used by the nav probe and
			// the router test, so `En vivo` follows the existing glyph convention and the label
			// beside it carries the meaning.
			{ href: "/live", icon: "06", label: "En vivo" },
		],
	},
];

const adminNavigation: SidebarNavigationGroup[] = [
	{
		label: "GESTIÓN DE COMPETICIÓN",
		items: [
			{ href: "/admin", icon: "📊", label: "Dashboard" },
			{ href: "/admin/matches", icon: "📋", label: "Partidos" },
			{ href: "/admin/teams", icon: "🛡️", label: "Equipos" },
			{ href: "/admin/players", icon: "🏃", label: "Jugadores" },
		],
	},
	{
		label: "ADMINISTRACIÓN",
		items: [
			// The design's admin sidebar names this destination "Staff & gestión"
			// (frontend/design/html/voleytrack-admin-gestion.html) and it now renders that
			// screen: the staff table, the creation dialog and the row edit affordance.
			{ href: "/admin/staff/register", icon: "👥", label: "Staff & gestión" },
			{ href: "/planillero", icon: "📝", label: "Panel de planillero" },
		],
	},
];

const scorerNavigation: SidebarNavigationGroup[] = [
	{
		label: "OPERACIÓN DE PARTIDO",
		items: [
			{ href: "/planillero", icon: "📝", label: "Panel de planillero" },
		],
	},
];

// These route shells are local components because the router module also exports its router instance.
// eslint-disable-next-line react-refresh/only-export-components
function PublicRouteShell() {
	const { pathname } = useLocation();
	return (
		<PublicShell
			currentPath={pathname}
			navigation={publicNavigation}
			roleLabel="Público"
		/>
	);
}

// eslint-disable-next-line react-refresh/only-export-components
function AdminRouteShell() {
	const { pathname } = useLocation();
	const sesion = obtenerSesion();
	const esAdmin = sesion?.rol === "ADMIN";
	return (
		<AdminShell
			currentPath={pathname}
			navigation={esAdmin ? adminNavigation : scorerNavigation}
			roleLabel={esAdmin ? "ADMIN" : "PLANILLERO"}
		/>
	);
}

const publicShellRoute = createRoute({
	getParentRoute: () => rootRoute,
	id: "public",
	component: PublicRouteShell,
});

const adminShellRoute = createRoute({
	getParentRoute: () => rootRoute,
	id: "admin",
	beforeLoad: ({ location }) => exigirAccesoAdmin(location.pathname),
	component: AdminRouteShell,
});

export function exigirModoDesarrollo(esDev = import.meta.env.DEV): void {
	if (!esDev) throw notFound();
}

const adminRoute = createRoute({
	getParentRoute: () => adminShellRoute,
	path: "/admin",
	component: lazyRouteComponent(() => import("./pages/AdminPage"), "AdminPage"),
});

const planilleroRoute = createRoute({
	getParentRoute: () => adminShellRoute,
	path: "/planillero",
	// Design: `frontend/design/html/voleytrack-planillero.html` is ONE page with two views toggled by
	// `hidden` (`#assigned-view` and `#setup-view`), and it remembers the selected match in the
	// browser's own key/value store. The path is kept unchanged — `/planillero` is the admin
	// navigation's own destination and the route `router.test.tsx` pins — and the selection is carried
	// in the search string instead, the shape this app already uses for a view inside a screen
	// (`?editar=` on the staff screen, `?modal=` on the console, `?step=` on point entry). The setup
	// view therefore has a real URL: it can be linked to and reloaded, and "Volver a partidos" is an
	// href rather than a script that unhides a div. A junk or empty value resolves to the list, because
	// the design only reaches the setup view from a list entry and has no not-found state to model.
	validateSearch: (search: Record<string, unknown>) =>
		typeof search.partido === "string" && search.partido !== "" ? { partido: search.partido } : {},
	component: lazyRouteComponent(() => import("./pages/PlanilleroPage"), "PlanilleroPage"),
});

const loginRoute = createRoute({
	getParentRoute: () => rootRoute,
	path: "/login",
	beforeLoad: () => redirigirSegunSesion(),
	component: lazyRouteComponent(() => import("./features/auth/LoginPage"), "LoginPage"),
});

const changePasswordRoute = createRoute({
	getParentRoute: () => rootRoute,
	path: "/change-password",
	beforeLoad: () => {
		exigirSesionParaCambio();
	},
	component: lazyRouteComponent(() => import("./features/auth/ChangePasswordPage"), "ChangePasswordPage"),
});

const playersRoute = createRoute({
	getParentRoute: () => publicShellRoute,
	path: "/players",
	component: lazyRouteComponent(() => import("./features/public/PlayersPage"), "PlayersPage"),
});
const teamsRoute = createRoute({
	getParentRoute: () => publicShellRoute,
	path: "/teams",
	component: lazyRouteComponent(() => import("./features/public/TeamsPage"), "TeamsPage"),
});

const publicDashboardRoute = createRoute({
	getParentRoute: () => publicShellRoute,
	path: "/",
	component: lazyRouteComponent(() => import("./features/public/DashboardPage"), "DashboardPage"),
});
// M4.7 (F4-6): las rutas de torneos (públicas y admin) quedaron fuera del
// árbol del MVP; las pantallas siguen en el repo como exploración post-MVP.
const matchesRoute = createRoute({
	getParentRoute: () => publicShellRoute,
	path: "/matches",
	component: lazyRouteComponent(() => import("./features/public/MatchesPage"), "MatchesPage"),
});
const teamDetailRoute = createRoute({
	getParentRoute: () => publicShellRoute,
	path: "/teams/$id",
	component: lazyRouteComponent(() => import("./features/public/TeamDetailPage"), "TeamDetailPage"),
});
const teamRosterRoute = createRoute({
	getParentRoute: () => publicShellRoute,
	path: "/teams/$id/roster",
	component: lazyRouteComponent(() => import("./features/public/TeamRosterPage"), "TeamRosterPage"),
});
const teamMatchesRoute = createRoute({
	getParentRoute: () => publicShellRoute,
	path: "/teams/$id/matches",
	component: lazyRouteComponent(() => import("./features/public/TeamMatchesPage"), "TeamMatchesPage"),
});
const teamStatsRoute = createRoute({
	getParentRoute: () => publicShellRoute,
	path: "/teams/$id/stats",
	component: lazyRouteComponent(() => import("./features/public/TeamStatsPage"), "TeamStatsPage"),
});
const liveMatchRoute = createRoute({
	getParentRoute: () => rootRoute,
	path: "/matches/$id/live",
	component: lazyRouteComponent(() => import("./features/public/LiveMatchPage"), "LiveMatchPage"),
});
// The nav's `En vivo` destination: the same live presentation, inside the public shell, for
// the match that is live right now. See `LiveNowPage` for why the nav does not point at
// `/matches/$id/live`.
const liveRoute = createRoute({
	getParentRoute: () => publicShellRoute,
	path: "/live",
	component: lazyRouteComponent(() => import("./features/public/LiveNowPage"), "LiveNowPage"),
});
const playerDetailRoute = createRoute({
	getParentRoute: () => publicShellRoute,
	path: "/players/$id",
	component: lazyRouteComponent(() => import("./features/public/PlayerDetailPage"), "PlayerDetailPage"),
});

const adminMatchSetupRoute = createRoute({
	getParentRoute: () => adminShellRoute,
	path: "/admin/matches/setup",
	validateSearch: (search: Record<string, unknown>) => search,
	component: lazyRouteComponent(() => import("./features/scoring/MatchSetupPage"), "MatchSetupPage"),
});
const adminScoringRoute = createRoute({
	getParentRoute: () => adminShellRoute,
	path: "/admin/matches/$id/scoring",
	validateSearch: (search: Record<string, unknown>) => search,
	component: lazyRouteComponent(() => import("./features/scoring/ScoringConsolePage"), "ScoringConsolePage"),
});
const adminPointEntryRoute = createRoute({
	getParentRoute: () => adminShellRoute,
	path: "/admin/matches/$id/point-entry",
	validateSearch: (search: Record<string, unknown>) => search,
	component: lazyRouteComponent(() => import("./features/scoring/PointEntryPage"), "PointEntryPage"),
});
const adminSummaryRoute = createRoute({
	getParentRoute: () => adminShellRoute,
	path: "/admin/matches/$id/summary",
	component: lazyRouteComponent(() => import("./features/scoring/PostMatchSummaryPage"), "PostMatchSummaryPage"),
});
const adminStaffRegisterRoute = createRoute({
	getParentRoute: () => adminShellRoute,
	path: "/admin/staff/register",
	// The design's staff screen keeps its create/edit dialog in the same page, opened by the
	// "+ Nuevo integrante" action and each row's "Editar" button
	// (frontend/design/html/voleytrack-admin-gestion.html). The open dialog is therefore part
	// of the URL, exactly like the create-team modals, so a dialog can be linked to and
	// reloaded rather than only reached by a click.
	validateSearch: (search: Record<string, unknown>) => {
		if (typeof search.editar === "string" && search.editar !== "") return { editar: search.editar };
		if (search.nuevo === true || search.nuevo === "1") return { nuevo: true };
		return {};
	},
	component: lazyRouteComponent(() => import("./features/admin/AdminStaffPage"), "AdminStaffPage"),
});
const adminUiStatesRoute = createRoute({
	getParentRoute: () => adminShellRoute,
	path: "/admin/ui-states",
	beforeLoad: () => exigirModoDesarrollo(),
	component: import.meta.env.DEV
		? lazyRouteComponent(() => import("./features/admin/UIStatesBoardPage"), "UIStatesBoardPage")
		: NotFoundView,
});
const adminPlayerCreateRoute = createRoute({
	getParentRoute: () => adminShellRoute,
	path: "/admin/players/create",
	component: lazyRouteComponent(() => import("./features/admin/CreatePlayerPage"), "CreatePlayerPage"),
});
const adminTeamCreateRoute = createRoute({
	getParentRoute: () => adminShellRoute,
	path: "/admin/teams/create",
	// The design's create screen opens its player dialog with a plain `openPlayerModal()`
	// (frontend/design/html/voleytrack-admin-crear-equipo.html): it edits an unsaved in-memory
	// roster on an unsaved form, so there is no record id to put in the URL and the route
	// declares no search contract. The app-only `?modal=assign-player` value left with the
	// assign-free-player dialog, which the design has no counterpart for.
	component: lazyRouteComponent(() => import("./features/admin/CreateTeamPage"), "CreateTeamPage"),
});
// The admin team detail, as a sibling under the resource — the same shape the public
// team detail uses (`/teams/$id`) and the design's own tab set
// (`Detalle · Plantel (n) · Partidos · Estadísticas`,
// frontend/design/html/voleytrack-admin-ver-equipo.html). The design toggles its panels in
// place, but this app renders one route per tab on the public team detail, so the admin
// team detail follows that convention and every tab label it renders resolves to a real
// route.
const adminTeamDetailRoute = createRoute({
	getParentRoute: () => adminShellRoute,
	path: "/admin/teams/$id",
	component: lazyRouteComponent(() => import("./features/admin/AdminTeamDetailPage"), "AdminTeamDetailPage"),
});
const adminTeamRosterRoute = createRoute({
	getParentRoute: () => adminShellRoute,
	path: "/admin/teams/$id/roster",
	component: lazyRouteComponent(() => import("./features/admin/AdminTeamRosterPage"), "AdminTeamRosterPage"),
});
const adminTeamMatchesRoute = createRoute({
	getParentRoute: () => adminShellRoute,
	path: "/admin/teams/$id/matches",
	component: lazyRouteComponent(() => import("./features/admin/AdminTeamMatchesPage"), "AdminTeamMatchesPage"),
});
const adminTeamStatsRoute = createRoute({
	getParentRoute: () => adminShellRoute,
	path: "/admin/teams/$id/stats",
	component: lazyRouteComponent(() => import("./features/admin/AdminTeamStatsPage"), "AdminTeamStatsPage"),
});
const adminMatchCreateRoute = createRoute({
  getParentRoute: () => adminShellRoute,
  path: "/admin/matches/create",
  component: lazyRouteComponent(() => import("./features/admin/CreateMatchPage"), "CreateMatchPage"),
});
const adminMatchesRoute = createRoute({
  getParentRoute: () => adminShellRoute,
  path: "/admin/matches",
  component: lazyRouteComponent(() => import("./features/admin/AdminMatchesPage"), "AdminMatchesPage"),
});
const adminTeamsRoute = createRoute({
	getParentRoute: () => adminShellRoute,
	path: "/admin/teams",
	component: lazyRouteComponent(() => import("./features/admin/AdminTeamsPage"), "AdminTeamsPage"),
});
const adminPlayersRoute = createRoute({
  getParentRoute: () => adminShellRoute,
  path: "/admin/players",
  component: lazyRouteComponent(() => import("./features/admin/AdminPlayersPage"), "AdminPlayersPage"),
});

export const routeTree = rootRoute.addChildren([
	loginRoute,
	changePasswordRoute,
	liveMatchRoute,
	publicShellRoute.addChildren([
		publicDashboardRoute,
		playersRoute,
		teamsRoute,
		matchesRoute,
		liveRoute,
		teamDetailRoute,
		teamRosterRoute,
		teamMatchesRoute,
		teamStatsRoute,
		playerDetailRoute,
	]),
	adminShellRoute.addChildren([
		adminRoute,
		planilleroRoute,
		adminMatchSetupRoute,
		adminScoringRoute,
		adminPointEntryRoute,
		adminSummaryRoute,
		adminStaffRegisterRoute,
		adminUiStatesRoute,
		adminPlayerCreateRoute,
		adminTeamCreateRoute,
		adminTeamDetailRoute,
		adminTeamRosterRoute,
		adminTeamMatchesRoute,
		adminTeamStatsRoute,
		adminMatchCreateRoute,
		adminMatchesRoute,
		adminTeamsRoute,
		adminPlayersRoute,
	]),
]);

export function crearRouter() {
	return createRouter({
		routeTree,
		defaultNotFoundComponent: NotFoundView,
		defaultErrorComponent: RouteErrorView,
	});
}

export const router = crearRouter();

registrarNavegador(async (destino) => {
	await router.navigate({ to: destino });
});

declare module "@tanstack/react-router" {
	interface Register {
		router: typeof router;
	}
}
