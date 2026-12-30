import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { color, font, space } from '@/theme';
import { useSinConexion } from '@/shared/hooks/useSinConexion';
import { NotaInfo } from '@/shared/ui';

/** En las pantallas que necesitan internet: lo dice antes de que la persona intente nada, y se quita solo al volver la red. */
export function AvisoSinRed({ texto, style }: { texto: string; style?: StyleProp<ViewStyle> }) {
  if (!useSinConexion()) return null;
  return (
    <View style={[styles.aviso, style]} accessibilityLiveRegion="polite">
      <NotaInfo>
        <Text style={styles.texto}>{texto}</Text>
      </NotaInfo>
    </View>
  );
}

const styles = StyleSheet.create({
  aviso: { marginBottom: space.md },
  texto: { fontFamily: font.family.body, fontSize: font.size.md, color: color.text },
});
