type AuthErrorLike = { code?: string | null; message?: string | null; status?: number | null };

const MESSAGES: Record<string, string> = {
  invalid_credentials: "Email o contraseña incorrectos.",
  email_not_confirmed: "Confirma tu email antes de entrar. Revisa tu bandeja de entrada.",
  user_already_exists: "Ya existe una cuenta con ese email. Inicia sesión.",
  email_exists: "Ya existe una cuenta con ese email. Inicia sesión.",
  weak_password: "La contraseña es demasiado débil. Usa al menos 8 caracteres con letras y números.",
  over_email_send_rate_limit: "Se han enviado demasiados emails. Espera unos minutos y vuelve a intentarlo.",
  over_request_rate_limit: "Demasiados intentos. Espera unos minutos y vuelve a intentarlo.",
  signup_disabled: "El registro de nuevas cuentas está desactivado.",
};

/** Traduce un error de Supabase Auth a un mensaje en español sin filtrar detalles internos. */
export function authErrorMessage(error: AuthErrorLike | null | undefined): string {
  if (!error) return "Ha ocurrido un error inesperado. Inténtalo de nuevo.";
  if (error.code && MESSAGES[error.code]) return MESSAGES[error.code];
  if (error.message?.toLowerCase().includes("invalid login credentials")) {
    return MESSAGES.invalid_credentials;
  }
  if (error.status === 429) return MESSAGES.over_request_rate_limit;
  return "No se pudo completar la operación. Inténtalo de nuevo en unos minutos.";
}
