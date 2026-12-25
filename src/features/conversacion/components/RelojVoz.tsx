import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { textoReloj } from '@/domain/resumenVoz';
import { Icon } from '@/shared/ui';
import { color, font, layout, radius, space } from '@/theme';

/**
 * Lo que queda para hablar, en el encabezado. El saldo se descuenta cada pocos segundos; en medio, hablando, el reloj
 * baja solo. Quien lo use le pone el saldo como `key` para que empiece de nuevo con cada descuento.
 */
export function RelojVoz({ segundos, corriendo }: { segundos: number; corriendo: boolean }) {
  const [pasados, setPasados] = useState(0);
  useEffect(() => {
    if (!corriendo) return;
    const reloj = setInterval(() => setPasados((p) => p + 1), 1000);
    return () => clearInterval(reloj);
  }, [corriendo]);

  const quedan = Math.max(0, segundos - pasados);
  const vacio = quedan === 0;
  return (
    <View style={[styles.chip, vacio && styles.chipVacio]} accessible accessibilityLabel={`Te quedan ${textoReloj(quedan)} minutos`}>
      <Icon name="clock" size="sm" color={vacio ? color.textMuted : color.accent} />
      <Text style={[styles.texto, vacio && styles.textoVacio]}>{textoReloj(quedan)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: { height: layout.chip, flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingHorizontal: space.md, borderRadius: radius.pill, backgroundColor: color.accentSoft },
  chipVacio: { backgroundColor: color.surfaceAlt },
  texto: { fontFamily: font.family.bodyStrong, fontSize: font.size.sm, color: color.accent, fontVariant: ['tabular-nums'] },
  textoVacio: { color: color.textMuted },
});
