import React from 'react';
import { StyleSheet, View } from 'react-native';
import { layout, radius, tono, type Tono } from '@/theme';
import { Icon, type IconName } from './Icon';

interface Props {
  icono: IconName;
  tinte?: Tono;
  /** `lg` (56 dp) es la de un mundo o un juego. */
  tamano?: 'md' | 'lg';
}

/** El cuadro de color con un ícono que abre una fila o una tarjeta. Decorativo: el nombre va escrito al lado. */
export function FichaIcono({ icono, tinte = 'marca', tamano = 'md' }: Props) {
  const grande = tamano === 'lg';
  return (
    <View
      style={[styles.ficha, grande && styles.grande, { backgroundColor: tono[tinte].fondo }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Icon name={icono} size={grande ? 'lg' : 'md'} color={tono[tinte].texto} />
    </View>
  );
}

const styles = StyleSheet.create({
  ficha: { width: layout.ficha, height: layout.ficha, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  grande: { width: 56, height: 56, borderRadius: radius.md },
});
