import { Component, type ReactNode } from "react";
import { Link, type ErrorComponentProps } from "@tanstack/react-router";

const primaryButtonClass =
  "inline-flex h-10 items-center justify-center rounded-[10px] bg-vt-accent px-5 text-sm font-bold text-vt-background transition hover:brightness-[1.06] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vt-accent";

const secondaryButtonClass =
  "inline-flex h-10 items-center justify-center rounded-[10px] border border-vt-border bg-vt-surface-2 px-5 text-sm font-bold text-vt-text transition hover:border-vt-accent/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vt-accent";

export function NotFoundView() {
  return (
    <main className="flex min-h-[60vh] flex-col items-center justify-center px-6 py-12 text-center">
      <section className="flex w-full max-w-md flex-col items-center rounded-2xl border border-vt-border bg-vt-surface p-8">
        <span className="inline-flex h-10 items-center justify-center rounded-full border border-vt-border bg-vt-surface-2 px-4 font-mono text-sm font-bold text-vt-muted">
          404
        </span>
        <h1 className="mt-4 text-xl font-bold text-vt-text">Página no encontrada</h1>
        <p className="mt-2 text-sm text-vt-muted">
          La ruta solicitada no existe o no está disponible.
        </p>
        <div className="mt-6">
          <Link className={primaryButtonClass} to="/">
            Volver al inicio
          </Link>
        </div>
      </section>
    </main>
  );
}

export function RouteErrorView({ reset }: ErrorComponentProps) {
  return (
    <main className="flex min-h-[60vh] flex-col items-center justify-center px-6 py-12 text-center">
      <section
        className="flex w-full max-w-md flex-col items-center rounded-2xl border border-vt-danger/40 bg-vt-surface p-8"
        role="alert"
      >
        <span
          aria-hidden="true"
          className="flex size-12 items-center justify-center rounded-full border border-vt-danger/40 bg-vt-danger/10 text-lg font-bold text-vt-danger"
        >
          !
        </span>
        <h1 className="mt-4 text-xl font-bold text-vt-text">Ocurrió un error inesperado</h1>
        <p className="mt-2 text-sm text-vt-muted">
          No se pudo cargar esta pantalla. Puede reintentar o volver al inicio.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            className={primaryButtonClass}
            onClick={() => reset()}
            type="button"
          >
            Reintentar
          </button>
          <Link className={secondaryButtonClass} to="/">
            Volver al inicio
          </Link>
        </div>
      </section>
    </main>
  );
}

type AppErrorBoundaryProps = {
  children: ReactNode;
};

type AppErrorBoundaryState = {
  hasError: boolean;
};

export class AppErrorBoundary extends Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  state: AppErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): AppErrorBoundaryState {
    return { hasError: true };
  }

  private handleReset = () => {
    this.setState({ hasError: false });
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-vt-background px-6 py-12 text-center text-vt-text">
        <section
          className="flex w-full max-w-md flex-col items-center rounded-2xl border border-vt-danger/40 bg-vt-surface p-8"
          role="alert"
        >
          <span
            aria-hidden="true"
            className="flex size-12 items-center justify-center rounded-full border border-vt-danger/40 bg-vt-danger/10 text-lg font-bold text-vt-danger"
          >
            !
          </span>
          <h1 className="mt-4 text-xl font-bold text-vt-text">Ocurrió un error inesperado</h1>
          <p className="mt-2 text-sm text-vt-muted">
            No se pudo mostrar la aplicación. Puede reintentar o volver al inicio.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              className={primaryButtonClass}
              onClick={this.handleReset}
              type="button"
            >
              Reintentar
            </button>
            <a className={secondaryButtonClass} href="/">
              Volver al inicio
            </a>
          </div>
        </section>
      </main>
    );
  }
}
