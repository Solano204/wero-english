import { useSyncExternalStore } from 'react';
import { sinConexion, suscribirRed } from '@/services/conexion';

/** ¿El teléfono está sin conexión? El componente se vuelve a dibujar cuando la red se va o regresa. */
export function useSinConexion(): boolean {
  return useSyncExternalStore(suscribirRed, sinConexion);
}
