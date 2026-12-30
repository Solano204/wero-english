import { useEffect } from 'react';
import { AppState } from 'react-native';
import { sinConexion, suscribirRed } from '@/services/conexion';
import { enviarReportes } from '@/services/reportesWero';
import { trasArranque } from '@/services/trasArranque';
import type { User } from '@/types';

/** Lo que se reportó de Wero sin internet se manda solo: al abrir la app, al regresar a ella y cuando vuelve la red. */
export function useReportesPendientes(user: User | null): void {
  const id = user?.id;
  const sub = user?.google_sub;
  useEffect(() => {
    if (id === undefined || !sub) return;
    let vivo = true;
    const mandar = () => {
      if (vivo && !sinConexion()) void enviarReportes(id, sub);
    };
    trasArranque(mandar);
    const quitarRed = suscribirRed(mandar);
    const estado = AppState.addEventListener('change', (e) => {
      if (e === 'active') mandar();
    });
    return () => {
      vivo = false;
      quitarRed();
      estado.remove();
    };
  }, [id, sub]);
}
