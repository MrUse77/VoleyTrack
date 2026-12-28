// @vitest-environment jsdom
import { act, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppErrorBoundary, RouteErrorView } from "./RouteFallbacks";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to, className }: { children: ReactNode; to: string; className?: string }) => (
    <a className={className} href={to}>
      {children}
    </a>
  ),
}));

function BrokenChild({ shouldThrow }: { shouldThrow: boolean }) {
  if (shouldThrow) {
    throw new Error("fallo simulado");
  }
  return <p>Contenido recuperado</p>;
}

describe("RouteFallbacks", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("AppErrorBoundary renders children when no error occurs", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <AppErrorBoundary>
          <p>Contenido sano</p>
        </AppErrorBoundary>,
      );
    });

    expect(container.textContent).toContain("Contenido sano");

    await act(async () => root.unmount());
    container.remove();
  });

  it("AppErrorBoundary catches render errors and recovers on retry", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    let shouldThrow = true;

    await act(async () => {
      root.render(
        <AppErrorBoundary>
          <BrokenChild shouldThrow={shouldThrow} />
        </AppErrorBoundary>,
      );
    });

    expect(container.querySelector('[role="alert"]')).not.toBeNull();
    expect(container.textContent).toContain("Ocurrió un error inesperado");
    expect(container.querySelector('a[href="/"]')).not.toBeNull();

    shouldThrow = false;
    await act(async () => {
      root.render(
        <AppErrorBoundary>
          <BrokenChild shouldThrow={shouldThrow} />
        </AppErrorBoundary>,
      );
      const retryButton = Array.from(container.querySelectorAll("button")).find(
        (button) => button.textContent === "Reintentar",
      );
      retryButton?.click();
    });

    expect(container.textContent).toContain("Contenido recuperado");

    await act(async () => root.unmount());
    container.remove();
  });

  it("RouteErrorView invokes reset when clicking Reintentar", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    const reset = vi.fn();

    await act(async () => {
      root.render(
        <RouteErrorView
          error={new Error("fallo de ruta")}
          info={{ componentStack: "" }}
          reset={reset}
        />,
      );
    });

    expect(container.querySelector('[role="alert"]')).not.toBeNull();
    expect(container.textContent).toContain("Ocurrió un error inesperado");
    expect(container.querySelector('a[href="/"]')).not.toBeNull();

    const retryButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "Reintentar",
    );
    await act(async () => {
      retryButton?.click();
    });

    expect(reset).toHaveBeenCalledTimes(1);

    await act(async () => root.unmount());
    container.remove();
  });
});
