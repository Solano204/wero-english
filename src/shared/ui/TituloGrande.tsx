import React, { type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { color, font, space, text } from '@/theme';

interface Props {
  titulo: string;
  /** Una línea sobre el título («Hola, Javier»). */
  saludo?: string;
  subtitulo?: string;
  derecha?: ReactNode;
}

/** El encabezado de una pestaña: título grande a la izquierda y, si hace falta, acciones a la derecha. */
export function TituloGrande({ titulo, saludo, subtitulo, derecha }: Props) {
  return (
    <View style={styles.wrap}>
      <View style={styles.textos}>
        {saludo ? <Text style={styles.saludo}>{saludo}</Text> : null}
        <Text style={text.h1} accessibilityRole="header">
          {titulo}
        </Text>
        {subtitulo ? <Text style={styles.subtitulo}>{subtitulo}</Text> : null}
      </View>
      {derecha ? <View style={styles.derecha}>{derecha}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: space.md, paddingHorizontal: space.xs },
  textos: { flex: 1, gap: space.xs },
  saludo: { fontFamily: font.family.bodySemi, fontSize: font.size.nota, color: color.textMuted },
  subtitulo: { fontFamily: font.family.body, fontSize: font.size.fila, lineHeight: font.size.fila * 1.4, color: color.textMuted },
  derecha: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
