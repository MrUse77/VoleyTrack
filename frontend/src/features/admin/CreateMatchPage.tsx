import { useNavigate } from "@tanstack/react-router";
import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import { useEquipos } from "../../api/equipos";
import { useCrearPartido } from "../../api/partidos";
import { extraerMensaje } from "../../api/types";
import { NavigationLink as Link } from "../../components/navigation/NavigationLink";
import { Button } from "../../components/primitives/Button";
import { buttonClasses } from "../../components/primitives/buttonClasses";
import { Card, CardBody, CardHeader } from "../../components/primitives/Card";
import { Field, fieldControlClasses } from "../../components/primitives/Field";
import { PageHeader } from "../../components/primitives/PageHeader";
import { ErrorState, LoadingState } from "../../components/states/StateBoundary";

/**
 * Design: frontend/design/html/voleytrack-admin-crear-partido.html — a `.page-head`
 * ("Crear partido") over the `.form-card`: a `.card-h` reading "Datos del partido" with the
 * `Estado automático: Programado` eyebrow, then the form's `.card-b` holding the
 * `.form-grid` (Equipo local | Equipo visitante, the `.team-summary` confirmation, Fecha |
 * Horario) and the `.form-actions` row.
 *
 * Los datos reales (M4.4): el formulario envía el `CrearPartidoDTO` del backend. Los equipos
 * salen del catálogo real (activos) y la fecha y la hora se combinan en el LocalDateTime ISO
 * sin zona que el backend espera ("2026-03-15T20:30"). El select de torneo del prototipo no
 * tiene dimensión real en el MVP (los torneos están fuera), así que la cadencia
 * torneo → equipos → fecha del prototipo se aplana: los equipos están siempre habilitados y
 * la fecha se habilita con dos equipos distintos. El "Horario disponible" con sus tres
 * franjas era una agenda de muestra sin datos que la respalden; el backend no filtra
 * disponibilidad, así que la hora es un input real.
 *
 * `cantSets` es el único campo extra que el backend acepta y el diseño no declara: se
 * ofrece con su valor por defecto (5) en el mismo grid.
 */
type MatchForm = {
  awayTeamId: string;
  date: string;
  homeTeamId: string;
  time: string;
  cantSets: string;
};

type MatchField = keyof MatchForm;
type MatchErrors = Partial<Record<MatchField, string>>;

const initialForm: MatchForm = {
  awayTeamId: "",
  date: "",
  homeTeamId: "",
  time: "",
  cantSets: "5",
};

const fieldIds: Record<MatchField, string> = {
  awayTeamId: "match-away-team",
  cantSets: "match-cant-sets",
  date: "match-date",
  homeTeamId: "match-home-team",
  time: "match-time",
};

/** The design builds its `min` from the local date parts, not from a UTC timestamp. */
function todayIsoDate(): string {
  const today = new Date();
  return [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0"),
  ].join("-");
}

/**
 * `Field` renders an optional hint and an optional error as two separate slots, so a field
 * with both has to choose one: passing both would put two ids in `aria-describedby`. The
 * error keeps its `role="alert"` wrapper, and `Field` derives `aria-invalid` from `error`
 * being present.
 */
function feedbackProps(error: string | undefined, hint?: string): { error?: ReactNode; hint?: ReactNode } {
  if (error) return { error: <span role="alert">{error}</span> };
  return hint ? { hint } : {};
}

export function CreateMatchPage() {
  const navigate = useNavigate();
  const equiposConsulta = useEquipos();
  const crear = useCrearPartido();
  const [form, setForm] = useState<MatchForm>(initialForm);
  const [errors, setErrors] = useState<MatchErrors>({});
  const [errorDePedido, setErrorDePedido] = useState<string | null>(null);

  const equipos = useMemo(() => (equiposConsulta.data ?? []).filter((equipo) => equipo.activo), [equiposConsulta.data]);
  const cargandoEquipos = equiposConsulta.isPending;
  const errorEquipos = equiposConsulta.error;

  const homeTeam = equipos.find((equipo) => equipo.id === form.homeTeamId) ?? null;
  const awayTeam = equipos.find((equipo) => equipo.id === form.awayTeamId) ?? null;
  const teamsReady = Boolean(homeTeam && awayTeam && homeTeam.id !== awayTeam.id);

  const clearError = (field: MatchField) => {
    setErrors((current) => {
      if (!current[field]) return current;

      const nextErrors = { ...current };
      delete nextErrors[field];
      return nextErrors;
    });
  };

  const updateField = (field: MatchField, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
    clearError(field);
    setErrorDePedido(null);
  };

  const handleTeamChange = (field: "homeTeamId" | "awayTeamId", value: string) => {
    setForm((current) => ({ ...current, [field]: value, date: "", time: "" }));
    clearError(field);
    clearError("awayTeamId");
    setErrorDePedido(null);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors: MatchErrors = {};

    if (form.homeTeamId && form.homeTeamId === form.awayTeamId) {
      nextErrors.awayTeamId = "Un equipo no puede jugar contra sí mismo";
    }

    if (!form.homeTeamId) nextErrors.homeTeamId = "Seleccioná el equipo local.";
    if (!form.awayTeamId) nextErrors.awayTeamId = "Seleccioná el equipo visitante.";
    if (!form.date) {
      nextErrors.date = "Seleccioná la fecha del encuentro.";
    } else if (form.date < todayIsoDate()) {
      nextErrors.date = "Selecciona una fecha válida a partir de hoy.";
    }
    if (!form.time) nextErrors.time = "Seleccioná el horario del encuentro.";

    setErrors(nextErrors);

    const firstInvalidField = (Object.keys(nextErrors) as MatchField[])[0];
    if (firstInvalidField) {
      event.currentTarget.querySelector<HTMLElement>(`#${fieldIds[firstInvalidField]}`)?.focus();
      return;
    }

    setErrorDePedido(null);
    crear.mutate(
      {
        equipoLocalId: form.homeTeamId,
        equipoVisitanteId: form.awayTeamId,
        // LocalDateTime ISO sin zona, el formato que espera el backend.
        fechaHora: `${form.date}T${form.time}`,
        ...(form.cantSets === "3" ? { cantSets: 3 } : {}),
      },
      {
        onSuccess: () => void navigate({ to: "/admin/matches" }),
        onError: (causa) => setErrorDePedido(extraerMensaje(causa, "No se pudo crear el partido.")),
      },
    );
  };

  return (
    <div>
      <PageHeader
        className="mb-[22px]"
        description="Programá un encuentro entre dos equipos activos."
        title="Crear partido"
      />

      <Card className="max-w-[760px]" padded={false}>
        <CardHeader>
          Datos del partido
          <small>Estado automático: Programado</small>
        </CardHeader>
        <CardBody data-testid="create-match-card-body">
          <form className="grid gap-[18px]" noValidate onSubmit={handleSubmit}>
            {errorEquipos ? (
              <>
                <ErrorState />
                <p className="m-0 text-center text-[13px] text-vt-danger">{extraerMensaje(errorEquipos)}</p>
              </>
            ) : cargandoEquipos ? (
              <LoadingState />
            ) : null}

            <div className="grid gap-[18px] min-[901px]:grid-cols-2">
              <Field
                id={fieldIds.homeTeamId}
                label="Equipo local"
                {...feedbackProps(errors.homeTeamId)}
              >
                <select
                  className={fieldControlClasses}
                  name="homeTeamId"
                  onChange={(event) => handleTeamChange("homeTeamId", event.target.value)}
                  required
                  value={form.homeTeamId}
                >
                  <option value="">Seleccionar equipo local</option>
                  {equipos.map((equipo) => (
                    <option key={equipo.id} value={equipo.id}>{equipo.nombreClub}</option>
                  ))}
                </select>
              </Field>
              <Field
                id={fieldIds.awayTeamId}
                label="Equipo visitante"
                {...feedbackProps(errors.awayTeamId)}
              >
                <select
                  className={fieldControlClasses}
                  name="awayTeamId"
                  onChange={(event) => handleTeamChange("awayTeamId", event.target.value)}
                  required
                  value={form.awayTeamId}
                >
                  <option value="">Seleccionar equipo visitante</option>
                  {equipos.map((equipo) => (
                    <option key={equipo.id} value={equipo.id}>{equipo.nombreClub}</option>
                  ))}
                </select>
              </Field>

              {/* Design: `.team-summary` — two `--border-2` tiles on the canvas fill that
                  confirm the pairing before the schedule unlocks. */}
              <div
                aria-live="polite"
                className="col-span-full grid gap-3 min-[701px]:grid-cols-2"
                data-testid="selected-teams-summary"
                hidden={!teamsReady}
              >
                {([["Local", homeTeam], ["Visitante", awayTeam]] as const).map(([role, team]) => (
                  <div className="rounded-vt-md border border-vt-border-2 bg-vt-background p-[14px]" key={role}>
                    <small className="mb-1 block font-mono text-[9px] font-extrabold uppercase tracking-[0.07em] text-vt-muted">
                      {role}
                    </small>
                    <b className="text-[13px] font-bold text-vt-text">{team?.nombreClub}</b>
                    <span className="mt-0.5 block text-[11px] text-vt-success-soft-text">{team?.activo ? "Activo" : ""}</span>
                  </div>
                ))}
              </div>

              <Field
                id={fieldIds.date}
                label="Fecha"
                {...feedbackProps(
                  errors.date,
                  teamsReady
                    ? "Seleccioná la fecha del encuentro."
                    : "Seleccioná dos equipos diferentes para habilitar la fecha.",
                )}
              >
                <input
                  className={fieldControlClasses}
                  disabled={!teamsReady}
                  min={todayIsoDate()}
                  name="date"
                  onChange={(event) => {
                    setForm((current) => ({ ...current, date: event.target.value, time: "" }));
                    clearError("date");
                    clearError("time");
                    setErrorDePedido(null);
                  }}
                  required
                  type="date"
                  value={form.date}
                />
              </Field>
              <Field
                id={fieldIds.time}
                label="Horario"
                {...feedbackProps(
                  errors.time,
                  form.date
                    ? "Hora local del comienzo del encuentro."
                    : "Seleccioná una fecha para habilitar el horario.",
                )}
              >
                <input
                  className={fieldControlClasses}
                  disabled={!form.date}
                  name="time"
                  onChange={(event) => updateField("time", event.target.value)}
                  required
                  type="time"
                  value={form.time}
                />
              </Field>
              <Field
                id={fieldIds.cantSets}
                label="Cantidad de sets"
                hint="Al mejor de 5 (por defecto) o de 3."
              >
                <select
                  className={fieldControlClasses}
                  name="cantSets"
                  onChange={(event) => updateField("cantSets", event.target.value)}
                  value={form.cantSets}
                >
                  <option value="5">Al mejor de 5</option>
                  <option value="3">Al mejor de 3</option>
                </select>
              </Field>
            </div>

            {errorDePedido ? (
              <p aria-live="assertive" className="m-0 text-[13px] font-semibold text-vt-danger" role="alert">
                {errorDePedido}
              </p>
            ) : null}

            <div className="mt-[22px] flex flex-wrap justify-end gap-2.5 border-t border-vt-border-2 pt-[18px] max-[600px]:flex-col-reverse">
              <Link className={buttonClasses("ghost")} to={"/admin/matches" as string}>
                Cancelar
              </Link>
              <Button disabled={crear.isPending} type="submit">Crear partido</Button>
            </div>
          </form>
        </CardBody>
      </Card>
    </div>
  );
}
