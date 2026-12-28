import { useSyncExternalStore } from 'react';
import { puedeDecir, suscribirVoz } from '@/services/audio/vozTelefono';
import { useHayMedio } from '@/shared/hooks/useHayMedio';

/**
 * ¿Este audio se puede oír ahora? Con su archivo en el teléfono, o con la voz del teléfono mientras no está. Los botones
 * de audio preguntan aquí; `useHayMedio` es solo para archivos (imágenes, sonidos sueltos).
 */
export function useHaySonido(path: string | null): boolean {
  const hayArchivo = useHayMedio(path);
  const hayVoz = useSyncExternalStore(suscribirVoz, () => puedeDecir(path));
  return hayArchivo || hayVoz;
}
