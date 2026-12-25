import type { IconName } from '@/shared/ui/Icon';
import type { Tono } from '@/theme';

/** El ícono y el color de cada mundo. Los pintan `FichaIcono` (en grande) y `PuntoMundo` (en chico). */
export const MARCA_MUNDO: Record<string, { icono: IconName; tinte: Tono }> = {
  dia_a_dia: { icono: 'sun', tinte: 'sol' },
  calle: { icono: 'fire', tinte: 'error' },
  dinero: { icono: 'progress', tinte: 'ok' },
  gente: { icono: 'hint', tinte: 'morado' },
  cultura: { icono: 'book', tinte: 'marca' },
  tech: { icono: 'layers', tinte: 'cian' },
  legal: { icono: 'shield', tinte: 'gris' },
  fonetica: { icono: 'volume', tinte: 'aviso' },
};

/** Un mundo sin marca propia (no hay ninguno hoy): neutro. */
export const MARCA_MUNDO_NEUTRA: { icono: IconName; tinte: Tono } = { icono: 'books', tinte: 'gris' };
