import React, { type ComponentProps } from 'react';
import { NOMBRE_TIPO } from '@/domain/notas';
import { Badge } from '@/shared/ui';
import type { TipoNota } from '@/types/notas';

const TONO: Readonly<Record<TipoNota, ComponentProps<typeof Badge>['tone']>> = { apunte: 'neutral', frase: 'accent', regla: 'good', clip: 'dark' };

/** «Apunte», «Frase», «Regla» o «Clip», cada uno con su color. */
export function EtiquetaTipo({ tipo }: { tipo: TipoNota }) {
  return <Badge label={NOMBRE_TIPO[tipo]} tone={TONO[tipo]} />;
}
