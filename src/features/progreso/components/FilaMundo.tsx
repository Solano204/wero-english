import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { FichaIcono, Presionable } from '@/shared/ui';
import { MARCA_MUNDO, MARCA_MUNDO_NEUTRA } from '@/shared/ui/iconoMundo';
import { color, escalon, font, layout, space, tono } from '@/theme';
import { miles, plural } from '@/domain/texto';
import { BarraFina } from '@/shared/ui/BarraFina';
import { textoMundo } from '@/features/progreso/logic/datos';

interface Props {
  mundo: string;
  nombre: string;
  dominadas: number;
  total: number;
  fraccion: number;
  indice: number;
  /** Las barras se llenan, escalonadas, al pasar a true (la sección entró a la vista). */
  activo: boolean;
  onPress: () => void;
}

/** Una fila de «Por mundo»: la ficha del mundo, su nombre, «N de M» y una barra fina en su color. Abre el mundo. */
export function FilaMundo({ mundo, nombre, dominadas, total, fraccion, indice, activo, onPress }: Props) {
  const { icono, tinte } = MARCA_MUNDO[mundo] ?? MARCA_MUNDO_NEUTRA;
  return (
    <Presionable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${nombre}: ${dominadas} de ${miles(total)} ${plural(total, 'frase dominada', 'frases dominadas')}`}
      style={styles.fila}
    >
      <FichaIcono icono={icono} tinte={tinte} />
      <View style={styles.textos}>
        <View style={styles.cabeza}>
          <Text style={styles.titulo}>{nombre}</Text>
          <Text style={styles.cuenta}>{textoMundo({ dominadas, total })}</Text>
        </View>
        <BarraFina fraccion={fraccion} tinte={tono[tinte].texto} activo={activo} retraso={escalon(indice)} />
      </View>
    </Presionable>
  );
}

const styles = StyleSheet.create({
  fila: { minHeight: layout.tapMin, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md },
  textos: { flex: 1, gap: space.sm },
  cabeza: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.md },
  titulo: { flexShrink: 1, fontFamily: font.family.bodyStrong, fontSize: font.size.nota, color: color.text },
  cuenta: { fontFamily: font.family.body, fontSize: font.size.xs, fontVariant: ['tabular-nums'], color: color.textMuted },
});
