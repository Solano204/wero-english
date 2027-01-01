import React from 'react';
import { StyleSheet } from 'react-native';
import { MarcoImagen } from '@/shared/ui/MarcoImagen';
import { rutaImagenActo } from '@/domain/aventura';
import type { ActoId } from '@/types/aventura';

/** Cuadrada, como la ilustración, y del alto que tenía el marco apaisado: las opciones caben igual sin tanto scroll. */
const LADO_ESCENA = 200;

interface Props {
  escenarioId: string;
  actoId: ActoId;
}

/**
 * El cuadro de escena del acto, arriba del diálogo. Mientras la imagen no está en el teléfono, el marco enseña a Wero
 * en el mismo hueco: la pantalla no brinca cuando llega y nunca queda un cuadro gris.
 */
export function EscenaActo({ escenarioId, actoId }: Props) {
  return <MarcoImagen path={rutaImagenActo(escenarioId, actoId)} ancho={LADO_ESCENA} alto={LADO_ESCENA} style={styles.escena} />;
}

const styles = StyleSheet.create({ escena: { alignSelf: 'center' } });
