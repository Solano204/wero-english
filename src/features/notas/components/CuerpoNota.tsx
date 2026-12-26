import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { fechaDeNota } from '@/domain/notas';
import { EtiquetaTipo } from '@/features/notas/components/EtiquetaTipo';
import { Badge, Card } from '@/shared/ui';
import { TextoNegrita } from '@/shared/ui/TextoNegrita';
import { color, font, space } from '@/theme';
import type { Nota } from '@/types/notas';

/** Lo que dice la nota: tipo y fecha, título, texto con sus negritas y etiquetas. */
export function CuerpoNota({ nota }: { nota: Nota }) {
  const { tipo, titulo, texto, etiquetas, editada_en } = nota;
  return (
    <Card>
      <View style={styles.fila}>
        <EtiquetaTipo tipo={tipo} />
        <Text style={styles.fecha}>{fechaDeNota(editada_en)}</Text>
      </View>
      {titulo ? (
        <Text style={styles.titulo} accessibilityRole="header">
          {titulo}
        </Text>
      ) : null}
      {texto ? <TextoNegrita texto={texto} estilo={styles.texto} /> : null}
      {etiquetas.length > 0 ? (
        <View style={styles.fila}>
          {etiquetas.map((e) => (
            <Badge key={e} label={e} tone="accent" />
          ))}
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm },
  fecha: { fontFamily: font.family.body, fontSize: font.size.xs, color: color.textFaint },
  titulo: { fontFamily: font.family.heading, fontSize: font.size.xl, lineHeight: font.size.xl * 1.25, color: color.text },
  texto: { fontFamily: font.family.body, fontSize: font.size.md, lineHeight: font.size.md * 1.5, color: color.text },
});
