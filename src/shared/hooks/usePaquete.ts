import { useSyncExternalStore } from 'react';
import { estadoPaquete, suscribirPaquete, type EstadoPaquete } from '@/services/paqueteCompleto';

/** El avance de «Descargar todo», vivo. */
export function usePaquete(): EstadoPaquete {
  return useSyncExternalStore(suscribirPaquete, estadoPaquete);
}
