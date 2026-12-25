import React, { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { color, radius, space } from '@/theme';
import { Icon } from './Icon';

/**
 * Una nota aparte del texto: un bloque con el tinte de marca, sin barra de color, con el ícono `info`, que es lo que la
 * distingue. Es lo que marca «Ojo» en Gramática, la nota de cada forma de
 * Phrasal verbs y «Por qué pasa» en Errores. El texto va en `children`.
 */
export function NotaInfo({ children }: { children: ReactNode }) {
  return (
    <View style={styles.nota}>
      <Icon name="info" size="md" color={color.accentDeep} />
      <View style={styles.texto}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  nota: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space.sm,
    backgroundColor: color.accentSoft,
    borderRadius: radius.md,
    padding: space.md,
  },
  texto: { flex: 1 },
});
