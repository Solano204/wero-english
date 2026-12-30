import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { FichaIcono, Presionable, type IconName } from '@/shared/ui';
import { color, font, radius, space, type Tono } from '@/theme';

interface Props {
  titulo: string;
  detalle: string;
  icono: IconName;
  tinte: Tono;
  /** Sobre tinta en vez de blanco. */
  oscuro?: boolean;
  /** A todo lo ancho y compacta: ícono a la izquierda del texto. */
  enFila?: boolean;
  onPress: () => void;
}

/** Un acceso de Inicio: de media pantalla con el ícono arriba, o en fila con el ícono a la izquierda. */
export function Mosaico({ titulo, detalle, icono, tinte, oscuro = false, enFila = false, onPress }: Props) {
  return (
    <Presionable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${titulo}. ${detalle}`}
      style={[styles.mosaico, enFila ? styles.fila : styles.alto, oscuro && styles.oscuro]}
    >
      <FichaIcono icono={icono} tinte={tinte} />
      <View style={[styles.textos, enFila && styles.textosFila]}>
        <Text style={[styles.titulo, oscuro && styles.sobreOscuro]}>{titulo}</Text>
        <Text style={[styles.detalle, oscuro && styles.detalleOscuro]}>{detalle}</Text>
      </View>
    </Presionable>
  );
}

const styles = StyleSheet.create({
  mosaico: {
    gap: space.md,
    padding: space.lg,
    borderRadius: radius.lg,
    backgroundColor: color.cardVidrio,
  },
  alto: { flex: 1, minHeight: 160, justifyContent: 'space-between' },
  fila: { flexDirection: 'row', alignItems: 'center' },
  oscuro: { backgroundColor: color.contraste },
  textos: { gap: space.xs },
  textosFila: { flex: 1 },
  titulo: { fontFamily: font.family.heading, fontSize: font.size.lg, color: color.text },
  sobreOscuro: { color: color.onContraste },
  detalle: { fontFamily: font.family.body, fontSize: font.size.sm, lineHeight: font.size.sm * 1.4, color: color.textMuted },
  detalleOscuro: { color: color.contraste200 },
});
