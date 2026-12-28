export interface User {
  id: number;
  username: string;
  created_at: number;
  last_login: number | null;
  /** Con cuenta de Google: null en perfiles locales heredados ("sin cuenta"). */
  google_sub: string | null;
  email: string | null;
  nombre: string | null;
  foto: string | null;
}

/** Lo que trae el perfil de Google al iniciar sesión. */
export interface PerfilGoogle {
  sub: string;
  email: string | null;
  nombre: string | null;
  foto: string | null;
  idToken: string;
}

export type AuthError =
  | 'google_cancelado'
  | 'google_sin_cuentas'
  | 'google_sin_internet'
  | 'google_configuracion'
  | 'google_vinculado_otro'
  | 'google_rechazado'
  | 'desconocido';

/** Lo que lee la persona. Nunca códigos ni nombres internos: el detalle se anota con `registrarFalla`. */
export const AUTH_MESSAGES: Record<AuthError, string> = {
  google_cancelado: 'No pudimos iniciar sesión. Inténtalo de nuevo.',
  google_rechazado: 'No pudimos iniciar sesión. Inténtalo de nuevo.',
  google_sin_cuentas: 'Este teléfono no tiene ninguna cuenta de Google. Agrega una en Ajustes del sistema y vuelve a intentar.',
  google_sin_internet: 'No hay conexión. Revisa tu internet e inténtalo de nuevo.',
  google_configuracion: 'No pudimos iniciar sesión. Inténtalo de nuevo.',
  google_vinculado_otro: 'Esa cuenta de Google ya está en otro perfil de este teléfono.',
  desconocido: 'Algo salió mal. Inténtalo en un momento.',
};
