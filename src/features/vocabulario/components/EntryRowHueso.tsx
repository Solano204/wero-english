import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Hueso } from '@/shared/ui/esqueleto';
import { font, layout, radius, space } from '@/theme';

/** Alto de una línea de `font.size.md` en el renglón (lo que ocupa la frase y la traducción). */
const LINEA = Math.round(font.size.md * 1.35);

/** `EntryRow` mientras carga: el mismo relleno y el botón de audio en su área táctil. Va dentro de un `ProveedorEsqueleto`. */
export function EntryRowHueso() {
  return (
    <View style={styles.fila}>
      <View style={styles.textos}>
        <View style={styles.linea}>
          <Hueso width="70%" height={font.size.md} />
        </View>
        <View style={styles.linea}>
          <Hueso width="50%" height={font.size.nota} />
        </View>
      </View>
      <View style={styles.toque}>
        <Hueso width={40} height={40} radius={radius.pill} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Igual que `EntryRow.fila`.
  fila: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, paddingHorizontal: space.lg },
  textos: { flex: 1, gap: space.xs },
  linea: { height: LINEA, justifyContent: 'center' },
  toque: { minWidth: layout.tapMin, minHeight: layout.tapMin, alignItems: 'center', justifyContent: 'center' },
});
