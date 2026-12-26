import type { IconName } from '@/shared/ui';
import type { Tono } from '@/theme';
import type { TipoOrigen } from '@/types/notas';

/** El cuadro de color de cada origen, igual en el editor, en «Vincular» y en el detalle. */
export const ICONO_ORIGEN: Readonly<Record<TipoOrigen, { icono: IconName; tinte: Tono }>> = {
  frase: { icono: 'cards', tinte: 'marca' },
  clip: { icono: 'play', tinte: 'oscuro' },
  tema: { icono: 'book', tinte: 'ok' },
  error: { icono: 'signal-broken', tinte: 'error' },
};
