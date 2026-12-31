import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '@/shared/ui';
import { color, font, radius, space } from '@/theme';

interface Props {
  /** «Te quedan 4 minutos». */
  minutos?: string;
  onEmpezar: () => void;
}

/** La tarjeta azul de Inicio: hablar con Wero, con lo que queda de minutos. */
export function TarjetaWero({ minutos, onEmpezar }: Props) {
  return (
    <View style={styles.tarjeta}>
      <View style={styles.arriba}>
        <Text style={styles.etiqueta}>Conversación con IA</Text>
        {minutos ? <Text style={styles.minutos}>{minutos}</Text> : null}
      </View>
      <View style={styles.textos}>
        <Text style={styles.titulo} accessibilityRole="header">
          Hablar con Wero
        </Text>
        <Text style={styles.cuerpo}>Platica en inglés. Te corrijo al momento y te explico por qué.</Text>
      </View>
      <Button label="Empezar a hablar" icon="microphone" variant="secondary" onPress={onEmpezar} full />
    </View>
  );
}

const styles = StyleSheet.create({
  tarjeta: { backgroundColor: color.primario, borderRadius: radius.lg, paddingHorizontal: space.xl, paddingVertical: space.lg, gap: space.md },
  arriba: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  etiqueta: {
    fontFamily: font.family.bodyStrong,
    fontSize: font.size.xs,
    color: color.onPrimario,
    backgroundColor: color.accentDeep,
    borderRadius: radius.pill,
    overflow: 'hidden',
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
  },
  minutos: { fontFamily: font.family.bodyStrong, fontSize: font.size.sm, color: color.onPrimario },
  textos: { gap: space.xs },
  titulo: { fontFamily: font.family.display, fontSize: font.size.xxl, letterSpacing: -0.4, color: color.onPrimario },
  cuerpo: { fontFamily: font.family.body, fontSize: font.size.fila, lineHeight: font.size.fila * 1.4, color: color.onPrimario },
});
