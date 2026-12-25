import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '@/shared/ui';
import { miles } from '@/domain/texto';
import { color, font, radius, space, tono } from '@/theme';

interface Props {
  dominadas: number;
  total: number;
  onEstudiar: () => void;
}

/** La tarjeta oscura de Vocabulario: cuántas frases ya domina y el botón para estudiar. */
export function ResumenDominadas({ dominadas, total, onEstudiar }: Props) {
  return (
    <View style={styles.card}>
      <View style={styles.textos} accessible>
        <Text style={styles.rotulo}>Frases dominadas</Text>
        <Text style={styles.numero}>
          {miles(dominadas)}
          <Text style={styles.total}> de {miles(total)}</Text>
        </Text>
      </View>
      <Button label="Estudiar hoy" variant="secondary" size="sm" onPress={onEstudiar} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.lg,
    borderRadius: radius.lg,
    backgroundColor: tono.oscuro.fondo,
  },
  textos: { flex: 1 },
  rotulo: { fontFamily: font.family.body, fontSize: font.size.sm, color: color.contraste300 },
  numero: { fontFamily: font.family.display, fontSize: font.size.xxl, color: tono.oscuro.texto },
  total: { fontFamily: font.family.bodySemi, fontSize: font.size.fila, color: color.contraste300 },
});
