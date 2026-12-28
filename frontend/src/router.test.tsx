/* eslint-disable @typescript-eslint/no-explicit-any */ // Dobles de la capa de datos: mocks deliberadamente holgados.
// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider, createRouter } from "@tanstack/react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ARTBOARD_MANIFEST } from "./artboardManifest";
import { LiveMatchPage } from "./features/public/LiveMatchPage";
import { LiveNowPage } from "./features/public/LiveNowPage";
import { MatchSetupPage } from "./features/scoring/MatchSetupPage";
import { ScoringConsolePage } from "./features/scoring/ScoringConsolePage";
import { PointEntryPage } from "./features/scoring/PointEntryPage";
import { PostMatchSummaryPage } from "./features/scoring/PostMatchSummaryPage";
import { AdminStaffPage } from "./features/admin/AdminStaffPage";
import { CreatePlayerPage } from "./features/admin/CreatePlayerPage";
import { CreateTeamPage } from "./features/admin/CreateTeamPage";
import { CreateTournamentPage } from "./features/admin/CreateTournamentPage";
import { CreateMatchPage } from "./features/admin/CreateMatchPage";
import { AdminTournamentMatchesPage } from "./features/admin/AdminTournamentMatchesPage";
import { AdminMatchesPage } from "./features/admin/AdminMatchesPage";
import { AdminPlayersPage } from "./features/admin/AdminPlayersPage";
import { AdminTeamsPage } from "./features/admin/AdminTeamsPage";
import { AdminTeamDetailPage } from "./features/admin/AdminTeamDetailPage";
import { AdminTeamRosterPage } from "./features/admin/AdminTeamRosterPage";
import { AdminTeamMatchesPage } from "./features/admin/AdminTeamMatchesPage";
import { AdminTeamStatsPage } from "./features/admin/AdminTeamStatsPage";
import { AdminTournamentsPage } from "./features/admin/AdminTournamentsPage";
import { AdminTournamentOverviewPage } from "./features/admin/AdminTournamentOverviewPage";
import { AdminTournamentBracketPage } from "./features/admin/AdminTournamentBracketPage";
import { AdminTournamentEditPage } from "./features/admin/AdminTournamentEditPage";
import { AdminTournamentStandingsPage } from "./features/admin/AdminTournamentStandingsPage";
import { AdminTournamentStatsPage } from "./features/admin/AdminTournamentStatsPage";
import { UIStatesBoardPage } from "./features/admin/UIStatesBoardPage";
import { PlanilleroPage } from "./pages/PlanilleroPage";
import { ADMIN, PUBLIC_DASHBOARD, PUBLIC_MATCHES, PUBLIC_PLAYERS, PUBLIC_TEAMS, PUBLIC_TOURNAMENTS } from "./fixtures";
import { PlayerDetailPage } from "./features/public/PlayerDetailPage";
import { PlayersPage } from "./features/public/PlayersPage";
import { TeamMatchesPage } from "./features/public/TeamMatchesPage";
import { TeamRosterPage } from "./features/public/TeamRosterPage";
import { TeamStatsPage } from "./features/public/TeamStatsPage";
import { TeamsPage } from "./features/public/TeamsPage";
import { routeTree } from "./router";
import { crearSesion, guardarSesion, limpiarSesion } from "./api/session";

// F4-3: las pantallas públicas consumen la capa de datos. En esta suite la
// capa queda detenida con proyecciones espejo de los fixtures (mismo
// vocabulario de estados que el backend: PROGRAMADO | EN_CURSO | FINALIZADO),
// de modo que el router se sigue probando de punta a punta sin pedidos.
const apiPartidos = vi.hoisted(() => ({
  usePartidos: vi.fn<(...args: any[]) => any>(),
  usePartido: vi.fn<(...args: any[]) => any>(),
  usePizarra: vi.fn<(...args: any[]) => any>(),
  usePizarras: vi.fn<(...args: any[]) => any>(),
  useEstadisticasPartido: vi.fn<(...args: any[]) => any>(),
  useEquiposPartido: vi.fn<(...args: any[]) => any>(),
  useInicioPartido: vi.fn<(...args: any[]) => any>(),
  useCrearPartido: vi.fn<(...args: any[]) => any>(),
}));
const apiEquipos = vi.hoisted(() => ({
  useEquipos: vi.fn<(...args: any[]) => any>(),
  useEquipo: vi.fn<(...args: any[]) => any>(),
  usePlantel: vi.fn<(...args: any[]) => any>(),
  usePlanteles: vi.fn<(...args: any[]) => any>(),
  useCrearEquipo: vi.fn<(...args: any[]) => any>(),
  useEditarEquipo: vi.fn<(...args: any[]) => any>(),
  useEliminarEquipo: vi.fn<(...args: any[]) => any>(),
  useAsignarJugador: vi.fn<(...args: any[]) => any>(),
  useEditarMiembro: vi.fn<(...args: any[]) => any>(),
  useDesasignarJugador: vi.fn<(...args: any[]) => any>(),
  posiciones: [
    { value: "ARMADOR", label: "Armador" },
    { value: "PUNTA_RECEPTOR", label: "Punta receptor" },
    { value: "OPUESTO", label: "Opuesto" },
    { value: "CENTRAL", label: "Central" },
    { value: "LIBERO", label: "Líbero" },
  ],
  etiquetaPosicion: (posicion: string) =>
    ({ ARMADOR: "Armador", PUNTA_RECEPTOR: "Punta receptor", OPUESTO: "Opuesto", CENTRAL: "Central", LIBERO: "Líbero" })[posicion] ?? posicion,
}));
const apiJugadores = vi.hoisted(() => ({
  useJugadores: vi.fn<(...args: any[]) => any>(),
  useJugador: vi.fn<(...args: any[]) => any>(),
  useCrearJugador: vi.fn<(...args: any[]) => any>(),
  useEditarJugador: vi.fn<(...args: any[]) => any>(),
  useEliminarJugador: vi.fn<(...args: any[]) => any>(),
}));
const apiPizarra = vi.hoisted(() => ({
  usePizarraEnVivo: vi.fn<(...args: any[]) => any>(),
}));
// El flujo de scoring (preparación, puntos y sustituciones) también es capa
// de datos: las consultas se proyectan con las identidades del fixture y las
// mutaciones quedan inactivas hasta que un test las observe.
const apiScoring = vi.hoisted(() => ({
  POSICIONES_CANCHA: [4, 3, 2, 5, 6, 1].map((valor: number) => ({
    value: valor,
    label: `Posición ${valor}`,
    descripcion: "",
  })),
  etiquetaPosicionCancha: (posicion: number) => `Posición ${posicion}`,
  FUNDAMENTOS: ["SAQUE", "ATAQUE", "BLOQUEO", "DEFENSA", "RECEPCION", "ERROR_NO_FORZADO", "ERROR_SAQUE"],
  esFundamentoValido: (valor: string) =>
    ["SAQUE", "ATAQUE", "BLOQUEO", "DEFENSA", "RECEPCION", "ERROR_NO_FORZADO", "ERROR_SAQUE"].includes(valor),
  etiquetaFundamento: (valor: string) =>
    ({
      SAQUE: "Saque",
      ATAQUE: "Ataque",
      BLOQUEO: "Bloqueo",
      DEFENSA: "Defensa",
      RECEPCION: "Recepción",
      ERROR_NO_FORZADO: "Error no forzado",
      ERROR_SAQUE: "Error de saque",
    })[valor] ?? valor,
  useOpcionesPunto: vi.fn<(...args: any[]) => any>(),
  useCrearSet: vi.fn<(...args: any[]) => any>(),
  useGuardarAlineacion: vi.fn<(...args: any[]) => any>(),
  useSeleccionarSaqueInicial: vi.fn<(...args: any[]) => any>(),
  useIniciarPartido: vi.fn<(...args: any[]) => any>(),
  useConfirmarPunto: vi.fn<(...args: any[]) => any>(),
  useRegistrarSustitucion: vi.fn<(...args: any[]) => any>(),
}));

vi.mock("./api/partidos", () => apiPartidos);
vi.mock("./api/equipos", () => apiEquipos);
vi.mock("./api/jugadores", () => apiJugadores);
vi.mock("./api/pizarra", () => apiPizarra);
vi.mock("./api/scoring", () => apiScoring);
vi.mock("./api/usuarios", () => apiUsuarios);
// El alta de planilleros también es capa de datos.
const apiUsuarios = vi.hoisted(() => ({
  useCrearPlanillero: vi.fn<(...args: any[]) => any>(),
}));

function crearJwt(carga: Record<string, unknown>): string {
  const codificar = (valor: string) =>
    btoa(valor).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `${codificar(JSON.stringify({ alg: "HS256" }))}.${codificar(JSON.stringify(carga))}.firma`;
}

function cerosEstadistica() {
  return {
    ataques: 0,
    bloqueos: 0,
    saques: 0,
    errores: 0,
    puntosJugados: 0,
    recepciones: 0,
    erroresNoForzados: 0,
    erroresSaque: 0,
    puntos: 0,
    ataquePorcentaje: 0,
  };
}

function sembrarSesion(rol: "ADMIN" | "PLANILLERO", debeCambiarPassword = false) {
  const sesion = crearSesion(crearJwt({ sub: "1", rol, ver: 1 }), debeCambiarPassword);
  if (!sesion) throw new Error("Sesión de prueba inválida");
  guardarSesion(sesion);
  return sesion;
}

// Each test owns a fresh router. A mounted RouterProvider overwrites the
// router's startTransition with an acknowledgement-based closure and never
// restores it on unmount, so a shared module-level singleton is poisoned for
// every test that runs after the first mount.
function createTestRouter() {
  return createRouter({ routeTree });
}

type RouteTreeLike = { fullPath?: string; children?: readonly unknown[] };

function routePaths(tree: RouteTreeLike) {
  const paths: string[] = [];
  const visit = (route: RouteTreeLike) => {
    if (route.fullPath) paths.push(route.fullPath);
    for (const child of route.children ?? []) {
      visit(child as RouteTreeLike);
    }
  };

  visit(tree);
  return paths;
}

function manifestPath(route: string) {
  return route.split("?")[0].replaceAll(/:([A-Za-z0-9_]+)/g, "$$$1");
}

describe("router", () => {
  let router: ReturnType<typeof createTestRouter>;

  const ok = <T,>(data: T) => ({ data, isPending: false, error: null });

  beforeEach(() => {
    router = createTestRouter();
    // Las guardas de sesión son parte de la navegación: la suite monta el shell
    // admin y sus rutas todo el tiempo, así que cada test arranca con una
    // sesión admin vigente; los tests de guardas la cambian a mano.
    sembrarSesion("ADMIN");

    // Proyecciones espejo de los fixtures para las pantallas públicas.
    const estadoPorStatus = {
      live: "EN_CURSO",
      today: "PROGRAMADO",
      upcoming: "PROGRAMADO",
      finished: "FINALIZADO",
    } as const;
    const partidosEspejo = Object.values(PUBLIC_MATCHES).flat().map((match) => ({
      id: match.id,
      equipoLocalId: match.homeTeamId,
      equipoLocalNombre: match.homeTeamName,
      equipoVisitanteId: match.awayTeamId,
      equipoVisitanteNombre: match.awayTeamName,
      fechaHora: match.scheduledLabel,
      estado: estadoPorStatus[match.status],
    }));
    const equiposEspejo = PUBLIC_TEAMS.map((team) => ({
      id: team.id,
      nombreClub: team.name,
      entrenador: team.coach,
      activo: true,
    }));
    const plantelesEspejo = new Map(
      PUBLIC_TEAMS.map((team) => [
        team.id,
        team.rosterPlayerIds.flatMap((jugadorId) => {
          const jugador = PUBLIC_PLAYERS.find((item) => item.id === jugadorId);
          return jugador
            ? [{
                id: jugador.id,
                nombre: jugador.fullName.split(" ").at(0) ?? jugador.fullName,
                apellido: jugador.fullName.split(" ").slice(1).join(" ") || jugador.fullName,
                fechaNacimiento: "1999-01-01",
                posicion: jugador.position.toUpperCase().replaceAll(" ", "_"),
                dorsal: jugador.number,
                activo: true,
              }]
            : [];
        }),
      ]),
    );

    apiPartidos.usePartidos.mockImplementation((filtros: { estado?: string } = {}) =>
      ok(partidosEspejo.filter((partido) => !filtros.estado || partido.estado === filtros.estado)));
    apiPartidos.usePartido.mockImplementation((partidoId: string) => {
      const partido = partidosEspejo.find((item) => item.id === partidoId);
      return partido ? ok(partido) : { data: undefined, isPending: false, error: new Error("Partido inexistente") };
    });
    apiPartidos.usePizarra.mockImplementation((partidoId: string) => {
      const partido = partidosEspejo.find((item) => item.id === partidoId);
      return ok(
        partido
          ? {
              equipoLocal: { id: partido.equipoLocalId, nombre: partido.equipoLocalNombre },
              equipoVisitante: { id: partido.equipoVisitanteId, nombre: partido.equipoVisitanteNombre },
              setsLocal: 2,
              setsVisitante: 1,
              setActual: null,
              equipoSaqueId: null,
              estadoPartido: partido.estado,
              estadoSet: null,
              ultimosEventos: [],
              estadisticas: {
                sets: [],
                equipoLocal: { equipoId: partido.equipoLocalId, nombre: partido.equipoLocalNombre, totales: cerosEstadistica(), jugadores: [] },
                equipoVisitante: { equipoId: partido.equipoVisitanteId, nombre: partido.equipoVisitanteNombre, totales: cerosEstadistica(), jugadores: [] },
              },
            }
          : undefined,
      );
    });
    apiPartidos.usePizarras.mockImplementation((ids: string[]) => ids.map(() => ok(undefined)));
    apiPartidos.useInicioPartido.mockReturnValue(ok(undefined));
    apiPartidos.useEquiposPartido.mockImplementation((partidoId: string) => {
      const partido = partidosEspejo.find((item) => item.id === partidoId);
      return ok(
        partido
          ? {
              local: { id: partido.equipoLocalId, nombre: partido.equipoLocalNombre },
              visitante: { id: partido.equipoVisitanteId, nombre: partido.equipoVisitanteNombre },
              setActual: 1,
              puntosLocal: 0,
              puntosVisitante: 0,
            }
          : undefined,
      );
    });
    apiEquipos.useEquipos.mockReturnValue(ok(equiposEspejo));
    apiEquipos.useEquipo.mockImplementation((equipoId: string) => {
      const equipo = equiposEspejo.find((item) => item.id === equipoId);
      return equipo ? ok(equipo) : { data: undefined, isPending: false, error: new Error("Equipo inexistente") };
    });
    apiEquipos.usePlantel.mockImplementation((equipoId: string) => ok(plantelesEspejo.get(equipoId) ?? []));
    apiEquipos.usePlanteles.mockImplementation((ids: string[]) => ids.map((id) => ok(plantelesEspejo.get(id) ?? [])));
    apiJugadores.useJugadores.mockReturnValue(ok(
      PUBLIC_PLAYERS.map((jugador) => ({
        id: jugador.id,
        nombre: jugador.fullName.split(" ").at(0) ?? jugador.fullName,
        apellido: jugador.fullName.split(" ").slice(1).join(" ") || jugador.fullName,
        fechaNacimiento: "1999-01-01",
        activo: true,
      })),
    ));
    apiJugadores.useJugador.mockImplementation((jugadorId: string) => {
      const jugador = PUBLIC_PLAYERS.find((item) => item.id === jugadorId);
      return jugador
        ? ok({
            id: jugador.id,
            nombre: jugador.fullName.split(" ").at(0) ?? jugador.fullName,
            apellido: jugador.fullName.split(" ").slice(1).join(" ") || jugador.fullName,
            fechaNacimiento: "1999-01-01",
            activo: true,
          })
        : { data: undefined, isPending: false, error: new Error("Jugador inexistente") };
    });

    // Las mutaciones de administración son dobles inactivos: las pantallas
    // solo las reciben para llamarlas en sus envíos.
    const mutacionInactiva = () => ({ mutate: vi.fn(), isPending: false });
    apiEquipos.useCrearEquipo.mockImplementation(mutacionInactiva);
    apiEquipos.useEditarEquipo.mockImplementation(mutacionInactiva);
    apiEquipos.useEliminarEquipo.mockImplementation(mutacionInactiva);
    apiEquipos.useAsignarJugador.mockImplementation(mutacionInactiva);
    apiEquipos.useEditarMiembro.mockImplementation(mutacionInactiva);
    apiEquipos.useDesasignarJugador.mockImplementation(mutacionInactiva);
    apiJugadores.useCrearJugador.mockImplementation(mutacionInactiva);
    apiJugadores.useEditarJugador.mockImplementation(mutacionInactiva);
    apiJugadores.useEliminarJugador.mockImplementation(mutacionInactiva);
    apiPartidos.useCrearPartido.mockImplementation(mutacionInactiva);
    apiUsuarios.useCrearPlanillero.mockImplementation(mutacionInactiva);
    apiScoring.useCrearSet.mockImplementation(mutacionInactiva);
    apiScoring.useGuardarAlineacion.mockImplementation(mutacionInactiva);
    apiScoring.useSeleccionarSaqueInicial.mockImplementation(mutacionInactiva);
    apiScoring.useIniciarPartido.mockImplementation(mutacionInactiva);
    apiScoring.useConfirmarPunto.mockImplementation(mutacionInactiva);
    apiScoring.useRegistrarSustitucion.mockImplementation(mutacionInactiva);
    apiScoring.useOpcionesPunto.mockImplementation((_setId: string, equipoId: string) =>
      ok({
        equipoId,
        equipoNombre: equiposEspejo.find((equipo) => equipo.id === equipoId)?.nombreClub ?? "",
        jugadores: [],
        Fundamentos: [...apiScoring.FUNDAMENTOS],
      }),
    );

    // La sesión en vivo espejo toma las identidades del último partido pedido.
    let ultimoPartido: (typeof partidosEspejo)[number] | undefined;
    apiPartidos.usePartido.mockImplementation((partidoId: string) => {
      const partido = partidosEspejo.find((item) => item.id === partidoId);
      ultimoPartido = partido;
      return partido ? ok(partido) : { data: undefined, isPending: false, error: new Error("Partido inexistente") };
    });
    apiPizarra.usePizarraEnVivo.mockImplementation((partidoId: string) => {
      // El cuadro se resuelve por el partido pedido; si la pantalla no pasa
      // identificador, se usa la última identidad vista.
      const base = partidosEspejo.find((item) => item.id === partidoId) ?? ultimoPartido;
      return {
        pizarra: base
          ? {
              equipoLocal: { id: base.equipoLocalId, nombre: base.equipoLocalNombre },
              equipoVisitante: { id: base.equipoVisitanteId, nombre: base.equipoVisitanteNombre },
              setsLocal: 2,
              setsVisitante: 1,
              setActual: { numeroSet: 3, esTieBreak: false, limitePuntos: 25, puntosLocal: 21, puntosVisitante: 18 },
              equipoSaqueId: base.equipoLocalId,
              estadoPartido: base.estado,
              estadoSet: base.estado === "EN_CURSO" ? "EN_CURSO" : null,
              ultimosEventos: [],
              estadisticas: null,
            }
          : null,
        estadoConexion: "en_vivo",
        ultimoEvento: null,
      };
    });
  });

  // Each test mounts a RouterProvider over its own router, and a mounted provider patches
  // window.history.pushState/replaceState and registers its own popstate listener without
  // undoing either on unmount. Without this, the file accumulated one chained pushState
  // patch and one listener per mount across its ~30 mounts. `destroy()` is the public
  // @tanstack/history API that restores the originals and removes the listener.
  afterEach(() => {
    router.history.destroy();
    limpiarSesion();
  });

  it("exposes the auth route and admin shell subtree", () => {
    const topLevelRoutes = router.routeTree.children ?? [];
    const topLevelPaths = topLevelRoutes.map((route) => route.path);

    expect(topLevelPaths).toContain("login");
    // The app-only `/shell` route and its /results, /gallery and /fantasy PlaceholderPage
    // children were deleted with the legacy AppShell they existed to feed: nothing linked to
    // them, and /results and /fantasy duplicated the real /matches and /tournaments screens.
    // `/shell` was a pathless layout route, so the proof is its id and the children's
    // full paths, not a top-level path segment.
    expect(topLevelRoutes.map((route) => route.id as string)).not.toContain("/shell");
    const allPaths = routePaths(router.routeTree);
    expect(allPaths).not.toContain("/results");
    expect(allPaths).not.toContain("/gallery");
    expect(allPaths).not.toContain("/fantasy");

    const adminShellRoute = topLevelRoutes.find((route) => route.id === "/admin");
    const adminShellPaths = (adminShellRoute?.children as Array<{ path: string }> | undefined)
      ?.map((route) => route.path) ?? [];
    expect(adminShellPaths).toContain("admin");
    expect(adminShellPaths).toContain("planillero");
  });

  it("renders the public dashboard only at the root route", () => {
    const topLevelRoutes = router.routeTree.children ?? [];
    const publicShellRoute = topLevelRoutes.find((route) => route.id === "/public");
    const publicChildren = publicShellRoute?.children as
      | Array<{ path: string; fullPath: string; options?: { component?: unknown } }>
      | undefined;
    const publicPaths = publicChildren?.map((route) => route.path) ?? [];
    const allPaths = routePaths(router.routeTree);

    expect(publicPaths).toContain("/");
    expect(publicPaths).toContain("matches");
    // /stats was a PlaceholderPage with no design counterpart and no working screen; its
    // route and its single nav entry were removed, so the public subtree must not expose it.
    // `/teams/:id/stats` and `/tournaments/:id/stats` below are real screens and stay.
    expect(publicPaths).not.toContain("stats");
    expect(publicPaths).toContain("players");
    expect(publicPaths).toContain("teams");
    expect(allPaths).not.toContain("/stats");
    // `/teams` and `/players` stopped being PlaceholderPage routes when their real screens
    // landed (T14/T15): the routes stay, and these assertions now pin the real components
    // rather than deleting the protection the placeholder assertions used to give them.
    expect(allPaths).toContain("/teams");
    expect(allPaths).toContain("/players");
    expect(publicPaths).not.toContain("matches/$id/live");
    expect(publicPaths).toContain("live");
    expect(publicPaths).toContain("teams/$id");
    expect(publicPaths).toContain("teams/$id/roster");
    expect(publicPaths).toContain("teams/$id/stats");
    const teamsRoute = publicChildren?.find(
      (route) => route.fullPath === "/teams",
    );
    const playersRoute = publicChildren?.find(
      (route) => route.fullPath === "/players",
    );
    expect(teamsRoute?.options?.component).toBe(TeamsPage);
    expect(playersRoute?.options?.component).toBe(PlayersPage);
    const rosterRoute = publicChildren?.find(
      (route) => route.fullPath === "/teams/$id/roster",
    );
    const matchesRoute = publicChildren?.find(
      (route) => route.fullPath === "/teams/$id/matches",
    );
    const liveMatchRoute = topLevelRoutes.find(
      (route) => route.fullPath === "/matches/$id/live",
    );
    // The nav's `En vivo` destination is a separate route inside this public shell, pinned
    // here next to the standalone `/matches/$id/live` so the two cannot collapse into one.
    const liveRoute = publicChildren?.find((route) => route.fullPath === "/live");
    expect(liveRoute?.options?.component).toBe(LiveNowPage);
    const statsRoute = publicChildren?.find(
      (route) => route.fullPath === "/teams/$id/stats",
    );
    expect(liveMatchRoute?.options?.component).toBe(LiveMatchPage);
    expect(rosterRoute?.options?.component).toBe(TeamRosterPage);
    expect(matchesRoute?.options?.component).toBe(TeamMatchesPage);
    expect(statsRoute?.options?.component).toBe(TeamStatsPage);
    const playerDetailRoute = publicChildren?.find(
      (route) => route.fullPath === "/players/$id",
    );
    expect(playerDetailRoute?.options?.component).toBe(PlayerDetailPage);
    expect(publicPaths).not.toContain("dashboard");
    expect(allPaths).not.toContain("/dashboard");
  });

  it("renders the live-detail route as a standalone shell without the public sidebar", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    const match = PUBLIC_DASHBOARD.live.featured.match;

    await act(async () => {
      await router.navigate({
        to: "/matches/$id/live",
        params: { id: match.id },
      });
      root.render(<RouterProvider router={router} />);
    });

    expect(window.location.pathname).toBe(`/matches/${match.id}/live`);
    expect(container.querySelector('[data-testid="live-match-shell"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="live-match-header"]')).not.toBeNull();
    expect(container.querySelector("aside")).toBeNull();
    expect(container.querySelector('[aria-label="Navegación Público"]')).toBeNull();
    expect(container.querySelector('[aria-label="Buscar en VoleyTrack"]')).toBeNull();

    await act(async () => root.unmount());
    container.remove();
  });

  it("renders every canonical dashboard live ID through the public live-detail route", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    const dashboardLive = [
      PUBLIC_DASHBOARD.live.featured,
      ...PUBLIC_DASHBOARD.live.compact,
    ];

    for (const { match } of dashboardLive) {
      await act(async () => {
        await router.navigate({
          to: "/matches/$id/live",
          params: { id: match.id },
        });
        root.render(<RouterProvider router={router} />);
      });

      // F4-3: el detalle ya no publica torneo (fuera del MVP); el vínculo
      // coherente es el partido y sus dos identidades.
      expect(window.location.pathname).toBe(`/matches/${match.id}/live`);
      expect(container.querySelector('[data-testid="live-match-scoreboard"]')).not.toBeNull();
      expect(container.querySelector(`[data-match-id="${match.id}"]`)).not.toBeNull();
      expect(container.textContent).toContain(match.homeTeamName);
      expect(container.textContent).toContain(match.awayTeamName);
    }

    await act(async () => root.unmount());
    container.remove();
  });

  it("exposes scorer routes and their modal search contracts", () => {
    const topLevelRoutes = router.routeTree.children ?? [];
    const adminShellRoute = topLevelRoutes.find((route) => route.id === "/admin");
    const adminChildren = adminShellRoute?.children as
      | Array<{
          fullPath: string;
          options?: {
            component?: unknown;
            validateSearch?: (search: Record<string, unknown>) => Record<string, unknown>;
          };
        }>
      | undefined;
    const matchSetupRoute = adminChildren?.find(
      (route) => route.fullPath === "/admin/matches/setup",
    );

    // The planillero is ONE route with the design's two views: `#assigned-view` is `/planillero`
    // itself and `#setup-view` is `?partido=<id>`, the same search-carries-the-view shape the
    // scoring routes below use. So the path the admin navigation points at does not move, and the
    // setup view is linkable and reloadable instead of living only in component state.
    const planilleroRoute = adminChildren?.find(
      (route) => route.fullPath === "/planillero",
    );
    expect(planilleroRoute?.options?.component).toBe(PlanilleroPage);
    expect(planilleroRoute?.options?.validateSearch?.({ partido: ADMIN.matches[1].id })).toEqual({
      partido: ADMIN.matches[1].id,
    });
    // A junk or empty value resolves to the list, because the design only reaches the setup view
    // from a list entry and models no not-found state for it.
    expect(planilleroRoute?.options?.validateSearch?.({ partido: "" })).toEqual({});
    expect(planilleroRoute?.options?.validateSearch?.({ partido: 7 })).toEqual({});

    expect(matchSetupRoute?.options?.component).toBe(MatchSetupPage);
    expect(matchSetupRoute?.options?.validateSearch?.({ modal: "player-selection" })).toEqual({
      modal: "player-selection",
    });

    const scoringRoute = adminChildren?.find(
      (route) => route.fullPath === "/admin/matches/$id/scoring",
    );
    expect(routePaths(router.routeTree)).toContain("/admin/matches/$id/scoring");
    expect(scoringRoute?.options?.component).toBe(ScoringConsolePage);
    expect(scoringRoute?.options?.validateSearch?.({ modal: "substitution", view: "scoreboard" })).toEqual({
      modal: "substitution",
      view: "scoreboard",
    });

    const pointEntryRoute = adminChildren?.find(
      (route) => route.fullPath === "/admin/matches/$id/point-entry",
    );
    expect(pointEntryRoute?.options?.component).toBe(PointEntryPage);
    expect(pointEntryRoute?.options?.validateSearch?.({ step: "point-step-action" })).toEqual({
      step: "point-step-action",
    });

    const summaryRoute = adminChildren?.find(
      (route) => route.fullPath === "/admin/matches/$id/summary",
    );
    expect(summaryRoute?.options?.component).toBe(PostMatchSummaryPage);

    const staffRegisterRoute = adminChildren?.find(
      (route) => route.fullPath === "/admin/staff/register",
    );
    expect(staffRegisterRoute?.options?.component).toBe(AdminStaffPage);
    // The design's staff screen hosts its create/edit dialog in the same page
    // (frontend/design/html/voleytrack-admin-gestion.html), so the open dialog is part of the
    // route's search contract rather than unreachable component state.
    expect(staffRegisterRoute?.options?.validateSearch?.({ editar: "staff-planillero-mariana-lopez" })).toEqual({
      editar: "staff-planillero-mariana-lopez",
    });
    expect(staffRegisterRoute?.options?.validateSearch?.({ nuevo: "1" })).toEqual({ nuevo: true });
    expect(staffRegisterRoute?.options?.validateSearch?.({ editar: "" })).toEqual({});
    // `/admin/settings` was a PlaceholderPage: the design's admin navigation has no such
    // destination (frontend/design/html/voleytrack-admin-gestion.html lists Staff & gestión,
    // Partidos, Equipos, Jugadores, Torneos), and the nav only points at screens that render,
    // so the route and its single nav entry were removed with it.
    expect(routePaths(router.routeTree)).not.toContain("/admin/settings");

    const createPlayerRoute = adminChildren?.find(
      (route) => route.fullPath === "/admin/players/create",
    );
    expect(createPlayerRoute?.options?.component).toBe(CreatePlayerPage);

    const createTeamRoute = adminChildren?.find(
      (route) => route.fullPath === "/admin/teams/create",
    );
    expect(createTeamRoute?.options?.component).toBe(CreateTeamPage);
    // The design's create screen opens its player dialog with plain component state
    // (`openPlayerModal()`, frontend/design/html/voleytrack-admin-crear-equipo.html) and the
    // app-only assign-free-player dialog is gone, so the route declares no search contract.
    expect(createTeamRoute?.options?.validateSearch).toBeUndefined();

    // The admin team detail: the design's own tab set
    // (frontend/design/html/voleytrack-admin-ver-equipo.html) as one real route per label, a
    // sibling under the resource — the shape the admin tournament cluster uses.
    const teamDetailRoute = adminChildren?.find(
      (route) => route.fullPath === "/admin/teams/$id",
    );
    expect(teamDetailRoute?.options?.component).toBe(AdminTeamDetailPage);

    const teamRosterRoute = adminChildren?.find(
      (route) => route.fullPath === "/admin/teams/$id/roster",
    );
    expect(teamRosterRoute?.options?.component).toBe(AdminTeamRosterPage);

    const teamMatchesRoute = adminChildren?.find(
      (route) => route.fullPath === "/admin/teams/$id/matches",
    );
    expect(teamMatchesRoute?.options?.component).toBe(AdminTeamMatchesPage);

    const teamStatsRoute = adminChildren?.find(
      (route) => route.fullPath === "/admin/teams/$id/stats",
    );
    expect(teamStatsRoute?.options?.component).toBe(AdminTeamStatsPage);

    const createTournamentRoute = adminChildren?.find(
      (route) => route.fullPath === "/admin/tournaments/create",
    );
    expect(createTournamentRoute?.options?.component).toBe(CreateTournamentPage);

    const createMatchRoute = adminChildren?.find(
      (route) => route.fullPath === "/admin/matches/create",
    );
    expect(createMatchRoute?.options?.component).toBe(CreateMatchPage);

    const uiStatesRoute = adminChildren?.find(
      (route) => route.fullPath === "/admin/ui-states",
    );
    expect(uiStatesRoute?.options?.component).toBe(UIStatesBoardPage);

    const tournamentsRoute = adminChildren?.find(
      (route) => route.fullPath === "/admin/tournaments",
    );
    expect(tournamentsRoute?.options?.component).toBe(AdminTournamentsPage);

    const matchesRoute = adminChildren?.find(
      (route) => route.fullPath === "/admin/matches",
    );
    expect(matchesRoute?.options?.component).toBe(AdminMatchesPage);

    const teamsRoute = adminChildren?.find(
      (route) => route.fullPath === "/admin/teams",
    );
    expect(teamsRoute?.options?.component).toBe(AdminTeamsPage);

    const playersRoute = adminChildren?.find(
      (route) => route.fullPath === "/admin/players",
    );
    expect(playersRoute?.options?.component).toBe(AdminPlayersPage);

    const tournamentMatchesRoute = adminChildren?.find(
      (route) => route.fullPath === "/admin/tournaments/$id/matches",
    );
    expect(tournamentMatchesRoute?.options?.component).toBe(AdminTournamentMatchesPage);

    const tournamentStandingsRoute = adminChildren?.find(
      (route) => route.fullPath === "/admin/tournaments/$id/standings",
    );
    expect(tournamentStandingsRoute?.options?.component).toBe(AdminTournamentStandingsPage);

    // The three admin tournament routes this slice added: the overview the design's own detail
    // page opens on, the bracket panel, and the edit form (frontend/design/html/
    // voleytrack-admin-ver-torneo.html, voleytrack-admin-ver-copa.html and
    // voleytrack-admin-editar-torneo.html).
    const tournamentOverviewRoute = adminChildren?.find(
      (route) => route.fullPath === "/admin/tournaments/$id",
    );
    expect(tournamentOverviewRoute?.options?.component).toBe(AdminTournamentOverviewPage);

    const tournamentBracketRoute = adminChildren?.find(
      (route) => route.fullPath === "/admin/tournaments/$id/bracket",
    );
    expect(tournamentBracketRoute?.options?.component).toBe(AdminTournamentBracketPage);

    const tournamentEditRoute = adminChildren?.find(
      (route) => route.fullPath === "/admin/tournaments/$id/edit",
    );
    expect(tournamentEditRoute?.options?.component).toBe(AdminTournamentEditPage);

    const tournamentStatsRoute = adminChildren?.find(
      (route) => route.fullPath === "/admin/tournaments/$id/stats",
    );
    expect(tournamentStatsRoute?.options?.component).toBe(AdminTournamentStatsPage);
  });

  it("renders the loading state when the real router receives a representative state override", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    await act(async () => {
      await router.navigate({ to: "/tournaments", search: { state: "loading" } });
      root.render(<RouterProvider router={router} />);
    });

    expect(window.location.pathname).toBe("/tournaments");
    expect(window.location.search).toBe("?state=loading");
    expect(container.textContent).toContain("Cargando contenido");
    expect(container.textContent).not.toContain("Lista de torneos");

    await act(async () => root.unmount());
    container.remove();
  });

  it("renders the substitution dialog when the real router navigates to its canonical URL", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    await act(async () => {
      await router.navigate({
        to: "/admin/matches/$id/scoring",
        params: { id: PUBLIC_MATCHES.live[0].id },
        search: { set: "set-1", modal: "substitution" },
      });
      root.render(<RouterProvider router={router} />);
    });

    expect(window.location.pathname).toBe(`/admin/matches/${PUBLIC_MATCHES.live[0].id}/scoring`);
    expect(window.location.search).toBe("?set=set-1&modal=substitution");
    // El diálogo de sustitución lleva el nombre real del equipo de la pizarra.
    expect(container.querySelector('[role="dialog"]')?.textContent).toContain("Sustitución - ");
    expect(container.querySelector('[role="dialog"]')?.textContent).toContain("Jugador que SALE (en cancha)");

    await act(async () => root.unmount());
    container.remove();
  });

  it("renders the point entry action step when the real router navigates to its canonical URL", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    await act(async () => {
      await router.navigate({
        to: "/admin/matches/$id/point-entry",
        params: { id: PUBLIC_MATCHES.live[0].id },
        search: { set: "set-1", step: "point-step-action" },
      });
      root.render(<RouterProvider router={router} />);
    });

    expect(window.location.pathname).toBe(`/admin/matches/${PUBLIC_MATCHES.live[0].id}/point-entry`);
    expect(window.location.search).toBe("?set=set-1&step=point-step-action");
    expect(container.textContent).toContain("Seleccionar jugador");

    await act(async () => root.unmount());
    container.remove();
  });

  it("renders the staff management screen when the real router navigates to its canonical URL", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    await act(async () => {
      await router.navigate({ to: "/admin/staff/register" });
      root.render(<RouterProvider router={router} />);
    });

    expect(window.location.pathname).toBe("/admin/staff/register");
    // Con el alta real de planilleros la pantalla no muestra filas fingidas:
    // el backend todavía no publica listado del staff, y lo que muestra es el
    // estado explícito más la acción de alta.
    expect(container.textContent).toContain("Staff & gestión");
    expect(container.textContent).toContain("+ Nuevo integrante");
    expect(container.textContent).toContain("Sin planilleros registrados");

    // The dialog's own search contract: `?nuevo=1` opens the real alta. El
    // `?editar=` del prototipo no tiene registro que editar (no hay listado):
    // se ignora en lugar de fingir el modo.
    await act(async () => {
      await router.navigate({ to: "/admin/staff/register", search: { nuevo: true } });
    });

    expect(window.location.search).toBe("?nuevo=true");
    expect(container.querySelector('[role="dialog"]')).not.toBeNull();
    expect(container.textContent).toContain("Nuevo planillero");

    await act(async () => {
      await router.navigate({ to: "/admin/staff/register", search: { editar: "x" } });
    });
    expect(container.querySelector('[role="dialog"]')).toBeNull();

    await act(async () => root.unmount());
    container.remove();
  });

  it("renders create player through the real admin router shell", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    await act(async () => {
      await router.navigate({ to: "/admin/players/create" });
      root.render(<RouterProvider router={router} />);
    });

    expect(window.location.pathname).toBe("/admin/players/create");
    expect(container.textContent).toContain("Crear jugador");

    await act(async () => root.unmount());
    container.remove();
  });

  it("renders create tournament through the real admin router shell", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    await act(async () => {
      await router.navigate({ to: "/admin/tournaments/create" });
      root.render(<RouterProvider router={router} />);
    });

    expect(window.location.pathname).toBe("/admin/tournaments/create");
    expect(container.textContent).toContain("Nuevo torneo");

    await act(async () => root.unmount());
    container.remove();
  });

  it("renders create team through the real admin router shell", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    await act(async () => {
      await router.navigate({ to: "/admin/teams/create" });
      root.render(<RouterProvider router={router} />);
    });

    expect(window.location.pathname).toBe("/admin/teams/create");
    expect(container.textContent).toContain("Crear equipo");

    await act(async () => root.unmount());
    container.remove();
  });

  it("renders the create-team player dialog from component state without a modal URL", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    await act(async () => {
      await router.navigate({ to: "/admin/teams/create" });
      root.render(<RouterProvider router={router} />);
    });

    expect(window.location.pathname).toBe("/admin/teams/create");
    // The route declares no search contract, so the old modal query is not a destination and
    // the dialog is closed until the roster button opens it.
    expect(window.location.search).toBe("");
    expect(container.querySelector('[role="dialog"]')).toBeNull();

    await act(async () => {
      [...container.querySelectorAll("button")]
        .find((button) => button.textContent === "Agregar jugador")
        ?.click();
    });

    expect(container.querySelector('[role="dialog"]')?.textContent).toContain("Crear jugador");

    await act(async () => root.unmount());
    container.remove();
  });

  it("renders create match through the real admin router shell", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    await act(async () => {
      await router.navigate({ to: "/admin/matches/create" });
      root.render(<RouterProvider router={router} />);
    });

    expect(window.location.pathname).toBe("/admin/matches/create");
    expect(container.textContent).toContain("Crear partido");
    expect(container.querySelector('a[href="/admin/matches"]')).not.toBeNull();

    await act(async () => root.unmount());
    container.remove();
  });

  it("renders the five-state board through the real admin router shell", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    await act(async () => {
      await router.navigate({ to: "/admin/ui-states" });
      root.render(<RouterProvider router={router} />);
    });

    expect(window.location.pathname).toBe("/admin/ui-states");
    expect(container.querySelector('a[href="/admin"]')).not.toBeNull();
    expect(container.textContent).toContain("Estados de interfaz");
    expect(container.querySelectorAll('[data-testid="ui-state"]')).toHaveLength(5);

    await act(async () => root.unmount());
    container.remove();
  });

  it("renders admin matches through the real admin router shell", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    await act(async () => {
      await router.navigate({ to: "/admin/matches" });
      root.render(<RouterProvider router={router} />);
    });

    expect(window.location.pathname).toBe("/admin/matches");
    expect(container.textContent).toContain("Consulta la programación y gestiona los partidos creados.");
    expect(container.textContent).toContain(Object.values(PUBLIC_MATCHES).flat()[0].homeTeamName);

    await act(async () => root.unmount());
    container.remove();
  });

  it("renders admin teams through the real admin router shell", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    await act(async () => {
      await router.navigate({ to: "/admin/teams" });
      root.render(<RouterProvider router={router} />);
    });

    expect(window.location.pathname).toBe("/admin/teams");
    expect(container.textContent).toContain("Listado de equipos. Seleccioná un equipo para ver su detalle.");
    expect(container.textContent).toContain(PUBLIC_TEAMS[0].name);

    await act(async () => root.unmount());
    container.remove();
  });

  it("renders the admin team detail and its tab routes through the real router", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    const team = ADMIN.teams[0];

    await act(async () => {
      await router.navigate({ to: "/admin/teams/$id", params: { id: team.id } });
      root.render(<RouterProvider router={router} />);
    });

    expect(window.location.pathname).toBe(`/admin/teams/${team.id}`);
    expect(container.textContent).toContain(team.name);
    expect(container.textContent).toContain("Perfil");
    // The admin navigation's team entry is the SECTION this detail belongs to. It contains the
    // current location but is not it, so it carries `location` - the value ARIA defines for
    // exactly this - while the page itself is the `Detalle` tab below.
    //
    // This assertion pinned `page` before the semantics pass, which was the defect: on this
    // nested route the sidebar entry and the tab both announced themselves as the current page.
    expect(container.querySelector('aside a[aria-current="location"][href="/admin/teams"]')).not.toBeNull();
    expect(container.querySelector('aside a[aria-current="page"]')).toBeNull();
    expect(
      container.querySelector(`a[aria-current="page"][href="/admin/teams/${team.id}"]`),
    ).not.toBeNull();

    await act(async () => {
      await router.navigate({ to: "/admin/teams/$id/roster", params: { id: team.id } });
    });
    expect(window.location.pathname).toBe(`/admin/teams/${team.id}/roster`);
    expect(container.textContent).toContain("Altura");

    await act(async () => {
      await router.navigate({ to: "/admin/teams/$id/matches", params: { id: team.id } });
    });
    expect(window.location.pathname).toBe(`/admin/teams/${team.id}/matches`);
    expect(container.textContent).toContain("Partidos");

    await act(async () => {
      await router.navigate({ to: "/admin/teams/$id/stats", params: { id: team.id } });
    });
    expect(window.location.pathname).toBe(`/admin/teams/${team.id}/stats`);
    expect(container.textContent).toContain("Jugadores");

    await act(async () => root.unmount());
    container.remove();
  });

  it("renders the planillero's assigned matches and its setup view through the real router", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    const match = ADMIN.matches.find((item) => item.status === "upcoming")!;

    await act(async () => {
      await router.navigate({ to: "/planillero" });
      root.render(<RouterProvider router={router} />);
    });

    expect(window.location.pathname).toBe("/planillero");
    expect(container.textContent).toContain("Partidos asignados");
    expect(container.textContent).toContain(`${match.homeTeamName} vs ${match.awayTeamName}`);
    // The design's match row is the entry point to the setup view, and here it is a real link.
    expect(
      container.querySelector(`a[data-match-id="${match.id}"]`)?.getAttribute("href"),
    ).toBe(`/planillero?partido=${match.id}`);

    await act(async () => {
      await router.navigate({ to: "/planillero", search: { partido: match.id } });
    });

    expect(window.location.search).toBe(`?partido=${match.id}`);
    expect(container.textContent).toContain("Setup");
    expect(container.textContent).toContain("Partido seleccionado");
    expect(container.textContent).toContain("contra");
    expect(container.textContent).not.toContain("Partidos asignados");
    expect(
      container.querySelector('a[href="/admin/matches/setup?partido=' + match.id + '"]'),
    ).not.toBeNull();

    await act(async () => root.unmount());
    container.remove();
  });

  it("renders the unknown admin team fallback when the real router navigates to its URL", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    await act(async () => {
      await router.navigate({ to: "/admin/teams/$id", params: { id: "missing-team" } });
      root.render(<RouterProvider router={router} />);
    });

    expect(window.location.pathname).toBe("/admin/teams/missing-team");
    expect(container.textContent).toContain("Equipo no encontrado");
    expect(container.querySelector('a[href="/admin/teams"]')).not.toBeNull();

    await act(async () => root.unmount());
    container.remove();
  });

  it("renders admin players through the real admin router shell", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    await act(async () => {
      await router.navigate({ to: "/admin/players" });
      root.render(<RouterProvider router={router} />);
    });

    expect(window.location.pathname).toBe("/admin/players");
    expect(container.textContent).toContain("Jugadores del catálogo, con su equipo y posición cuando están asignados.");
    expect(container.textContent).toContain(
      PUBLIC_PLAYERS[0].fullName.split(" ").slice(1).join(" ") || PUBLIC_PLAYERS[0].fullName,
    );

    await act(async () => root.unmount());
    container.remove();
  });

  it("renders admin tournaments through the real admin router shell", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    await act(async () => {
      await router.navigate({ to: "/admin/tournaments" });
      root.render(<RouterProvider router={router} />);
    });

    expect(window.location.pathname).toBe("/admin/tournaments");
    expect(container.textContent).toContain("Administrá y consultá los torneos registrados.");
    expect(container.textContent).toContain(ADMIN.tournaments[0].name);

    await act(async () => root.unmount());
    container.remove();
  });

  it("renders admin tournament matches when the real router navigates to the known fixture URL", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    const tournament = ADMIN.tournaments[0];

    await act(async () => {
      await router.navigate({
        to: "/admin/tournaments/$id/matches",
        params: { id: tournament.id },
      });
      root.render(<RouterProvider router={router} />);
    });

    expect(window.location.pathname).toBe(`/admin/tournaments/${tournament.id}/matches`);
    expect(container.textContent).toContain(tournament.name);
    expect(container.textContent).toContain("Partidos programados");

    await act(async () => root.unmount());
    container.remove();
  });

  it("renders admin tournament standings when the real router navigates to the known fixture URL", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    const tournament = ADMIN.tournaments[0];

    await act(async () => {
      await router.navigate({
        to: "/admin/tournaments/$id/standings",
        params: { id: tournament.id },
      });
      root.render(<RouterProvider router={router} />);
    });

    expect(window.location.pathname).toBe(`/admin/tournaments/${tournament.id}/standings`);
    expect(container.textContent).toContain(tournament.name);
    expect(container.textContent).toContain("Clasificación");

    await act(async () => root.unmount());
    container.remove();
  });

  it("renders admin tournament stats when the real router navigates to the known fixture URL", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    const tournament = ADMIN.tournaments[0];

    await act(async () => {
      await router.navigate({
        to: "/admin/tournaments/$id/stats",
        params: { id: tournament.id },
      });
      root.render(<RouterProvider router={router} />);
    });

    expect(window.location.pathname).toBe(`/admin/tournaments/${tournament.id}/stats`);
    expect(container.textContent).toContain(tournament.name);
    expect(container.textContent).toContain("Ranking de Jugadores · Puntos Totales");

    await act(async () => root.unmount());
    container.remove();
  });

  it("renders the admin tournament overview, bracket and edit routes through the real router", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    const tournament = ADMIN.tournaments[0];

    await act(async () => {
      await router.navigate({ params: { id: tournament.id }, to: "/admin/tournaments/$id" });
      root.render(<RouterProvider router={router} />);
    });

    expect(window.location.pathname).toBe(`/admin/tournaments/${tournament.id}`);
    expect(container.textContent).toContain(tournament.name);
    expect(container.textContent).toContain("Clasificación");

    await act(async () => {
      await router.navigate({ params: { id: tournament.id }, to: "/admin/tournaments/$id/bracket" });
    });

    expect(window.location.pathname).toBe(`/admin/tournaments/${tournament.id}/bracket`);
    expect(container.textContent).toContain("Llaves de playoffs");

    await act(async () => {
      await router.navigate({ params: { id: tournament.id }, to: "/admin/tournaments/$id/edit" });
    });

    expect(window.location.pathname).toBe(`/admin/tournaments/${tournament.id}/edit`);
    expect(container.textContent).toContain("Editar torneo");
    expect(container.textContent).toContain(tournament.name);

    await act(async () => root.unmount());
    container.remove();
  });

  it("renders the unknown tournament fallback when the real router navigates to its URL", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    await act(async () => {
      await router.navigate({
        to: "/admin/tournaments/$id/matches",
        params: { id: "missing-tournament" },
      });
      root.render(<RouterProvider router={router} />);
    });

    expect(window.location.pathname).toBe("/admin/tournaments/missing-tournament/matches");
    expect(container.textContent).toContain("Torneo no encontrado");
    expect(container.querySelector('a[href="/admin/tournaments"]')).not.toBeNull();

    await act(async () => root.unmount());
    container.remove();
  });

  it("renders the post-match summary when the real router navigates to the known fixture URL", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    await act(async () => {
      await router.navigate({
        to: "/admin/matches/$id/summary",
        params: { id: "match-liga-rosarina-04" },
      });
      root.render(<RouterProvider router={router} />);
    });

    expect(window.location.pathname).toBe("/admin/matches/match-liga-rosarina-04/summary");
    expect(container.textContent).toContain("Resumen ·");
    expect(container.textContent).toContain("Finalizado");

    await act(async () => root.unmount());
    container.remove();
  });

  it.each([
    { route: "/", content: "Dashboard espectador", activeHref: "/", activeLabel: "Dashboard" },
    { route: "/matches", content: "Todos", activeHref: "/matches", activeLabel: "Partidos" },
    { route: "/matches?status=live", content: "En vivo", activeHref: "/matches", activeLabel: "Partidos" },
    { route: "/matches?status=today", content: "Hoy", activeHref: "/matches", activeLabel: "Partidos" },
    { route: "/matches?status=upcoming", content: "Próximos", activeHref: "/matches", activeLabel: "Partidos" },
    { route: "/matches?status=finished", content: "Finalizados", activeHref: "/matches", activeLabel: "Partidos" },
    { route: "/tournaments", content: "Todos", activeHref: "/tournaments", activeLabel: "Torneos" },
    { route: "/tournaments?status=todos", content: "Todos", activeHref: "/tournaments", activeLabel: "Torneos" },
    { route: "/tournaments?status=en-curso", content: "En curso", activeHref: "/tournaments", activeLabel: "Torneos" },
    { route: "/tournaments?status=proximos", content: "Próximos", activeHref: "/tournaments", activeLabel: "Torneos" },
    { route: "/tournaments?status=finalizados", content: "Finalizados", activeHref: "/tournaments", activeLabel: "Torneos" },
    { route: "/teams", content: "PG / PP", activeHref: "/teams", activeLabel: "Equipos" },
    { route: "/players", content: "Ver ficha →", activeHref: "/players", activeLabel: "Jugadores" },
    { route: "/live", content: "Historial de sets", activeHref: "/live", activeLabel: "En vivo" },
  ])("renders public artboard route $route with its active sidebar navigation", async ({ route, content, activeHref, activeLabel }) => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    const [pathname, searchString] = route.split("?");
    const search = Object.fromEntries(new URLSearchParams(searchString));

    await act(async () => {
      await router.navigate({ to: pathname as string, search });
      root.render(<RouterProvider router={router} />);
    });

    expect(`${window.location.pathname}${window.location.search}`).toBe(route);
    expect(container.textContent).toContain(content);
    expect(container.querySelector(`a[aria-current="page"][href="${activeHref}"]`)?.textContent).toContain(activeLabel);

    await act(async () => root.unmount());
    container.remove();
  });

  it("renders the live presentation at /live inside the public shell, with the nav still present", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    await act(async () => {
      await router.navigate({ to: "/live" });
      root.render(<RouterProvider router={router} />);
    });

    // The resolution of the nav tension: `En vivo` must not land on the standalone,
    // chrome-less detail route, because that would delete the navigation the user just
    // clicked. /live keeps the public shell and renders the same presentation.
    expect(window.location.pathname).toBe("/live");
    const sidebar = container.querySelector("aside");
    expect(sidebar).not.toBeNull();
    expect(container.querySelector('[aria-label="Navegación Público"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="live-now-content"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="live-match-scoreboard"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="set-history-card"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="court-rotations"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="live-events"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="match-metadata"]')).not.toBeNull();
    expect(
      container.querySelector('a[aria-current="page"][href="/live"]')?.textContent,
    ).toContain("En vivo");

    await act(async () => root.unmount());
    container.remove();
  });

  it("keeps aria-current truthful on every route: page only for the current location, location for the section that contains it", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    const tournamentId = PUBLIC_TOURNAMENTS.inProgress[0].id;
    const teamId = PUBLIC_TEAMS[0].id;
    const playerId = PUBLIC_PLAYERS[0].id;
    const liveMatchId = PUBLIC_MATCHES.live[0].id;
    const finishedMatchId = PUBLIC_MATCHES.finished[0].id;
    const adminTeamId = ADMIN.teams[0].id;
    const adminTournamentId = ADMIN.tournaments[0].id;

    // Every route this app renders, each with the fixture id it resolves. `to` is the route's
    // own path, so the expected pathname is derived from it below and a case that stops
    // resolving to its route fails here instead of silently checking nothing.
    const routeCases: {
      to: string;
      params?: Record<string, string>;
      search?: Record<string, unknown>;
      // /login con sesión vigente redirige por su guarda; el caso se recorre sin
      // sesión y la sesión admin se repone antes del siguiente caso.
      sinSesion?: boolean;
    }[] = [
      { to: "/" },
      { to: "/matches" },
      { to: "/matches", search: { status: "live" } },
      { to: "/tournaments" },
      { to: "/teams" },
      { to: "/players" },
      { to: "/live" },
      { to: "/tournaments/$id", params: { id: tournamentId } },
      { to: "/tournaments/$id/matches", params: { id: tournamentId } },
      { to: "/tournaments/$id/standings", params: { id: tournamentId } },
      { to: "/tournaments/$id/stats", params: { id: tournamentId } },
      { to: "/tournaments/$id/bracket", params: { id: tournamentId } },
      { to: "/teams/$id", params: { id: teamId } },
      { to: "/teams/$id/roster", params: { id: teamId } },
      { to: "/teams/$id/matches", params: { id: teamId } },
      { to: "/teams/$id/stats", params: { id: teamId } },
      { to: "/players/$id", params: { id: playerId } },
      { to: "/matches/$id/live", params: { id: liveMatchId } },
      { to: "/login", sinSesion: true },
      { to: "/change-password" },
      { to: "/admin" },
      { to: "/admin/matches" },
      { to: "/admin/tournaments" },
      { to: "/admin/teams" },
      { to: "/admin/players" },
      { to: "/admin/staff/register" },
      { to: "/admin/ui-states" },
      { to: "/planillero" },
      { to: "/planillero", search: { partido: liveMatchId } },
      { to: "/admin/matches/setup" },
      { to: "/admin/matches/create" },
      { to: "/admin/matches/$id/scoring", params: { id: liveMatchId } },
      { to: "/admin/matches/$id/point-entry", params: { id: liveMatchId } },
      { to: "/admin/matches/$id/summary", params: { id: finishedMatchId } },
      { to: "/admin/tournaments/create" },
      { to: "/admin/tournaments/$id", params: { id: adminTournamentId } },
      { to: "/admin/tournaments/$id/edit", params: { id: adminTournamentId } },
      { to: "/admin/tournaments/$id/matches", params: { id: adminTournamentId } },
      { to: "/admin/tournaments/$id/standings", params: { id: adminTournamentId } },
      { to: "/admin/tournaments/$id/stats", params: { id: adminTournamentId } },
      { to: "/admin/tournaments/$id/bracket", params: { id: adminTournamentId } },
      { to: "/admin/teams/create" },
      { to: "/admin/teams/$id", params: { id: adminTeamId } },
      { to: "/admin/teams/$id/roster", params: { id: adminTeamId } },
      { to: "/admin/teams/$id/matches", params: { id: adminTeamId } },
      { to: "/admin/teams/$id/stats", params: { id: adminTeamId } },
      { to: "/admin/players/create" },
    ];

    const pathnameOf = (to: string, params?: Record<string, string>) =>
      Object.entries(params ?? {}).reduce(
        (path, [key, value]) => path.replace(`$${key}`, value),
        to,
      );
    const labelOf = (element: Element) =>
      (element.textContent || "").trim().replace(/\s+/g, " ").slice(0, 40);
    // The three routes that deliberately render no shell: the two auth screens and the focused,
    // standalone live detail. Every other case must have a sidebar, or the sidebar assertions
    // below would quietly check nothing.
    const hasSidebar = (pathname: string) =>
      pathname !== "/login" &&
      pathname !== "/change-password" &&
      !/^\/matches\/[^/]+\/live$/.test(pathname);

    await act(async () => {
      await router.navigate({ to: "/" });
      root.render(<RouterProvider router={router} />);
    });

    for (const { to, params, search, sinSesion } of routeCases) {
      if (sinSesion) limpiarSesion();
      await act(async () => {
        await router.navigate({ to, params, search } as never);
      });

      const expectedPath = pathnameOf(to, params);
      expect(window.location.pathname).toBe(expectedPath);
      // A guard that reads an unmounted container is a broken guard, not a passing one.
      expect((container.textContent ?? "").length).toBeGreaterThan(0);
      if (hasSidebar(expectedPath)) {
        expect(container.querySelectorAll("aside nav a").length).toBeGreaterThan(0);
      }

      // The invariant, point by point:
      //
      // (i) `aria-current="page"` means "this link points at the page you are on", so every
      //     element carrying it must point at the current location. The only exception is a
      //     breadcrumb's current crumb, which IS the page rather than a link to it - it carries
      //     no href and is the last entry of the nav it sits in. Two links that genuinely point
      //     at the same place may both carry `page`: accuracy is the invariant, not cardinality.
      const pageClaimants = [...container.querySelectorAll('[aria-current="page"]')].map(
        (marker) => {
          const href = marker.getAttribute("href");
          return {
            label: labelOf(marker),
            href,
            truthful:
              href === null
                ? marker.closest("nav")?.lastElementChild === marker
                : new URL(href, "http://localhost").pathname === expectedPath,
          };
        },
      );
      expect(pageClaimants.filter((claim) => !claim.truthful)).toEqual([]);

      // (ii) `aria-current="location"` means "the current location is inside this entry", so it
      //      may only mark an entry whose path strictly contains the current one.
      const locationClaimants = [...container.querySelectorAll('[aria-current="location"]')].map(
        (marker) => {
          const href = marker.getAttribute("href") ?? "";
          return {
            label: labelOf(marker),
            href,
            containsLocation: href !== "" && expectedPath.startsWith(`${href}/`),
          };
        },
      );
      expect(locationClaimants.filter((claim) => !claim.containsLocation)).toEqual([]);

      // (iii) The shell's own section entry is the case this whole pass exists for: the entry the
      //       sidebar highlights for the current route carries `page` when it IS the location and
      //       `location` when it merely contains it - never `page` for an ancestor, and never no
      //       marker at all. Every other sidebar entry carries nothing.
      const sidebarLinks = [...container.querySelectorAll("aside nav a")];
      const sidebarHrefs = sidebarLinks.map((link) => link.getAttribute("href") ?? "");
      const matchedSidebarHref =
        sidebarHrefs
          .filter(
            (href) => href === expectedPath || (href !== "/" && expectedPath.startsWith(`${href}/`)),
          )
          .sort((left, right) => right.length - left.length)[0] ?? null;
      expect(
        sidebarLinks.map((link) => ({
          href: link.getAttribute("href"),
          ariaCurrent: link.getAttribute("aria-current"),
        })),
      ).toEqual(
        sidebarHrefs.map((href) => ({
          href,
          ariaCurrent:
            href !== matchedSidebarHref ? null : href === expectedPath ? "page" : "location",
        })),
      );

      if (sinSesion) sembrarSesion("ADMIN");
    }

    await act(async () => root.unmount());
    container.remove();
  });

  it("exposes the design's six public destinations, including En vivo", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    await act(async () => {
      await router.navigate({ to: "/" });
      root.render(<RouterProvider router={router} />);
    });

    // The design's sidebar-public-nav is Dashboard / Partidos / Torneos / Equipos /
    // Jugadores / En vivo (frontend/design/html/voleytrack-live.html, which is the screen
    // whose own markup carries the group). Equipos and Jugadores joined it with their real
    // screens; `En vivo` is the last one, and it now points at `/live` rather than at the
    // standalone `/matches/$id/live`, so no destination leads nowhere.
    const labels = [...container.querySelectorAll("aside nav a")].map(
      (link) => link.querySelector("span:last-child")?.textContent,
    );
    expect(labels).toEqual([
      "Dashboard",
      "Partidos",
      "Torneos",
      "Equipos",
      "Jugadores",
      "En vivo",
    ]);
    const liveLink = container.querySelector('aside nav a[href="/live"]');
    expect(liveLink).not.toBeNull();
    // Every destination resolves to a real route (no placeholder wiring left behind).
    const publicPaths = routePaths(router.routeTree);
    for (const href of [...container.querySelectorAll("aside nav a")].map((link) =>
      link.getAttribute("href"),
    )) {
      expect(publicPaths).toContain(href);
    }

    await act(async () => root.unmount());
    container.remove();
  });

  it("renders the public audit routes from local fixtures without runtime requests", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    for (const route of ARTBOARD_MANIFEST.filter((entry) => entry.index >= 3 && entry.index <= 13)) {
      const [pathname, searchString] = route.route.split("?");
      await act(async () => {
        await router.navigate({
          to: pathname as string,
          search: Object.fromEntries(new URLSearchParams(searchString)),
        });
        root.render(<RouterProvider router={router} />);
      });
    }

    expect(fetchSpy).not.toHaveBeenCalled();

    await act(async () => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  it("updates and resets public match filters when the real router changes search", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    await act(async () => {
      await router.navigate({ to: "/matches", search: { status: "live" } });
      root.render(<RouterProvider router={router} />);
    });

    // F4-3: la proyección no publica horario por card; el vínculo de cada
    // filtro es su partido con los dos equipos.
    expect(container.textContent).toContain(PUBLIC_MATCHES.live[0].homeTeamName);

    await act(async () => {
      await router.navigate({ to: "/matches", search: { status: "finished" } });
    });

    expect(container.textContent).toContain(PUBLIC_MATCHES.finished[0].homeTeamName);
    // La pertenencia de un equipo a varios partidos hace ambigua la ausencia
    // del nombre: el filtro se comprueba por el enlace del partido filtrado.
    expect(container.querySelector(`a[href="/matches/${PUBLIC_MATCHES.live[0].id}/live"]`)).toBeNull();

    await act(async () => {
      await router.navigate({ to: "/matches" });
    });

    expect(container.textContent).toContain(PUBLIC_MATCHES.live[0].homeTeamName);
    expect(container.textContent).toContain(PUBLIC_MATCHES.finished[0].homeTeamName);

    await act(async () => root.unmount());
    container.remove();
  });

  it("updates and resets public tournament filters when the real router changes search", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    await act(async () => {
      await router.navigate({ to: "/tournaments", search: { status: "en-curso" } });
      root.render(<RouterProvider router={router} />);
    });

    expect(container.textContent).toContain(PUBLIC_TOURNAMENTS.inProgress[0].name);

    await act(async () => {
      await router.navigate({ to: "/tournaments", search: { status: "finalizados" } });
    });

    expect(container.textContent).toContain(PUBLIC_TOURNAMENTS.finished[0].name);
    expect(container.textContent).not.toContain(PUBLIC_TOURNAMENTS.inProgress[0].name);

    await act(async () => {
      await router.navigate({ to: "/tournaments" });
    });

    expect(container.textContent).toContain(PUBLIC_TOURNAMENTS.inProgress[0].name);
    expect(container.textContent).toContain(PUBLIC_TOURNAMENTS.finished[0].name);

    await act(async () => root.unmount());
    container.remove();
  });

  it("traverses public fixture links through their canonical routes", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    await act(async () => {
      await router.navigate({ to: "/" });
      root.render(<RouterProvider router={router} />);
    });

    await act(async () => {
      container.querySelector('a[href="/matches?status=live"]')?.dispatchEvent(
        new MouseEvent("click", { bubbles: true, cancelable: true }),
      );
    });

    expect(`${window.location.pathname}${window.location.search}`).toBe("/matches?status=live");
    expect(container.textContent).toContain(PUBLIC_MATCHES.live[0].homeTeamName);

    // The dashboard's own tournament link left with the design-less metrics block; the
    // tournaments list is the screen whose fixtures actually link to a tournament.
    await act(async () => {
      await router.navigate({ to: "/tournaments" });
    });

    const tournamentLink = container.querySelector(
      `a[href="/tournaments/${PUBLIC_TOURNAMENTS.all[0].id}"]`,
    );
    expect(tournamentLink).not.toBeNull();

    await act(async () => {
      tournamentLink?.dispatchEvent(
        new MouseEvent("click", { bubbles: true, cancelable: true }),
      );
    });

    expect(window.location.pathname).toBe(`/tournaments/${PUBLIC_TOURNAMENTS.all[0].id}`);
    expect(container.textContent).toContain(PUBLIC_TOURNAMENTS.all[0].name);

    await act(async () => root.unmount());
    container.remove();
  });

  it("traverses canonical public detail tabs and entity links through the real router", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    const tournament = PUBLIC_TOURNAMENTS.all[0];
    const team = PUBLIC_TEAMS[0];
    const player = PUBLIC_PLAYERS[0];
    const match = PUBLIC_MATCHES.live[0];

    async function navigate(to: string) {
      await act(async () => {
        await router.navigate({ to });
        root.render(<RouterProvider router={router} />);
      });
    }

    async function follow(href: string) {
      const link = container.querySelector(`a[href="${href}"]`);
      expect(link).not.toBeNull();
      await act(async () => {
        link?.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
      });
      expect(window.location.pathname).toBe(href);
    }

    for (const suffix of ["/matches", "/standings", "/stats", "/bracket"]) {
      await navigate(`/tournaments/${tournament.id}`);
      await follow(`/tournaments/${tournament.id}${suffix}`);
    }

    for (const suffix of ["/roster", "/matches", "/stats"]) {
      await navigate(`/teams/${team.id}`);
      await follow(`/teams/${team.id}${suffix}`);
    }

    await navigate("/tournaments");
    await follow(`/tournaments/${tournament.id}`);

    await navigate(`/tournaments/${tournament.id}/matches`);
    await follow(`/matches/${match.id}/live`);

    await navigate(`/tournaments/${tournament.id}/stats`);
    await follow(`/players/${player.id}`);

    await navigate(`/tournaments/${tournament.id}/bracket`);
    await follow(`/teams/${team.id}`);

    await navigate(`/teams/${team.id}`);
    await follow(`/players/${player.id}`);

    await navigate(`/players/${player.id}`);
    await follow(`/teams/${team.id}`);

    await act(async () => root.unmount());
    container.remove();
  });

  it("exposes every canonical manifest route path", () => {
    const paths = new Set(routePaths(router.routeTree));
    const expectedPaths = new Set(ARTBOARD_MANIFEST.map((entry) => manifestPath(entry.route)));

    expect([...expectedPaths].filter((path) => !paths.has(path))).toEqual([]);
  });

  // Guardas de sesión (F4-2): el shell admin exige sesión (y rol ADMIN fuera de
  // las rutas de planillero), /change-password exige sesión y /login redirige
  // según la sesión vigente. Las públicas no exigen nada.
  describe("guardas de sesión", () => {
    // Cada montaje usa su PROPIO router y lo destruye al cerrar: un
    // RouterProvider montado envenena el startTransition del router para todo
    // uso posterior sin destroy() (comentario en createTestRouter), así que
    // reutilizar el router del beforeEach entre dos montajes del mismo test se
    // cuelga en la segunda navegación.
    async function renderizarRuta(
      to: string,
      opciones?: { params?: Record<string, string>; search?: Record<string, unknown> },
    ) {
      const routerLocal = createRouter({ routeTree });
      const container = document.createElement("div");
      document.body.append(container);
      const root = createRoot(container);
      await act(async () => {
        await routerLocal.navigate({
          to,
          params: opciones?.params,
          search: opciones?.search,
        } as never);
        root.render(<RouterProvider router={routerLocal} />);
      });
      return {
        container,
        cerrar: async () => {
          await act(async () => root.unmount());
          routerLocal.history.destroy();
          container.remove();
        },
      };
    }

    it("sin sesión el shell admin cae en /login", async () => {
      limpiarSesion();
      const montado = await renderizarRuta("/admin");
      try {
        expect(window.location.pathname).toBe("/login");
      } finally {
        await montado.cerrar();
      }
    });

    it("con cambio de contraseña pendiente el shell admin cae en /change-password", async () => {
      sembrarSesion("ADMIN", true);
      const montado = await renderizarRuta("/admin");
      try {
        expect(window.location.pathname).toBe("/change-password");
      } finally {
        await montado.cerrar();
      }
    });

    it("un planillero es redirigido de las rutas admin a su panel", async () => {
      sembrarSesion("PLANILLERO");
      const montado = await renderizarRuta("/admin/matches");
      try {
        expect(window.location.pathname).toBe("/planillero");
      } finally {
        await montado.cerrar();
      }
    });

    it("un planillero entra a su panel", async () => {
      sembrarSesion("PLANILLERO");
      const panel = await renderizarRuta("/planillero");
      try {
        expect(window.location.pathname).toBe("/planillero");
      } finally {
        await panel.cerrar();
      }
    });

    it("un planillero entra a las rutas de scoring", async () => {
      sembrarSesion("PLANILLERO");
      const scoring = await renderizarRuta("/admin/matches/$id/scoring", {
        params: { id: PUBLIC_MATCHES.live[0].id },
      });
      try {
        expect(window.location.pathname).toBe(`/admin/matches/${PUBLIC_MATCHES.live[0].id}/scoring`);
      } finally {
        await scoring.cerrar();
      }
    });

    it("un admin entra al dashboard", async () => {
      const montado = await renderizarRuta("/admin");
      try {
        expect(window.location.pathname).toBe("/admin");
      } finally {
        await montado.cerrar();
      }
    });

    it("un admin también entra a las rutas de planillero", async () => {
      const panel = await renderizarRuta("/planillero");
      try {
        expect(window.location.pathname).toBe("/planillero");
      } finally {
        await panel.cerrar();
      }
    });

    it("/login con sesión admin cae en el dashboard", async () => {
      const montado = await renderizarRuta("/login");
      try {
        expect(window.location.pathname).toBe("/admin");
      } finally {
        await montado.cerrar();
      }
    });

    it("/login con sesión planillero cae en su panel", async () => {
      sembrarSesion("PLANILLERO");
      const montado = await renderizarRuta("/login");
      try {
        expect(window.location.pathname).toBe("/planillero");
      } finally {
        await montado.cerrar();
      }
    });

    it("/login con cambio de contraseña pendiente cae en el cambio", async () => {
      sembrarSesion("ADMIN", true);
      const montado = await renderizarRuta("/login");
      try {
        expect(window.location.pathname).toBe("/change-password");
      } finally {
        await montado.cerrar();
      }
    });

    it("sin sesión /login se queda en la pantalla de login", async () => {
      limpiarSesion();
      const montado = await renderizarRuta("/login");
      try {
        expect(window.location.pathname).toBe("/login");
        expect(montado.container.textContent).toContain("Iniciar sesión");
      } finally {
        await montado.cerrar();
      }
    });

    it("sin sesión /change-password cae en /login", async () => {
      limpiarSesion();
      const montado = await renderizarRuta("/change-password");
      try {
        expect(window.location.pathname).toBe("/login");
      } finally {
        await montado.cerrar();
      }
    });

    it.each(["/", "/matches", "/teams", "/players"])(
      "sin sesión la ruta pública %s queda abierta para invitados",
      async (to) => {
        limpiarSesion();
        const montado = await renderizarRuta(to);
        try {
          expect(window.location.pathname).toBe(to);
        } finally {
          await montado.cerrar();
        }
      },
    );

    it("sin sesión el enfoque de la pizarra en vivo queda público", async () => {
      limpiarSesion();
      const montado = await renderizarRuta("/matches/$id/live", {
        params: { id: PUBLIC_MATCHES.live[0].id },
      });
      try {
        expect(window.location.pathname).toBe(`/matches/${PUBLIC_MATCHES.live[0].id}/live`);
      } finally {
        await montado.cerrar();
      }
    });
  });
});
