import { useState } from 'react';

/** Lo más alto que ha llegado `valor` desde que se montó: si baja, se queda quieto hasta que lo alcance. */
export function useSinRetroceso(valor: number): number {
  const [tope, setTope] = useState(valor);
  if (valor > tope) setTope(valor);
  return Math.max(tope, valor);
}
