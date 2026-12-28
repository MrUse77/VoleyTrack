import { NavigationLink as Link } from "../../components/navigation/NavigationLink";
import { buttonClasses } from "../../components/primitives/buttonClasses";
import { Card } from "../../components/primitives/Card";
import { EmptyState } from "../../components/primitives/EmptyState";
import { extraerMensaje } from "../../api/types";

/**
 * The unknown-id fallback for every admin team route, in one place so the copies of the old
 * inline "Equipo no encontrado" card cannot drift.
 *
 * The design has no counterpart: its prototype always resolves the team it links to.
 * `EmptyState` is the app's announced `role="status"` block, and the way back points at the
 * admin list, which is the screen that owns the id. Con datos reales, la descripción puede
 * llevar el mensaje del backend (equipo inexistente).
 */
export function AdminTeamNotFound({ mensaje }: { mensaje?: unknown }) {
  const texto = mensaje !== undefined
    ? extraerMensaje(mensaje, "El equipo que buscás no está disponible en la administración.")
    : "El equipo que buscás no está disponible en la administración.";

  return (
    <Card padded={false}>
      <EmptyState
        description={texto}
        title="Equipo no encontrado"
      />
      <div className="px-5 pb-[18px]">
        <Link className={buttonClasses("ghost")} to={"/admin/teams" as string}>
          ← Volver a equipos
        </Link>
      </div>
    </Card>
  );
}
