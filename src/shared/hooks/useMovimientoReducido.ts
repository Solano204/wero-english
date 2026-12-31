import { useSyncExternalStore } from 'react';
import { AccessibilityInfo, type EmitterSubscription } from 'react-native';

/**
 * Si el sistema pide menos movimiento. Cambia en caliente si el usuario lo activa desde ajustes con la app abierta.
 *
 * Un solo oyente y una sola consulta para toda la app, como `usePrimerPlano`: lo usa cada `Presionable`, y antes una
 * lista de 150 botones hacía 300 consultas nativas al abrir.
 */
const oyentes = new Set<() => void>();
let sub: EmitterSubscription | null = null;
let reducido = false;

function poner(valor: boolean): void {
  if (valor === reducido) return;
  reducido = valor;
  for (const o of oyentes) o();
}

function suscribir(avisar: () => void): () => void {
  oyentes.add(avisar);
  if (!sub) {
    sub = AccessibilityInfo.addEventListener('reduceMotionChanged', poner);
    void AccessibilityInfo.isReduceMotionEnabled().then(poner);
  }
  return () => {
    oyentes.delete(avisar);
    if (oyentes.size === 0 && sub) {
      sub.remove();
      sub = null;
    }
  };
}

const leer = () => reducido;

export function useMovimientoReducido(): boolean {
  return useSyncExternalStore(suscribir, leer, leer);
}
