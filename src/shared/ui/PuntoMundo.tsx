import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '@/shared/ui/Icon';
import { radius, tono } from '@/theme';
import { MARCA_MUNDO } from './iconoMundo';

/**
 * La marca de un mundo, en chico: su ícono en su color. En grande va `FichaIcono` con la misma `MARCA_MUNDO`. Sin
 * `mundo`, o si no tiene marca, queda un punto en `tinte`. Decorativo: el nombre del mundo ya está escrito al lado.
 */
export function PuntoMundo({ tinte, mundo }: { tinte: string; mundo?: string }) {
  const marca = mundo ? MARCA_MUNDO[mundo] : undefined;
  if (marca) {
    return (
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Icon name={marca.icono} size="sm" color={tono[marca.tinte].texto} />
      </View>
    );
  }
  return (
    <View
      style={[styles.punto, { backgroundColor: tinte }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}

const styles = StyleSheet.create({
  punto: { width: 8, height: 8, borderRadius: radius.pill },
});
