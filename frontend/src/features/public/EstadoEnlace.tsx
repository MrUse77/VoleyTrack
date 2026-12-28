import type { EstadoConexionPizarra } from "../../api/pizarra";
import { Card, CardBody } from "../../components/primitives/Card";

const MENSAJES: Record<Exclude<EstadoConexionPizarra, "en_vivo">, string> = {
  conectando: "Estableciendo la conexión en vivo…",
  reconectando: "Se perdió la conexión en vivo — reintentando…",
  sin_conexion: "Sin conexión con la pizarra en vivo.",
};

/**
 * Aviso no bloqueante del estado del enlace de la pizarra. En vivo no se
 * renderiza nada; en reconexión el usuario sigue viendo la pizarra del
 * último dato disponible y el aviso desaparece solo al reconectar.
 */
export function EstadoEnlace({ estado }: { estado: EstadoConexionPizarra }) {
  if (estado === "en_vivo") return null;

  return (
    <Card
      aria-label="Estado de la conexión en vivo"
      className="mt-0 mb-4 border-vt-border"
      data-testid="live-connection-state"
      padded={false}
    >
      <CardBody className="py-3">
        <p className="flex items-center gap-2 text-[12px] font-bold text-vt-muted" role="status">
          <span
            aria-hidden="true"
            className={`size-2 rounded-full ${estado === "conectando" ? "bg-vt-accent" : "bg-vt-danger"}`}
          />
          {MENSAJES[estado]}
        </p>
      </CardBody>
    </Card>
  );
}
