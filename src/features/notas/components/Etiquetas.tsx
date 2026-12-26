import React from 'react';
import { StyleSheet, View } from 'react-native';
import { ETIQUETAS } from '@/domain/notas';
import { Chip } from '@/shared/ui';
import { space } from '@/theme';

/** Las etiquetas que se le pueden poner a una nota; se prenden y se apagan al tocarlas. */
export function Etiquetas({ puestas, onAlternar }: { puestas: readonly string[]; onAlternar: (etiqueta: string) => void }) {
  return (
    <View style={styles.fila}>
      {ETIQUETAS.map((e) => (
        <Chip key={e} label={e} activo={puestas.includes(e)} onPress={() => onAlternar(e)} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({ fila: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.sm } });
