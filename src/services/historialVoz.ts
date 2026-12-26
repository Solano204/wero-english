import { historialValido, type ConversacionVoz } from '@/domain/historialVoz';
import { borrarVoz, guardarVoz, leerVoz } from './guardadoVoz';

/**
 * The voice conversations of each user: their text, on this phone only and out of the Android backup
 * (guardadoVoz.ts). «Borrar mis datos» and deleting the account take them away (services/cuenta/borrado.ts).
 */
const nombre = (usuarioId: number): string => `historial-${usuarioId}`;
const llaveVieja = (usuarioId: number): string => `wero:voz:historial:${usuarioId}`;

export async function leerHistorialVoz(usuarioId: number): Promise<ConversacionVoz[]> {
  try {
    return historialValido(await leerVoz(nombre(usuarioId), llaveVieja(usuarioId)));
  } catch {
    return [];
  }
}

/** Each conversation as JSON, written once: while talking only the one going on changes, and it is saved at every turn. */
const escritas = new WeakMap<ConversacionVoz, string>();
function comoTexto(c: ConversacionVoz): string {
  const texto = escritas.get(c) ?? JSON.stringify(c);
  escritas.set(c, texto);
  return texto;
}

export async function guardarHistorialVoz(usuarioId: number, historial: readonly ConversacionVoz[]): Promise<void> {
  guardarVoz(nombre(usuarioId), historial, `[${historial.map(comoTexto).join(',')}]`);
}

export async function borrarHistorialVoz(usuarioId: number): Promise<void> {
  await borrarVoz(nombre(usuarioId), llaveVieja(usuarioId));
}
