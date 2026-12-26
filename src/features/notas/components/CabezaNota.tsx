import React, { type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Presionable } from '@/shared/ui';
import { color, font, layout, space } from '@/theme';

interface Props {
  titulo: string;
  onCancelar: () => void;
  derecha?: ReactNode;
}

/** «Cancelar», el título al centro y, si hay, la acción de la derecha. */
export function CabezaNota({ titulo, onCancelar, derecha }: Props) {
  return (
    <View style={styles.cabeza}>
      <Presionable onPress={onCancelar} accessibilityRole="button" style={styles.cancelar}>
        <Text style={styles.cancelarTexto}>Cancelar</Text>
      </Presionable>
      <Text style={styles.titulo} accessibilityRole="header" numberOfLines={1}>
        {titulo}
      </Text>
      <View style={styles.derecha}>{derecha}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  cabeza: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: layout.tapMin },
  cancelar: { flex: 1, minHeight: layout.tapMin, justifyContent: 'center' },
  cancelarTexto: { fontFamily: font.family.bodyStrong, fontSize: font.size.fila, color: color.textMuted },
  titulo: { flexShrink: 1, fontFamily: font.family.heading, fontSize: font.size.md, color: color.text },
  derecha: { flex: 1, alignItems: 'flex-end' },
});
