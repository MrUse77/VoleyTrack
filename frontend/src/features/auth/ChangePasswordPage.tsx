import { type ChangeEvent, type FormEvent, useState } from "react";
import { cambiarPassword, cerrarSesion } from "../../api/auth";
import { navegarALogin, navegarSegunSesion } from "../../api/navegacion";
import { obtenerSesion } from "../../api/session";
import { extraerMensaje } from "../../api/types";
import { BrandingPanel } from "./BrandingPanel";

const fieldClassName =
	"mt-2 block h-12 w-full rounded-lg border border-vt-border-2 bg-vt-surface px-4 text-sm text-vt-text outline-none placeholder:text-vt-muted-2 focus:border-vt-accent aria-invalid:border-vt-danger";
const labelClassName = "block text-sm font-bold leading-4 text-vt-label";
const errorClassName = "mt-2 text-sm font-semibold text-vt-danger";

type ErroresCambio = {
	current?: string;
	nueva?: string;
	confirmacion?: string;
};

/**
 * The client-side minimum before calling the password service: the current
 * password is required, the new one meets the backend's own rule (Password: at
 * least 8 characters) and the confirmation matches. The backend is
 * authoritative — its 409 business messages ("La contraseña actual es
 * incorrecta", "La contraseña nueva no coincide con la confirmación") and 400
 * validation errors are announced in the form's message slot.
 */
function validarCambio(
	currentPassword: string,
	newPassword: string,
	confirmPassword: string,
): ErroresCambio {
	const errores: ErroresCambio = {};

	if (currentPassword === "") {
		errores.current = "Ingresá tu contraseña actual";
	}

	if (newPassword.length < 8) {
		errores.nueva = "La contraseña nueva debe tener al menos 8 caracteres";
	}

	if (confirmPassword !== newPassword) {
		errores.confirmacion = "La contraseña nueva no coincide con la confirmación";
	}

	return errores;
}

export function ChangePasswordPage() {
	const [currentPassword, setCurrentPassword] = useState("");
	const [newPassword, setNewPassword] = useState("");
	const [confirmPassword, setConfirmPassword] = useState("");
	const [errores, setErrores] = useState<ErroresCambio>({});
	const [errorDeSesion, setErrorDeSesion] = useState<string | null>(null);
	const [enviando, setEnviando] = useState(false);

	const actualizarCampo =
		(campo: keyof ErroresCambio, setValor: (valor: string) => void) =>
		(event: ChangeEvent<HTMLInputElement>) => {
			setValor(event.target.value);
			setErrorDeSesion(null);
			setErrores((actuales) => {
				if (!actuales[campo]) return actuales;
				const proximos = { ...actuales };
				delete proximos[campo];
				return proximos;
			});
		};

	const manejarCancelar = async () => {
		const sesion = obtenerSesion();
		if (!sesion || sesion.debeCambiarPassword) {
			await cerrarSesion();
			await navegarALogin();
			return;
		}
		await navegarSegunSesion();
	};

	const manejarEnvio = async (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		const form = event.currentTarget;

		const proximosErrores = validarCambio(currentPassword, newPassword, confirmPassword);
		setErrores(proximosErrores);

		const primerInvalido = proximosErrores.current
			? "current-password"
			: proximosErrores.nueva
				? "new-password"
				: proximosErrores.confirmacion
					? "confirm-password"
					: null;
		if (primerInvalido) {
			form.querySelector<HTMLElement>(`#${primerInvalido}`)?.focus();
			return;
		}

		// 204 al confirmar: el backend invalidó el token actual, así que el
		// servicio limpia la sesión local y el usuario vuelve a autenticarse.
		setErrorDeSesion(null);
		setEnviando(true);
		try {
			await cambiarPassword({
				oldPassword: currentPassword,
				newPassword,
				newPassword2: confirmPassword,
			});
			await navegarALogin();
		} catch (error) {
			setErrorDeSesion(extraerMensaje(error, "No se pudo cambiar la contraseña."));
		} finally {
			setEnviando(false);
		}
	};

	const errorDeCampo = (mensaje: string | undefined) =>
		mensaje ? <p className={errorClassName} role="alert">{mensaje}</p> : null;

	return (
		/* Design: the pack draws this branding column only on its login screen
		   (frontend/design/html/voleytrack-login.html), whose `.login-wrap` pins the column at
		   640px and hides it below 920px (lines 42 and 62). This screen has no design of its own,
		   so it takes the pack's own grid — and the same `BrandingPanel` — so its branding
		   measures identically to the login screen's instead of keeping the retired canvas's
		   4fr/5fr split, which only coincides with 640/800 at a 1440px viewport. */
		<main className="grid min-h-svh w-full grid-cols-1 bg-vt-background text-vt-text min-[920px]:grid-cols-[640px_minmax(0,1fr)]">
			<BrandingPanel />
			<section className="bg-vt-background">
				<form
					className="w-full px-6 py-12 sm:px-10 sm:py-16 lg:px-[20%] lg:py-[200px]"
					noValidate
					onSubmit={(event) => {
						void manejarEnvio(event);
					}}
				>
					<h1 className="m-0 max-w-[480px] text-[28px] font-black leading-10 text-vt-text sm:text-[32px]">
						Cambiar Contraseña
					</h1>
					<p className="mt-[10px] mb-0 max-w-[480px] text-sm leading-6 text-vt-muted">
						Actualiza tu credencial de acceso.
					</p>

					<div className="mt-[36px] w-full max-w-[480px]">
						<label className={labelClassName} htmlFor="current-password">
							Contraseña Actual
						</label>
						<input
							aria-invalid={Boolean(errores.current) || undefined}
							autoComplete="current-password"
							className={fieldClassName}
							id="current-password"
							name="currentPassword"
							onChange={actualizarCampo("current", setCurrentPassword)}
							placeholder="••••••••"
							type="password"
							value={currentPassword}
						/>
						{errorDeCampo(errores.current)}
					</div>

					<div className="mt-6 w-full max-w-[480px]">
						<label className={labelClassName} htmlFor="new-password">
							Nueva Contraseña
						</label>
						<input
							aria-invalid={Boolean(errores.nueva) || undefined}
							autoComplete="new-password"
							className={fieldClassName}
							id="new-password"
							name="newPassword"
							onChange={actualizarCampo("nueva", setNewPassword)}
							placeholder="Mínimo 8 caracteres"
							type="password"
							value={newPassword}
						/>
						{errorDeCampo(errores.nueva)}
					</div>

					<div className="mt-6 w-full max-w-[480px]">
						<label className={labelClassName} htmlFor="confirm-password">
							Confirmar Nueva Contraseña
						</label>
						<input
							aria-invalid={Boolean(errores.confirmacion) || undefined}
							autoComplete="new-password"
							className={fieldClassName}
							id="confirm-password"
							name="confirmPassword"
							onChange={actualizarCampo("confirmacion", setConfirmPassword)}
							placeholder="Repite la nueva contraseña"
							type="password"
							value={confirmPassword}
						/>
						{errorDeCampo(errores.confirmacion)}
					</div>

					<button
						className="mt-10 block h-12 w-full max-w-[480px] rounded-lg bg-vt-accent text-sm font-bold text-vt-background transition-colors hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vt-accent disabled:cursor-not-allowed disabled:opacity-60"
						disabled={enviando}
						type="submit"
					>
						{enviando ? "Cambiando contraseña…" : "Cambiar Contraseña"}
					</button>
					{errorDeSesion && (
						<p className={`${errorClassName} max-w-[480px]`} role="alert">
							{errorDeSesion}
						</p>
					)}
					<button
						className="mt-4 block h-12 w-full max-w-[480px] rounded-lg border border-vt-raised-border bg-transparent text-sm font-bold text-vt-text transition-colors hover:bg-vt-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vt-accent disabled:cursor-not-allowed disabled:opacity-60"
						disabled={enviando}
						onClick={() => {
							void manejarCancelar();
						}}
						type="button"
					>
						Cancelar
					</button>
				</form>
			</section>
		</main>
	);
}
