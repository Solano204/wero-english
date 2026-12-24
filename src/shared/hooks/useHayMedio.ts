import { useSyncExternalStore } from 'react';
import { hayArchivo, suscribir } from '@/services/media';

/**
 * ¿Está el medio en el teléfono? El componente se vuelve a dibujar cuando termina de bajar de R2.
 *
 * La respuesta sale de la foto de la tienda (`getSnapshot`), que React vuelve a pedir en cada dibujado y en cada
 * aviso. Si se calculara aparte (`hayArchivo(path)` suelto), el React Compiler la guardaría por `path` y el
 * componente se quedaría con el «no hay» del primer dibujado.
 */
export function useHayMedio(path: string | null): boolean {
  return useSyncExternalStore(suscribir, () => hayArchivo(path));
}
