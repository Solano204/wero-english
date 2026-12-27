import { dificilesValidas } from '@/domain/palabraVoz';
import { borrarVoz, guardarVoz, leerVoz } from './guardadoVoz';

/**
 * «Mis difíciles» of each user, on this phone only and out of the Android backup (guardadoVoz.ts). «Borrar mis datos»
 * and deleting the account take it away (services/cuenta/borrado.ts).
 */
const nombre = (usuarioId: number): string => `dificiles-${usuarioId}`;

export async function leerDificiles(usuarioId: number): Promise<string[]> {
  try {
    return dificilesValidas(await leerVoz(nombre(usuarioId)));
  } catch {
    return [];
  }
}

export async function guardarDificiles(usuarioId: number, lista: readonly string[]): Promise<void> {
  guardarVoz(nombre(usuarioId), lista);
}

export async function borrarDificiles(usuarioId: number): Promise<void> {
  await borrarVoz(nombre(usuarioId));
}
