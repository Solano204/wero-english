import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { diaDeNota, sinMarcas } from '@/domain/notas';
import { EtiquetaTipo } from '@/features/notas/components/EtiquetaTipo';
import { Card, Icon } from '@/shared/ui';
import { color, font, radius, space } from '@/theme';
import type { Nota } from '@/types/notas';

/** Una nota en la lista: tipo y día, título, la frase de donde salió y dos renglones del texto. */
export function TarjetaNota({ nota, onAbrir }: { nota: Nota; onAbrir: (id: number) => void }) {
  const { tipo, fijada, titulo, texto, origen, editada_en } = nota;
  const esDeTema = origen?.tipo === 'tema';
  const encabezado = titulo || (esDeTema ? origen.en : '');

  return (
    <Card style={styles.tarjeta} onPress={() => onAbrir(nota.id)}>
      <View style={styles.arriba}>
        <EtiquetaTipo tipo={tipo} />
        {fijada ? (
          <View style={styles.fijada}>
            <Icon name="bookmark" size="sm" color={color.accent} />
            <Text style={styles.fijadaTexto}>Fijada</Text>
          </View>
        ) : null}
        <Text style={styles.dia}>{diaDeNota(editada_en)}</Text>
      </View>
      {encabezado ? <Text style={styles.titulo}>{encabezado}</Text> : null}
      {origen && !esDeTema ? (
        <View style={styles.cita}>
          <Text style={styles.frase}>{origen.en}</Text>
        </View>
      ) : null}
      {texto ? (
        <Text style={styles.texto} numberOfLines={2}>
          {sinMarcas(texto)}
        </Text>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  tarjeta: { gap: space.sm },
  arriba: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  fijada: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  fijadaTexto: { fontFamily: font.family.bodyStrong, fontSize: font.size.xs, color: color.accent },
  dia: { marginLeft: 'auto', fontFamily: font.family.body, fontSize: font.size.xs, color: color.textFaint },
  titulo: { fontFamily: font.family.heading, fontSize: font.size.lg, color: color.text },
  cita: { paddingVertical: space.sm, paddingHorizontal: space.md, borderRadius: radius.sm, backgroundColor: color.bg },
  frase: { fontFamily: font.family.heading, fontSize: font.size.fila, color: color.text },
  texto: { fontFamily: font.family.body, fontSize: font.size.nota, lineHeight: font.size.nota * 1.45, color: color.textMuted },
});
