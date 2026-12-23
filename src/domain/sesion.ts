/**
 * Entrar a la app pide una cuenta de Google. Una sesión guardada de un usuario sin `google_sub` (invitados heredados,
 * cuentas viejas de usuario y contraseña, o `wero.session.userId` editado a mano) no vale: se cierra al arrancar.
 */
export function sesionValida(usuario: { google_sub: string | null }): boolean {
  return usuario.google_sub !== null;
}
