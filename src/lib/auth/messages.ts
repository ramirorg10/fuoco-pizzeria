type AuthErrorLike = { code?: string | null; message?: string | null; status?: number | null };

const MESSAGES: Record<string, string> = {
  invalid_credentials: "Email o contraseña incorrectos.",
  email_not_confirmed: "Confirmá tu email antes de entrar. Revisá tu bandeja de entrada.",
  user_already_exists: "Ya existe una cuenta con ese email. Iniciá sesión.",
  email_exists: "Ya existe una cuenta con ese email. Iniciá sesión.",
  weak_password: "La contraseña es demasiado débil. Usá al menos 8 caracteres con letras y números.",
  over_email_send_rate_limit: "Se enviaron demasiados emails. Esperá unos minutos y volvé a intentarlo.",
  over_request_rate_limit: "Demasiados intentos. Esperá unos minutos y volvé a intentarlo.",
  signup_disabled: "El registro de cuentas nuevas está desactivado.",
};

/** Traduce un error de Supabase Auth a un mensaje en español sin filtrar detalles internos. */
export function authErrorMessage(error: AuthErrorLike | null | undefined): string {
  if (!error) return "Ocurrió un error inesperado. Probá de nuevo.";
  if (error.code && MESSAGES[error.code]) return MESSAGES[error.code];
  if (error.message?.toLowerCase().includes("invalid login credentials")) {
    return MESSAGES.invalid_credentials;
  }
  if (error.status === 429) return MESSAGES.over_request_rate_limit;
  return "No se pudo completar la operación. Probá de nuevo en unos minutos.";
}
