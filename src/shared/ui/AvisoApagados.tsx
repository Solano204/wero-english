import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { textoApagados, type RepasosApagados } from '@/domain/cola';
import { color, font, space } from '@/theme';
import { Button } from './Button';

interface Props {
  apagados: readonly RepasosApagados[];
  onAjustes: () => void;
}

/** Los repasos pendientes de un nivel apagado: no se esconden, se dicen, y la persona decide si lo prende. */
export function AvisoApagados({ apagados, onAjustes }: Props) {
  const texto = textoApagados(apagados);
  if (!texto) return null;
  return (
    <View style={styles.fila}>
      <Text style={styles.texto}>{texto}</Text>
      <Button label="Cambiar en Ajustes" variant="ghost" onPress={onAjustes} />
    </View>
  );
}

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.xs },
  texto: { flex: 1, fontFamily: font.family.body, fontSize: font.size.sm, color: color.textMuted },
});
