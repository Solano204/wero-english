import type { Clip } from '@/domain/clips';

/** Los clips empaquetados (los arma scripts/build-clips.mjs). Se leen hasta que se abre la pantalla. */
export function todosLosClips(): Clip[] {
  return require('@data/clips.json') as Clip[];
}
