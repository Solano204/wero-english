import React from 'react';
import { StyleSheet, View } from 'react-native';
import { color, radius, space } from '@/theme';
import { ProgressBar } from './ProgressBar';

interface Props {
  hechos: number;
  total: number;
}

/** Con más pasos que estos los trazos quedan de un par de dp y ya no se cuentan: ahí va una barra. */
const MAX_SEGMENTOS = 30;

/** El avance de una sesión, un trazo por paso: verde lo hecho, azul el de ahora, gris lo que falta. */
export function AvanceSesion({ hechos, total }: Props) {
  const demasiados = total > MAX_SEGMENTOS;
  return (
    <View
      style={styles.fila}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`${hechos} de ${total}`}
      accessibilityValue={{ min: 0, max: total, now: hechos }}
    >
      {demasiados ? <ProgressBar value={hechos} total={total} /> : null}
      {Array.from({ length: demasiados ? 0 : total }, (_, i) => (
        <View key={i} style={[styles.trazo, i < hechos ? styles.hecho : i === hechos ? styles.actual : null]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', gap: space.xs },
  trazo: { flex: 1, height: 6, borderRadius: radius.pill, backgroundColor: color.border },
  hecho: { backgroundColor: color.correct },
  actual: { backgroundColor: color.primario },
});
