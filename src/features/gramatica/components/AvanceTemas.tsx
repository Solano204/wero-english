import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Card, ProgressBar } from '@/shared/ui';
import { Hueso } from '@/shared/ui/esqueleto';
import { conteo } from '@/domain/texto';
import { color, font, radius, space } from '@/theme';
import { MedidorNivel } from './MedidorNivel';

interface Props {
  /** `null` mientras se leen (o si no se pudieron leer). */
  vistos: number | null;
  esperando: boolean;
  total: number;
  niveles: number;
}

/** Cuántos temas ya abrió, y qué quieren decir las barras de cada renglón. */
export function AvanceTemas({ vistos, esperando, total, niveles }: Props) {
  return (
    <Card>
      <View style={styles.fila}>
        {vistos === null && esperando ? (
          <Hueso width="45%" height={font.size.fila} radius={radius.sm} />
        ) : (
          <Text style={styles.vistos}>{vistos === null ? conteo(total, 'tema') : `${vistos} de ${conteo(total, 'tema')} vistos`}</Text>
        )}
        <View style={styles.leyenda}>
          <MedidorNivel nivel={Math.ceil(niveles / 2)} total={niveles} decorativo />
          <Text style={styles.leyendaTexto}>más barras, más avanzado</Text>
        </View>
      </View>
      <ProgressBar value={vistos ?? 0} total={total} />
    </Card>
  );
}

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: space.md, rowGap: space.xs },
  vistos: { fontFamily: font.family.heading, fontSize: font.size.fila, color: color.text },
  leyenda: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  leyendaTexto: { fontFamily: font.family.body, fontSize: font.size.xs, color: color.textMuted },
});
