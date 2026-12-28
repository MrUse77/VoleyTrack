import { useMemo, useState, type FormEvent } from "react";
import { etiquetaPosicion, useEquipos, usePlanteles } from "../../api/equipos";
import type { JugadorDTO } from "../../api/jugadores";
import { useEditarJugador, useEliminarJugador, useJugadores } from "../../api/jugadores";
import { extraerMensaje } from "../../api/types";
import { NavigationLink as Link } from "../../components/navigation/NavigationLink";
import { Avatar } from "../../components/primitives/Avatar";
import { Button } from "../../components/primitives/Button";
import { buttonClasses } from "../../components/primitives/buttonClasses";
import { Card, CardBody } from "../../components/primitives/Card";
import { DataTable, type DataTableColumn } from "../../components/primitives/DataTable";
import { EmptyState } from "../../components/primitives/EmptyState";
import { Field, fieldControlClasses } from "../../components/primitives/Field";
import { Modal } from "../../components/primitives/Modal";
import { PageHeader } from "../../components/primitives/PageHeader";
import { ErrorState, LoadingState, StateBoundary } from "../../components/states/StateBoundary";

/**
 * Design: frontend/design/html/voleytrack-admin-jugadores.html — the `players` view is a
 * `.page-head` ("Jugadores") whose actions are a `Filtros` toggle and the accent
 * "Crear jugador" link, a collapsible `.card` filter panel (Equipo and Posición selects, the
 * `#players-results-count` line and "Limpiar filtros"), and a `.table-wrap` whose columns are
 * Jugador | Equipo | Posición | Altura | Pts (`.num`) | Acción, with "Ver ficha →" as the row
 * action. An empty result swaps the table for the design's `#players-empty-state` status
 * card.
 *
 * Los datos reales (M4.4): el listado es el catálogo de jugadores del backend; equipo y
 * posición llegan de la membresía en el plantel de cada equipo (un jugador sin equipo
 * imprime la raya del diseño en esas columnas). `Altura` y `Pts` no los publica el backend:
 * la celda queda en "—" en lugar de inventar una medida o un agregado. El diseño no tenía
 * acciones de gestión, así que la columna de acciones agrega `Editar` (diálogo del
 * `EditarJugadorDTO`) y `Borrar` (DELETE del catálogo); la asignación a un equipo vive en la
 * pestaña Plantel del equipo, que es el flujo en dos pasos del backend.
 */
const allTeams = "todos";
const allPositions = "todas";

type PlayerListRow = Readonly<{
  id: string;
  initials: string;
  nameWithNumber: string;
  teamName: string | null;
  position: string | null;
  // Columnas sin dato real: la celda se queda en la raya del diseño.
  altura: "—";
  puntos: null;
  acciones: null;
}>;

/** The design's `.p-cell b` prints "Surname, M."; the disc beside it needs the initials. */
function initialsOf(fullName: string): string {
  return fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.slice(0, 1).toUpperCase())
    .join("");
}

export function AdminPlayersPage() {
  const jugadoresConsulta = useJugadores();
  const equiposConsulta = useEquipos();
  const equipos = useMemo(() => equiposConsulta.data ?? [], [equiposConsulta.data]);
  const ids = useMemo(() => equipos.map((equipo) => equipo.id), [equipos]);
  const planteles = usePlanteles(ids);

  const cargando = jugadoresConsulta.isPending || equiposConsulta.isPending;
  const error = jugadoresConsulta.error ?? equiposConsulta.error;

  // Membresía por jugador: el plantel de cada equipo copia nombre y apellido,
  // así que la primera membresía con identidad coincide con el catálogo.
  const membresias = useMemo(() => {
    const mapa = new Map<string, { equipoId: string; equipoNombre: string; posicion: string; dorsal: number }>();
    equipos.forEach((equipo, indice) => {
      for (const miembro of planteles[indice]?.data ?? []) {
        if (!mapa.has(miembro.id)) {
          mapa.set(miembro.id, { equipoId: equipo.id, equipoNombre: equipo.nombreClub, posicion: miembro.posicion, dorsal: miembro.dorsal });
        }
      }
    });
    return mapa;
  }, [equipos, planteles]);

  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [teamId, setTeamId] = useState(allTeams);
  const [position, setPosition] = useState(allPositions);
  const [editando, setEditando] = useState<JugadorDTO | null>(null);
  const [borrando, setBorrando] = useState<JugadorDTO | null>(null);

  const jugadores = useMemo(() => jugadoresConsulta.data ?? [], [jugadoresConsulta.data]);
  const rows: PlayerListRow[] = jugadores.map((jugador) => {
    const membresia = membresias.get(jugador.id);
    return {
      id: jugador.id,
      initials: initialsOf(`${jugador.nombre} ${jugador.apellido}`),
      nameWithNumber: membresia ? `${jugador.apellido}, ${jugador.nombre} #${membresia.dorsal}` : `${jugador.apellido}, ${jugador.nombre}`,
      teamName: membresia?.equipoNombre ?? null,
      position: membresia?.posicion ?? null,
      altura: "—" as const,
      puntos: null,
      acciones: null,
    };
  });

  const teamOptions = [...new Set(rows.flatMap((row) => (row.teamName ? [row.teamName] : [])))];
  const positionOptions = [...new Set(rows.flatMap((row) => (row.position ? [row.position] : [])))];

  const visibleRows = rows.filter(
    (row) =>
      (teamId === allTeams || row.teamName === teamId) &&
      (position === allPositions || row.position === position),
  );

  const columns: DataTableColumn<PlayerListRow>[] = [
    {
      header: "Jugador",
      key: "nameWithNumber",
      render: (row) => (
        <div className="flex items-center gap-2.5">
          <Avatar initials={row.initials} />
          <Link
            className="font-bold text-vt-text hover:text-vt-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vt-accent"
            to={`/players/${row.id}` as string}
          >
            {row.nameWithNumber}
          </Link>
        </div>
      ),
    },
    { header: "Equipo", key: "teamName", render: (row) => row.teamName ?? "—" },
    { header: "Posición", key: "position", render: (row) => (row.position ? etiquetaPosicion(row.position) : "—") },
    // `Altura` y `Pts` no existen en el backend: la celda se queda en la raya del diseño.
    { header: "Altura", key: "altura", render: () => "—" },
    { header: "Pts", key: "puntos", numeric: true, render: () => "—" },
    {
      header: "Acciones",
      key: "id",
      render: (row) => (
        <span className="flex justify-end gap-2 whitespace-nowrap">
          <Link
            aria-label={`Ver ficha de ${row.nameWithNumber}`}
            className="text-[12px] font-bold text-vt-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vt-accent"
            to={`/players/${row.id}` as string}
          >
            Ver ficha →
          </Link>
          <button
            aria-label={`Editar a ${row.nameWithNumber}`}
            className={buttonClasses("surface", "sm")}
            onClick={() => setEditando(jugadores.find((jugador) => jugador.id === row.id) ?? null)}
            type="button"
          >
            Editar
          </button>
          <button
            aria-label={`Borrar a ${row.nameWithNumber}`}
            className={`${buttonClasses("ghost", "sm")} text-vt-danger hover:border-vt-danger`}
            onClick={() => setBorrando(jugadores.find((jugador) => jugador.id === row.id) ?? null)}
            type="button"
          >
            Borrar
          </button>
        </span>
      ),
    },
  ];

  return (
    <StateBoundary>
      <div>
        <PageHeader
          className="mb-[22px]"
          actions={
            <>
              <button
                aria-controls="players-filter-panel"
                aria-expanded={isFilterOpen}
                className={buttonClasses("surface")}
                onClick={() => setIsFilterOpen((current) => !current)}
                type="button"
              >
                Filtros
              </button>
              <Link className={buttonClasses("primary")} to={"/admin/players/create" as string}>
                Crear jugador
              </Link>
            </>
          }
          description="Jugadores del catálogo, con su equipo y posición cuando están asignados."
          title="Jugadores"
        />

        {error ? (
          <>
            <ErrorState />
            <p className="mt-3 text-center text-[13px] text-vt-danger">{extraerMensaje(error)}</p>
          </>
        ) : cargando ? (
          <LoadingState />
        ) : (
          <>
            {/* Design: `#players-filter-panel` is a `.card` that starts `hidden` and is toggled
                through `aria-expanded`; it stays in the DOM so `aria-controls` always
                resolves. */}
            <Card className="mb-4" hidden={!isFilterOpen} id="players-filter-panel" padded={false}>
              <CardBody data-testid="players-filter-card-body">
                <div className="grid gap-[18px] min-[901px]:grid-cols-2">
                  <Field id="players-team-filter" label="Equipo">
                    <select
                      className={fieldControlClasses}
                      onChange={(event) => setTeamId(event.target.value)}
                      value={teamId}
                    >
                      <option value={allTeams}>Todos los equipos</option>
                      {teamOptions.map((name) => (
                        <option key={name} value={name}>{name}</option>
                      ))}
                    </select>
                  </Field>
                  <Field id="players-position-filter" label="Posición">
                    <select
                      className={fieldControlClasses}
                      onChange={(event) => setPosition(event.target.value)}
                      value={position}
                    >
                      <option value={allPositions}>Todas las posiciones</option>
                      {positionOptions.map((name) => (
                        <option key={name} value={name}>{etiquetaPosicion(name)}</option>
                      ))}
                    </select>
                  </Field>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <p aria-live="polite" className="m-0 text-[12px] text-vt-muted">
                    {visibleRows.length} {visibleRows.length === 1 ? "jugador" : "jugadores"}
                  </p>
                  <button
                    className={buttonClasses("ghost")}
                    onClick={() => {
                      setTeamId(allTeams);
                      setPosition(allPositions);
                    }}
                    type="button"
                  >
                    Limpiar filtros
                  </button>
                </div>
              </CardBody>
            </Card>

            {visibleRows.length === 0 ? (
              <Card padded={false}>
                <EmptyState
                  description="Prueba con otro equipo o una posición diferente."
                  title="No se encontraron jugadores"
                />
              </Card>
            ) : (
              <section aria-label="Listado de jugadores">
                <DataTable columns={columns} getRowKey={(row) => row.id} rows={[...visibleRows]} />
              </section>
            )}
          </>
        )}

        {editando ? (
          <ModalEditarJugador jugador={editando} onClose={() => setEditando(null)} />
        ) : null}
        {borrando ? (
          <ModalBorrarJugador jugador={borrando} onClose={() => setBorrando(null)} />
        ) : null}
      </div>
    </StateBoundary>
  );
}

function ModalBorrarJugador({ jugador, onClose }: { jugador: JugadorDTO; onClose: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const eliminar = useEliminarJugador();

  const confirmar = () => {
    setError(null);
    eliminar.mutate(jugador.id, {
      onSuccess: onClose,
      onError: (causa) => setError(extraerMensaje(causa, "No se pudo borrar al jugador.")),
    });
  };

  return (
    <Modal
      closeLabel="Cerrar"
      description="El jugador deja de estar disponible en el catálogo y en las listas públicas."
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
      title={`Borrar a ${jugador.nombre} ${jugador.apellido}`}
    >
      <p className="m-0 text-[13px] text-vt-muted">
        Esta acción no se puede deshacer.
      </p>
      {error ? (
        <p aria-live="assertive" className="mt-3 text-[13px] font-semibold text-vt-danger" role="alert">
          {error}
        </p>
      ) : null}
    </Modal>
  );
}

function ModalEditarJugador({ jugador, onClose }: { jugador: JugadorDTO; onClose: () => void }) {
  const [form, setForm] = useState({
    nombre: jugador.nombre,
    apellido: jugador.apellido,
    fechaNacimiento: jugador.fechaNacimiento,
  });
  const [errors, setErrors] = useState<Partial<Record<"nombre" | "apellido" | "fechaNacimiento", string>>>({});
  const [errorDePedido, setErrorDePedido] = useState<string | null>(null);
  const editar = useEditarJugador();

  const updateField = (field: keyof typeof form, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const errores: typeof errors = {};

    if (!form.nombre.trim()) errores.nombre = "Ingresá el nombre.";
    if (!form.apellido.trim()) errores.apellido = "Ingresá el apellido.";
    if (!form.fechaNacimiento.trim()) errores.fechaNacimiento = "Ingresá la fecha de nacimiento.";

    setErrors(errores);
    if (Object.keys(errores).length > 0) return;

    setErrorDePedido(null);
    editar.mutate(
      {
        jugadorId: jugador.id,
        pedido: {
          nombre: form.nombre.trim(),
          apellido: form.apellido.trim(),
          fechaNacimiento: form.fechaNacimiento,
        },
      },
      { onSuccess: onClose, onError: (causa) => setErrorDePedido(extraerMensaje(causa, "No se pudo guardar el jugador.")) },
    );
  };

  return (
    <Modal
      closeLabel="Cerrar"
      description="La identidad del jugador; el dorsal y la posición se editan en el plantel de cada equipo."
      footer={
        <>
          <Button onClick={onClose} type="button" variant="ghost">
            Cancelar
          </Button>
          <Button disabled={editar.isPending} form="editar-jugador-form" type="submit">
            Guardar cambios
          </Button>
        </>
      }
      isOpen
      onClose={onClose}
      title="Editar jugador"
    >
      <form className="grid gap-[18px] min-[901px]:grid-cols-2" id="editar-jugador-form" noValidate onSubmit={submit}>
        <Field error={errors.nombre} id="editar-jugador-nombre" label="Nombre">
          <input
            className={fieldControlClasses}
            onChange={(event) => updateField("nombre", event.target.value)}
            value={form.nombre}
          />
        </Field>
        <Field error={errors.apellido} id="editar-jugador-apellido" label="Apellido">
          <input
            className={fieldControlClasses}
            onChange={(event) => updateField("apellido", event.target.value)}
            value={form.apellido}
          />
        </Field>
        <Field error={errors.fechaNacimiento} id="editar-jugador-fecha" label="Fecha de nacimiento">
          <input
            className={fieldControlClasses}
            onChange={(event) => updateField("fechaNacimiento", event.target.value)}
            type="date"
            value={form.fechaNacimiento}
          />
        </Field>
        {errorDePedido ? (
          <p aria-live="assertive" className="col-span-full m-0 text-[13px] font-semibold text-vt-danger" role="alert">
            {errorDePedido}
          </p>
        ) : null}
      </form>
    </Modal>
  );
}
