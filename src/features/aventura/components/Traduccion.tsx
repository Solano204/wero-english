import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { color, font } from '@/theme';

/** El español de una línea de Aventura, más chico y gris, justo debajo del inglés. */
export function Traduccion({ texto }: { texto: string }) {
  return (
    <Text style={styles.texto} accessibilityLanguage="es-MX">
      {texto}
    </Text>
  );
}

const styles = StyleSheet.create({
  texto: { fontFamily: font.family.body, fontSize: font.size.sm, lineHeight: font.size.sm * 1.45, color: color.textMuted },
});
