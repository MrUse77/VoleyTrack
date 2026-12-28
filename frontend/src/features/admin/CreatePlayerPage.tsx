import { useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent, type ReactNode } from "react";
import { useCrearJugador } from "../../api/jugadores";
import { extraerMensaje } from "../../api/types";
import { NavigationLink as Link } from "../../components/navigation/NavigationLink";
import { Button } from "../../components/primitives/Button";
import { buttonClasses } from "../../components/primitives/buttonClasses";
import { Card, CardBody, CardHeader } from "../../components/primitives/Card";
import { Field, fieldControlClasses } from "../../components/primitives/Field";
import { PageHeader } from "../../components/primitives/PageHeader";

/**
 * Design: frontend/design/html/voleytrack-admin-crear-jugador.html — a `.page-head`
 * ("Crear jugador") over the `.form-card` (max-width 760px): a `.card-h` reading
 * "Datos del jugador" with the `Estado automático: Activo` eyebrow, then the form's
 * `.card-b` holding a `.form-grid` and a `.form-actions` row (Cancelar | Crear jugador).
 *
 * Los datos reales (M4.4): el formulario envía el `CrearJugadorDTO` del backend — nombre,
 * apellido y fecha de nacimiento, nada más. La posición, el dorsal y el equipo del prototipo
 * pertenecen a la membresía (miembro_plantel), no al jugador: se cargan al asignar al
 * jugador a un equipo desde la pestaña Plantel, que es el flujo en dos pasos que el backend
 * exige, así que esos campos del diseño no se renderizan en lugar de fingir una alta que el
 * backend no acepta. La validez la repite la UI para el foco temprano, y el mensaje real del
 * backend llega por la línea de estado del diseño.
 */
type PlayerForm = {
  birthDate: string;
  firstName: string;
  lastName: string;
};

type PlayerField = keyof PlayerForm;
type PlayerErrors = Partial<Record<PlayerField, string>>;

const initialForm: PlayerForm = {
  birthDate: "",
  firstName: "",
  lastName: "",
};

const fieldIds: Record<PlayerField, string> = {
  birthDate: "player-birth-date",
  firstName: "player-first-name",
  lastName: "player-last-name",
};

function validatePlayerForm(form: PlayerForm): PlayerErrors {
  const errors: PlayerErrors = {};

  if (!form.firstName.trim()) {
    errors.firstName = "Ingresá el nombre.";
  }

  if (!form.lastName.trim()) {
    errors.lastName = "Ingresá el apellido.";
  }

  if (!form.birthDate.trim()) {
    errors.birthDate = "Ingresá la fecha de nacimiento.";
  }

  return errors;
}

/**
 * `Field` renders an optional hint and an optional error as two separate slots, so a field
 * with both has to choose one: passing both would put two ids in `aria-describedby`. The
 * error keeps its `role="alert"` wrapper, and `Field` derives `aria-invalid` from `error`
 * being present.
 */
function feedbackProps(error: string | undefined, hint: string): { error?: ReactNode; hint?: ReactNode } {
  return error ? { error: <span role="alert">{error}</span> } : { hint };
}

export function CreatePlayerPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState<PlayerForm>(initialForm);
  const [errors, setErrors] = useState<PlayerErrors>({});
  const [errorDePedido, setErrorDePedido] = useState<string | null>(null);
  const crear = useCrearJugador();

  const updateField = <Field extends PlayerField>(field: Field, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => {
      if (!current[field]) {
        return current;
      }

      const nextErrors = { ...current };
      delete nextErrors[field];
      return nextErrors;
    });
    setErrorDePedido(null);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors = validatePlayerForm(form);
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      const firstInvalidField = Object.keys(nextErrors)[0] as PlayerField;
      event.currentTarget.querySelector<HTMLElement>(`#${fieldIds[firstInvalidField]}`)?.focus();
      return;
    }

    setErrorDePedido(null);
    crear.mutate(
      {
        nombre: form.firstName.trim(),
        apellido: form.lastName.trim(),
        fechaNacimiento: form.birthDate,
      },
      {
        onSuccess: () => void navigate({ to: "/admin/players" }),
        onError: (causa) => setErrorDePedido(extraerMensaje(causa, "No se pudo crear el jugador.")),
      },
    );
  };

  return (
    <div>
      <PageHeader
        className="mb-[22px]"
        description="Registrá la identidad del jugador; después lo asignás a un equipo con su dorsal."
        title="Crear jugador"
      />

      <Card className="max-w-[760px]" padded={false}>
        <CardHeader>
          Datos del jugador
          <small>Estado automático: Activo</small>
        </CardHeader>
        <CardBody data-testid="create-player-card-body">
          <form className="grid gap-[18px]" noValidate onSubmit={handleSubmit}>
            {/* Design: voleytrack-admin.css:191-192 `.form-status.success`. */}
            <p
              aria-live="polite"
              className="rounded-vt-md border border-vt-border bg-vt-background px-[14px] py-3 text-[13px] text-vt-muted"
              role="status"
            >
              La posición y el dorsal se cargan al asignar al jugador a un equipo (pestaña Plantel).
            </p>

            {/* Design: voleytrack-admin.css:175-176 `.form-grid` — two columns with an 18px
                gap, one column below 901px. */}
            <div className="grid gap-[18px] min-[901px]:grid-cols-2">
              <Field
                id={fieldIds.firstName}
                label="Nombre"
                {...feedbackProps(errors.firstName, "Nombre de pila")}
              >
                <input
                  autoComplete="given-name"
                  className={fieldControlClasses}
                  name="firstName"
                  onChange={(event) => updateField("firstName", event.target.value)}
                  placeholder="Nombre del jugador"
                  required
                  value={form.firstName}
                />
              </Field>
              <Field
                id={fieldIds.lastName}
                label="Apellido"
                {...feedbackProps(errors.lastName, "Apellido del jugador")}
              >
                <input
                  autoComplete="family-name"
                  className={fieldControlClasses}
                  name="lastName"
                  onChange={(event) => updateField("lastName", event.target.value)}
                  placeholder="Apellido del jugador"
                  required
                  value={form.lastName}
                />
              </Field>
              <Field
                id={fieldIds.birthDate}
                label="Fecha de nacimiento"
                {...feedbackProps(errors.birthDate, "Formato de fecha local")}
              >
                <input
                  className={fieldControlClasses}
                  name="birthDate"
                  onChange={(event) => updateField("birthDate", event.target.value)}
                  required
                  type="date"
                  value={form.birthDate}
                />
              </Field>
            </div>

            {errorDePedido ? (
              <p aria-live="assertive" className="m-0 text-[13px] font-semibold text-vt-danger" role="alert">
                {errorDePedido}
              </p>
            ) : null}

            {/* Design: voleytrack-admin.css:187 `.form-actions` — 22px above, an 18px
                --border-2 rule, a 10px gap and right alignment; below 600px it reverses into
                a full-width column. */}
            <div className="mt-[22px] flex flex-wrap justify-end gap-2.5 border-t border-vt-border-2 pt-[18px] max-[600px]:flex-col-reverse">
              <Link className={buttonClasses("ghost")} to={"/admin/players" as string}>
                Cancelar
              </Link>
              <Button disabled={crear.isPending} type="submit">Crear jugador</Button>
            </div>
          </form>
        </CardBody>
      </Card>
    </div>
  );
}
