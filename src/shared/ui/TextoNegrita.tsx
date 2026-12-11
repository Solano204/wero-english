import React from 'react';
import { StyleSheet, Text, type StyleProp, type TextStyle } from 'react-native';
import { segmentos } from '@/domain/gramatica';
import { color, font } from '@/theme';

/**
 * Pinta **negritas** sin traer un motor de markdown entero: el texto se parte con `segmentos` y lo marcado va en
 * `bodyStrong`. Lo usan todas las secciones de Gramática que traen `**`.
 */
export function TextoNegrita({ texto, estilo }: { texto: string; estilo?: StyleProp<TextStyle> }) {
  return (
    <Text style={estilo}>
      {segmentos(texto).map((s, i) => (
        <Text key={i} style={s.fuerte ? styles.fuerte : undefined}>
          {s.texto}
        </Text>
      ))}
    </Text>
  );
}

const styles = StyleSheet.create({
  fuerte: { fontFamily: font.family.bodyStrong, color: color.text },
});
