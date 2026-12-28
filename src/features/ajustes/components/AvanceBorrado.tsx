import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { AvanceBorrado as Avance } from '@/services/estadoBorrado';
import { ProgressBar } from '@/shared/ui';
import { color, font, space } from '@/theme';

/** «Borrando…», con cuántos archivos van. */
export function AvanceBorrado({ borrados, total }: Avance) {
  return (
    <View style={styles.caja}>
      <Text style={styles.texto} accessibilityLiveRegion="polite">
        Borrando…
      </Text>
      <ProgressBar value={borrados} total={Math.max(1, total)} height={6} />
      {total > 0 ? <Text style={styles.cuenta}>{`${borrados.toLocaleString('es-MX')} de ${total.toLocaleString('es-MX')} archivos`}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  caja: { gap: space.sm },
  texto: { fontFamily: font.family.bodyStrong, fontSize: font.size.md, color: color.text },
  cuenta: { fontFamily: font.family.body, fontSize: font.size.xs, color: color.textMuted },
});
