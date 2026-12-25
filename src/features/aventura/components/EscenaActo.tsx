import React from 'react';
import { StyleSheet, View } from 'react-native';
import { MarcoImagen } from '@/shared/ui/MarcoImagen';
import { useHayMedio } from '@/shared/hooks/useHayMedio';
import { rutaImagenActo } from '@/domain/aventura';
import type { ActoId } from '@/types/aventura';
import { color, radius } from '@/theme';

/** Apaisado: la ilustración se ve entera y las opciones caben sin tanto scroll. */
const RAZON_ESCENA = 16 / 9;

interface Props {
  escenarioId: string;
  actoId: ActoId;
}

/**
 * El cuadro de escena del acto, arriba del diálogo. Con archivo, el marco de siempre (si la carga falla, su estado
 * vacío). Mientras la imagen baja de R2, el mismo hueco liso y sin letras: se lee como un espacio que todavía no
 * carga, no como un error, y la pantalla no brinca cuando la imagen llega.
 */
export function EscenaActo({ escenarioId, actoId }: Props) {
  const ruta = rutaImagenActo(escenarioId, actoId);
  const hayImagen = useHayMedio(ruta);
  if (hayImagen) return <MarcoImagen path={ruta} razon={RAZON_ESCENA} />;
  return (
    <View style={styles.hueco} accessible={false} importantForAccessibility="no-hide-descendants" />
  );
}

const styles = StyleSheet.create({
  // Las mismas medidas y el mismo fondo que `MarcoImagen` con esta proporción, a todo el ancho.
  hueco: {
    alignSelf: 'stretch',
    aspectRatio: RAZON_ESCENA,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surfaceAlt,
  },
});
