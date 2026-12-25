import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Card, ProgressBar } from '@/shared/ui';
import { FichaIcono } from '@/shared/ui/FichaIcono';
import { MARCA_MUNDO, MARCA_MUNDO_NEUTRA } from '@/shared/ui/iconoMundo';
import { miles } from '@/domain/texto';
import { color, font, space, tono } from '@/theme';

interface Props {
  mundo: string;
  nombre: string;
  descripcion: string;
  vistas: number;
  total: number;
  onPress: () => void;
}

/** Un mundo en Vocabulario: ficha con su ícono, nombre, «N de M» vistas, descripción y barra en su color. */
export function TarjetaMundo({ mundo, nombre, descripcion, vistas, total, onPress }: Props) {
  const { icono, tinte } = MARCA_MUNDO[mundo] ?? MARCA_MUNDO_NEUTRA;
  return (
    <Card
      onPress={onPress}
      accessibilityLabel={`${nombre}. ${descripcion}. ${miles(vistas)} de ${miles(total)} frases vistas`}
      style={styles.card}
    >
      <FichaIcono icono={icono} tinte={tinte} tamano="lg" />
      <View style={styles.textos}>
        <View style={styles.cabeza}>
          <Text style={styles.nombre}>{nombre}</Text>
          <Text style={styles.cuenta}>
            {miles(vistas)} de {miles(total)}
          </Text>
        </View>
        <Text style={styles.descripcion}>{descripcion}</Text>
        <View style={styles.barra}>
          <ProgressBar value={vistas} total={Math.max(1, total)} tint={tono[tinte].texto} height={4} />
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center' },
  textos: { flex: 1 },
  cabeza: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.sm },
  nombre: { flex: 1, fontFamily: font.family.heading, fontSize: font.size.md, color: color.text },
  cuenta: { fontFamily: font.family.bodyStrong, fontSize: font.size.xs, fontVariant: ['tabular-nums'], color: color.textMuted },
  descripcion: { fontFamily: font.family.body, fontSize: font.size.sm, lineHeight: font.size.sm * 1.4, color: color.textMuted },
  barra: { marginTop: space.sm },
});
