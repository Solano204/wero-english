import { useSyncExternalStore } from 'react';
import { estaBajando, suscribir } from '@/services/media';

/** ¿El medio falta pero viene en camino? Se vuelve a dibujar cuando llega, falla o se queda esperando permiso o wifi. */
export function useBajandoMedio(path: string | null): boolean {
  return useSyncExternalStore(suscribir, () => estaBajando(path));
}
