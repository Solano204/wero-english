import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/shared/ui';
import { color, font, space } from '@/theme';

/** Dónde queda la nota, o que no se pudo guardar. */
export function PieGuardado({ fallo }: { fallo: boolean }) {
  return (
    <View style={styles.pie} accessibilityLiveRegion="polite">
      <Icon name={fallo ? 'warning' : 'lock'} size="sm" color={fallo ? color.wrong : color.textMuted} />
      <Text style={[styles.texto, fallo && styles.fallo]}>
        {fallo
          ? 'No se pudo guardar. Tu texto sigue aquí: intenta otra vez.'
          : 'Se guarda en tu teléfono y en tu respaldo de Google, si lo tienes activado.'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pie: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  texto: { flex: 1, fontFamily: font.family.body, fontSize: font.size.sm, lineHeight: font.size.sm * 1.4, color: color.textMuted },
  fallo: { color: color.wrong },
});
