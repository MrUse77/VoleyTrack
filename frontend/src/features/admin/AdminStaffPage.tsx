import { useLocation, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent, type ReactNode } from "react";
import { useCrearPlanillero, type PlanilleroCreadoDTO } from "../../api/usuarios";
import { extraerMensaje } from "../../api/types";
import { Button } from "../../components/primitives/Button";
import { buttonClasses } from "../../components/primitives/buttonClasses";
import { Card } from "../../components/primitives/Card";
import { DataTable, type DataTableColumn } from "../../components/primitives/DataTable";
import { EmptyState } from "../../components/primitives/EmptyState";
import { Field, fieldControlClasses } from "../../components/primitives/Field";
import { Modal } from "../../components/primitives/Modal";
import { PageHeader } from "../../components/primitives/PageHeader";

/**
 * Design: frontend/design/html/voleytrack-admin-gestion.html — one screen holds the staff
 * `.table-wrap` and the create dialog (`newStaff()` opens `#staff-overlay`), plus the
 * `.page-head` action "+ Nuevo integrante".
 *
 * Los datos reales (M4.4): el backend expone solo el alta de planilleros
 * (POST /usuarios/planilleros, ADMIN): no hay listado, edición ni baja del staff, así que la
 * tabla del diseño no puede fingir registros existentes y el modal de edición del prototipo
 * no tiene qué editar. Lo que la pantalla muestra con honestidad es:
 *
 * 1. el estado explícito de que el listado no está disponible desde el backend;
 * 2. el registro de los planilleros creados en esta sesión (datos reales, de la sesión);
 * 3. la clave temporal del alta mostrada una sola vez, con el aviso de que no vuelve a
 *    mostrarse y que obliga a cambiarla en el primer ingreso.
 *
 * El formulario mapea los cinco campos del `PlanilleroDTO` del backend (nombre, apellido,
 * dni, telefono, email). Los roles y el torneo asignado del prototipo no tienen
 * contrapartida en el backend, así que el diálogo se queda con la identidad y el contacto.
 * Los errores 400 (validación), 409 (email o dni duplicado), 403 (rol) y 401 (sesión) se
 * muestran con el mensaje del backend.
 */
type FilaStaff = PlanilleroCreadoDTO & { fullName: string };

type StaffForm = {
  apellido: string;
  dni: string;
  email: string;
  nombre: string;
  telefono: string;
};

type StaffErrors = Partial<Record<keyof StaffForm, string>>;

const fieldIds = {
  apellido: "staff-apellido",
  dni: "staff-dni",
  email: "staff-email",
  nombre: "staff-nombre",
  telefono: "staff-telefono",
} as const;

const initialForm: StaffForm = {
  apellido: "",
  dni: "",
  email: "",
  nombre: "",
  telefono: "",
};

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateStaffForm(form: StaffForm): StaffErrors {
  const errors: StaffErrors = {};

  if (!form.nombre.trim()) errors.nombre = "Ingresá el nombre.";
  if (!form.apellido.trim()) errors.apellido = "Ingresá el apellido.";
  if (!form.dni.trim()) errors.dni = "Ingresá el DNI.";
  if (!form.telefono.trim()) errors.telefono = "Ingresá el teléfono.";

  if (!form.email.trim()) {
    errors.email = "Ingresá el email.";
  } else if (!emailPattern.test(form.email.trim())) {
    errors.email = "Ingresá un email válido.";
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

function StaffFormModal({ onClose, onCreado }: { onClose: () => void; onCreado: (creado: PlanilleroCreadoDTO) => void }) {
  const [form, setForm] = useState<StaffForm>(initialForm);
  const [errors, setErrors] = useState<StaffErrors>({});
  const [errorDePedido, setErrorDePedido] = useState<string | null>(null);
  const crear = useCrearPlanillero();

  const updateField = <Field extends keyof StaffForm>(field: Field, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => {
      if (!current[field]) return current;

      const nextErrors = { ...current };
      delete nextErrors[field];
      return nextErrors;
    });
    setErrorDePedido(null);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors = validateStaffForm(form);
    setErrors(nextErrors);

    const firstInvalidField = (Object.keys(nextErrors) as Array<keyof StaffForm>)[0];
    if (firstInvalidField) {
      event.currentTarget.querySelector<HTMLElement>(`#${fieldIds[firstInvalidField]}`)?.focus();
      return;
    }

    setErrorDePedido(null);
    crear.mutate(
      {
        apellido: form.apellido.trim(),
        dni: form.dni.trim(),
        email: form.email.trim(),
        nombre: form.nombre.trim(),
        telefono: form.telefono.trim(),
      },
      {
        onSuccess: (creado) => {
          onCreado(creado);
          onClose();
        },
        onError: (causa) => setErrorDePedido(extraerMensaje(causa, "No se pudo registrar el planillero.")),
      },
    );
  };

  return (
    <Modal
      closeLabel="Cerrar"
      description="Alta de un planillero: recibe una clave temporal obligatoria de cambio."
      footer={
        <>
          <Button onClick={onClose} type="button" variant="ghost">
            Cancelar
          </Button>
          <Button disabled={crear.isPending} form="staff-form" type="submit">
            Guardar integrante
          </Button>
        </>
      }
      isOpen
      onClose={onClose}
      title="Nuevo planillero"
    >
      {/* Design: voleytrack-admin.css:175-178 `.form-grid` (two columns, 18px gap, `.full`
          spanning both) with a `.field` per control. */}
      <form className="grid gap-[18px] min-[901px]:grid-cols-2" id="staff-form" noValidate onSubmit={handleSubmit}>
        <Field
          id={fieldIds.nombre}
          label="Nombre"
          {...feedbackProps(errors.nombre, "Nombre de pila.")}
        >
          <input
            autoComplete="given-name"
            className={fieldControlClasses}
            name="nombre"
            onChange={(event) => updateField("nombre", event.target.value)}
            placeholder="Ej: Ana"
            required
            value={form.nombre}
          />
        </Field>
        <Field
          id={fieldIds.apellido}
          label="Apellido"
          {...feedbackProps(errors.apellido, "Apellido de la persona.")}
        >
          <input
            autoComplete="family-name"
            className={fieldControlClasses}
            name="apellido"
            onChange={(event) => updateField("apellido", event.target.value)}
            placeholder="Ej: Peralta"
            required
            value={form.apellido}
          />
        </Field>
        <Field
          id={fieldIds.dni}
          label="DNI"
          {...feedbackProps(errors.dni, "Documento sin puntos.")}
        >
          <input
            className={fieldControlClasses}
            inputMode="numeric"
            name="dni"
            onChange={(event) => updateField("dni", event.target.value)}
            placeholder="Ej: 30123456"
            required
            value={form.dni}
          />
        </Field>
        <Field
          id={fieldIds.telefono}
          label="Teléfono"
          {...feedbackProps(errors.telefono, "Contacto directo.")}
        >
          <input
            className={fieldControlClasses}
            name="telefono"
            onChange={(event) => updateField("telefono", event.target.value)}
            placeholder="Ej: 3415551234"
            required
            value={form.telefono}
          />
        </Field>
        <Field
          className="col-span-full"
          id={fieldIds.email}
          label="Email"
          {...feedbackProps(errors.email, "Será su usuario para ingresar.")}
        >
          <input
            autoComplete="email"
            className={fieldControlClasses}
            name="email"
            onChange={(event) => updateField("email", event.target.value)}
            placeholder="ana@voleytrack.com"
            required
            type="email"
            value={form.email}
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

export function AdminStaffPage() {
  const location = useLocation() as { search: Record<string, unknown> };
  const navigate = useNavigate();
  // Registro de la sesión: datos reales de los altas de esta sesión, porque el
  // backend todavía no publica un listado del staff.
  const [creados, setCreados] = useState<readonly PlanilleroCreadoDTO[]>([]);
  // La clave temporal se muestra una sola vez: guardarla en pantalla más allá
  // del alta invitaría a tratarla como persistente.
  const [claveMostrada, setClaveMostrada] = useState<{ email: string; password: string } | null>(null);
  // El diálogo se abre por el contrato de la ruta (`?nuevo=1`) y también por el
  // botón; cerrarlo vuelve al estado base de la URL y limpia el estado local.
  const [abiertoPorBoton, setAbiertoPorBoton] = useState(false);
  // Un cierre explícito se recuerda solo para esa entrada de búsqueda: si la
  // URL vuelve a cambiar a `?nuevo=1`, el diálogo vuelve a abrirse.
  const [cerradoEnSearch, setCerradoEnSearch] = useState<Record<string, unknown> | null>(null);

  const isOpen =
    (cerradoEnSearch !== location.search && searchPideDialogo(location.search)) || abiertoPorBoton;

  const closeModal = () => {
    setAbiertoPorBoton(false);
    setCerradoEnSearch(location.search);
    navigate({ to: "/admin/staff/register", search: {} });
  };

  const alCreado = (creado: PlanilleroCreadoDTO) => {
    setCreados((current) => [...current, creado]);
    setClaveMostrada({ email: creado.email, password: creado.passwordTemporal });
  };

  const columns: DataTableColumn<FilaStaff>[] = [
    {
      header: "Staff",
      key: "fullName",
      render: (creado) => <b className="font-bold text-vt-text">{creado.fullName}</b>,
    },
    { header: "Email", key: "email" },
    { header: "DNI", key: "dni" },
    { header: "Teléfono", key: "telefono" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        actions={
          <button
            className={buttonClasses("primary")}
            onClick={() => {
              setAbiertoPorBoton(true);
              setCerradoEnSearch(null);
              navigate({ to: "/admin/staff/register", search: { nuevo: true } });
            }}
            type="button"
          >
            + Nuevo integrante
          </button>
        }
        description="Alta de planilleros con clave temporal. El backend todavía no publica listado, edición ni baja del staff."
        title="Staff & gestión"
      />

      {claveMostrada ? (
        <Card padded={false}>
          <div className="p-[18px]" data-testid="staff-password-reveal">
            <p className="m-0 font-mono text-[9px] font-extrabold uppercase tracking-[0.08em] text-vt-muted">
              CLAVE TEMPORAL · SE MUESTRA UNA SOLA VEZ
            </p>
            <p className="mb-0 mt-1 text-[13px] text-vt-text">
              Para <b>{claveMostrada.email}</b>:{" "}
              <code className="rounded-vt-sm bg-vt-surface-2 px-1.5 py-0.5 font-mono text-[13px] font-extrabold text-vt-text">
                {claveMostrada.password}
              </code>
            </p>
            <p className="mb-0 mt-2 text-[12px] text-vt-muted">
              El planillero deberá cambiarla en su primer ingreso. Copiala ahora: no vuelve a mostrarse.
            </p>
          </div>
        </Card>
      ) : null}

      {creados.length > 0 ? (
        <section aria-label="Planilleros creados en esta sesión">
          <p className="mb-2 text-[12px] text-vt-muted" role="status">
            Registrados desde esta sesión de administración:
          </p>
          <DataTable columns={columns} getRowKey={(creado) => String(creado.id)} rows={creados.map((creado) => ({ ...creado, fullName: `${creado.apellido}, ${creado.nombre}` }))} />
        </section>
      ) : (
        <Card padded={false}>
          <EmptyState
            description="Todavía no registraste planilleros desde esta pantalla."
            title="Sin planilleros registrados"
          />
        </Card>
      )}

      {isOpen ? <StaffFormModal onClose={closeModal} onCreado={alCreado} /> : null}
    </div>
  );
}

// El contrato de búsqueda de la ruta es parte del router (`?nuevo=1`), así que
// el diálogo sigue abriendose por URL. El `?editar=` del prototipo no tiene
// registro que editar (no hay listado): se ignora en lugar de fingir el modo.
function searchPideDialogo(search: Record<string, unknown>): boolean {
  return search.nuevo === true || search.nuevo === "1";
}
