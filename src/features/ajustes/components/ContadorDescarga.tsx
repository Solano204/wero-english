import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { enMb, textoMb } from '@/domain/tamano';
import { usePaquete } from '@/shared/hooks/usePaquete';
import { useSinRetroceso } from '@/shared/hooks/useSinRetroceso';
import { Card, ProgressBar } from '@/shared/ui';
import { color, font, space } from '@/theme';

/** «X de Y en tu teléfono»: el mismo total de «Faltan unos N MB», vivo mientras baja. */
export function ContadorDescarga() {
  const { bytesFaltan, bytesTotal } = usePaquete();
  const total = enMb(bytesTotal);
  const enTelefono = Math.max(0, total - enMb(bytesFaltan));
  const barra = useSinRetroceso(enTelefono);
  if (bytesTotal === 0) return null;

  return (
    <Card compacta style={styles.tarjeta}>
      <View style={styles.fila}>
        <Text style={styles.valor}>{textoMb(enTelefono)}</Text>
        <Text style={styles.total}>de {textoMb(total)} en tu teléfono</Text>
      </View>
      <ProgressBar value={barra} total={total} height={6} />
    </Card>
  );
}

const styles = StyleSheet.create({
  tarjeta: { gap: space.sm, marginBottom: space.md },
  fila: { flexDirection: 'row', alignItems: 'baseline', gap: space.xs },
  valor: { fontFamily: font.family.heading, fontSize: font.size.lg, color: color.text },
  total: { fontFamily: font.family.body, fontSize: font.size.sm, color: color.textMuted },
});
