import { useSyncExternalStore } from 'react';
import { hayArchivo, suscribir, versionMedios } from '@/services/media';

/** Como `hayArchivo`, pero el componente se vuelve a dibujar cuando termina de bajar un medio de R2. */
export function useHayMedio(path: string | null): boolean {
  useSyncExternalStore(suscribir, versionMedios);
  return hayArchivo(path);
}
