// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { MiembroPlantelDTO } from "../../api/equipos";
import { PlayerSelectionModal } from "./PlayerSelectionModal";

const plantel: MiembroPlantelDTO[] = [
  { id: "j1", nombre: "Camila", apellido: "Sosa", fechaNacimiento: "1999-01-01", posicion: "ARMADOR", dorsal: 4, activo: true },
  { id: "j2", nombre: "Lucía", apellido: "Álvarez", fechaNacimiento: "2000-01-01", posicion: "CENTRAL", dorsal: 7, activo: true },
  { id: "j3", nombre: "Rocío", apellido: "Márquez", fechaNacimiento: "2001-01-01", posicion: "LIBERO", dorsal: 9, activo: true },
];

const propsBase = () => ({
  isOpen: true,
  onClose: () => undefined,
  equipoNombre: "Rosario Central Vóley",
  posicion: 4,
  jugadores: plantel,
  asignados: { 3: "j2" } as Record<number, string>,
  onSeleccionar: vi.fn(),
  onQuitar: vi.fn(),
});

describe("PlayerSelectionModal", () => {
  it("presenta el equipo, la posición y el plantel real con dorsal y rol", () => {
    const html = renderToStaticMarkup(<PlayerSelectionModal {...propsBase()} />);

    expect(html).toContain("Seleccionar jugador · Rosario Central Vóley · Posición 4");
    expect(html).toContain("Camila Sosa");
    expect(html).toContain("Lucía Álvarez");
    expect(html).toContain("#4");
    // El rol del plantel aparece en la etiqueta del miembro.
    expect(html).toContain("Armador");
  });

  it("no renderiza nada cuando está cerrado", () => {
    const props = propsBase();
    const html = renderToStaticMarkup(<PlayerSelectionModal {...props} isOpen={false} />);

    expect(html).toBe("");
  });

  it("deshabilita a los ya asignados en otra posición y marca al asignado actual", () => {
    const { container, root } = renderModal();

    const ocupado = container.querySelector<HTMLButtonElement>('button[data-player-id="j2"]');
    expect(ocupado?.disabled).toBe(true);
    expect(ocupado?.textContent).toContain("Ya asignada a posición 3");

    const libre = container.querySelector<HTMLButtonElement>('button[data-player-id="j1"]');
    expect(libre?.disabled).toBe(false);
    expect(libre?.getAttribute("aria-pressed")).toBe("false");

    act(() => libre?.click());
    act(() => root.unmount());
    container.remove();
  });

  it("confirma la elección con el jugador elegido y permite quitar la asignación actual", () => {
    const { container, root, props } = renderModal();

    const libre = container.querySelector<HTMLButtonElement>('button[data-player-id="j1"]');
    act(() => libre?.click());
    expect(props.onSeleccionar).toHaveBeenCalledWith("j1");

    // Sin asignación actual en la posición objetivo, quitar está deshabilitado.
    const quitar = container.querySelector<HTMLButtonElement>("button")!;
    const botonQuitar = [...container.querySelectorAll("button")].find(
      (boton) => boton.textContent === "Quitar asignación",
    );
    expect(botonQuitar?.disabled).toBe(true);

    act(() => root.unmount());
    container.remove();
    void quitar;
  });

  it("habilita quitar la asignación cuando la posición ya tiene jugador", () => {
    const props = propsBase();
    props.asignados = { 4: "j1" };
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    act(() => root.render(<PlayerSelectionModal {...props} />));

    const asignado = container.querySelector<HTMLButtonElement>('button[data-player-id="j1"]');
    expect(asignado?.getAttribute("aria-pressed")).toBe("true");

    const botonQuitar = [...container.querySelectorAll("button")].find(
      (boton) => boton.textContent === "Quitar asignación",
    );
    expect(botonQuitar?.disabled).toBe(false);

    act(() => botonQuitar?.click());
    expect(props.onQuitar).toHaveBeenCalledTimes(1);

    act(() => root.unmount());
    container.remove();
  });

  it("filtra jugadores inactivos del plantel", () => {
    const props = propsBase();
    const html = renderToStaticMarkup(
      <PlayerSelectionModal
        {...props}
        jugadores={[
          ...plantel,
          { id: "j4", nombre: "Sofía", apellido: "Inactiva", fechaNacimiento: "1998-01-01", posicion: "OPUESTO", dorsal: 20, activo: false },
        ]}
      />,
    );

    expect(html).toContain("Camila Sosa");
    expect(html).not.toContain("Sofía Inactiva");
  });
});

function renderModal() {
  const props = propsBase();
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  act(() => root.render(<PlayerSelectionModal {...props} />));
  return { container, root, props };
}
