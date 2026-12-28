import React from 'react';
import { MarcoImagen } from '@/shared/ui/MarcoImagen';
import { rutaImagenActo } from '@/domain/aventura';
import type { ActoId } from '@/types/aventura';

/** Apaisado: la ilustración se ve entera y las opciones caben sin tanto scroll. */
const RAZON_ESCENA = 16 / 9;

interface Props {
  escenarioId: string;
  actoId: ActoId;
}

/**
 * El cuadro de escena del acto, arriba del diálogo. Mientras la imagen no está en el teléfono, el marco enseña a Wero
 * en el mismo hueco: la pantalla no brinca cuando llega y nunca queda un cuadro gris.
 */
export function EscenaActo({ escenarioId, actoId }: Props) {
  return <MarcoImagen path={rutaImagenActo(escenarioId, actoId)} razon={RAZON_ESCENA} />;
}
