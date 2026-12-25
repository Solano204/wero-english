import React, { type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { color, font, space } from '@/theme';

interface Props {
  /** El número: un `Marcador` de tamaño `xs`, para que ruede en vez de saltar. */
  children: ReactNode;
  /** Lo que va después del número: «errores», «de 194», «frases». */
  resto: string;
  /** Todo junto, para el lector de pantalla. */
  anuncio: string;
}

/** El subtítulo de `Header` cuando su número cambia a la vista (un filtro, quitar una frase). */
export function ConteoEncabezado({ children, resto, anuncio }: Props) {
  return (
    <View accessible accessibilityLabel={anuncio}>
      <View style={styles.fila} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {children}
        <Text style={styles.resto}>{resto}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  resto: { fontFamily: font.family.body, fontSize: font.size.xs, color: color.textMuted },
});
