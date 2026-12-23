import React, { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { color, radius, shadow, space } from '@/theme';
import { Icon } from './Icon';

/**
 * Una nota aparte del texto: la tarjeta de vidrio normal (esquinas redondeadas, sombra suave, sin barra de color) con
 * el ícono `info` en `accent`, que es lo que la distingue. Es lo que marca «Ojo» en Gramática, la nota de cada forma de
 * Phrasal verbs y «Por qué pasa» en Errores. El texto va en `children`.
 */
export function NotaInfo({ children }: { children: ReactNode }) {
  return (
    <View style={styles.nota}>
      <Icon name="info" size="md" color={color.accent} />
      <View style={styles.texto}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  nota: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space.md,
    backgroundColor: color.cardVidrio,
    borderWidth: 1,
    borderColor: color.bordeVidrio,
    ...shadow.soft,
    borderRadius: radius.md,
    overflow: 'hidden',
    padding: space.lg,
  },
  texto: { flex: 1 },
});
