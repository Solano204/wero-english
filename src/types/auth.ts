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

export const AUTH_MESSAGES: Record<AuthError, string> = {
  google_cancelado: 'Cerraste la ventana de Google. Intenta de nuevo cuando quieras.',
  google_rechazado: 'Google no dejó entrar.',
  google_sin_cuentas: 'Este teléfono no tiene ninguna cuenta de Google. Agrega una en Ajustes del sistema y vuelve a intentar.',
  google_sin_internet: 'Sin internet no se puede entrar con Google. Conéctate y vuelve a intentar.',
  google_configuracion: 'Google no está listo todavía en esta versión de la app.',
  google_vinculado_otro: 'Esa cuenta de Google ya está en otro perfil de este teléfono.',
  desconocido: 'No se pudo completar. Intenta de nuevo; si sigue igual, cierra y abre la app.',
};
