import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { MarcoImagen } from '@/shared/ui/MarcoImagen';
import { useHayMedio } from '@/shared/hooks/useHayMedio';
import { rutaImagenActo } from '@/domain/aventura';
import type { ActoId } from '@/types/aventura';
import { color, font, radius, space } from '@/theme';

interface Props {
  escenarioId: string;
  actoId: ActoId;
}

/**
 * El cuadro de escena del acto, arriba del diálogo. Con archivo, el marco 16:9 de siempre (si la carga falla,
 * su estado vacío). Sin archivo, solo una línea discreta: nada de hueco de 16:9 ni imagen de relleno.
 */
export function EscenaActo({ escenarioId, actoId }: Props) {
  const ruta = rutaImagenActo(escenarioId, actoId);
  const hayImagen = useHayMedio(ruta);
  if (hayImagen) return <MarcoImagen path={ruta} />;
  return (
    <View style={styles.marcador} accessible={false} importantForAccessibility="no-hide-descendants">
      <Text style={styles.texto}>Imagen de la escena pendiente</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  marcador: {
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: color.border,
    paddingVertical: space.xs,
    alignItems: 'center',
  },
  texto: { fontFamily: font.family.body, fontSize: font.size.xs, color: color.textFaint },
});
