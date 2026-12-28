import { useEffect, useEffectEvent, useRef, useSyncExternalStore } from 'react';
import { avanceBorrado, suscribirBorrado, type AvanceBorrado } from '@/services/estadoBorrado';

/** El avance de «Borrar lo descargado», vivo, o null si no se está borrando. `alTerminar` corre al acabar. */
export function useBorrado(alTerminar: () => void): AvanceBorrado | null {
  const avance = useSyncExternalStore(suscribirBorrado, avanceBorrado);
  const borrando = avance !== null;
  const antes = useRef(borrando);
  const terminar = useEffectEvent(alTerminar);
  useEffect(() => {
    if (antes.current && !borrando) terminar();
    antes.current = borrando;
  }, [borrando]);
  return avance;
}
