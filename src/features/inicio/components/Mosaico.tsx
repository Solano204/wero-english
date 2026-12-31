import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { FichaIcono, Presionable, type IconName } from '@/shared/ui';
import { color, font, radius, space } from '@/theme';

interface Props {
  titulo: string;
  detalle: string;
  /** Con ícono va a todo lo ancho, con el texto a su derecha; sin él es de media pantalla. */
  icono?: IconName;
  /** Sobre tinta en vez de blanco. */
  oscuro?: boolean;
  onPress: () => void;
}

/** Un acceso de Inicio: a todo lo ancho con su ícono, o de media pantalla con solo título y una línea. */
export function Mosaico({ titulo, detalle, icono, oscuro = false, onPress }: Props) {
  return (
    <Presionable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${titulo}. ${detalle}`}
      style={[styles.mosaico, icono ? styles.fila : styles.media, oscuro && styles.oscuro]}
    >
      {icono ? <FichaIcono icono={icono} /> : null}
      <View style={[styles.textos, icono ? styles.textosFila : null]}>
        <Text style={[styles.titulo, oscuro && styles.sobreOscuro]}>{titulo}</Text>
        <Text style={[styles.detalle, oscuro && styles.detalleOscuro]}>{detalle}</Text>
      </View>
    </Presionable>
  );
}

const styles = StyleSheet.create({
  mosaico: {
    padding: space.md,
    borderRadius: radius.lg,
    backgroundColor: color.cardVidrio,
  },
  media: { flex: 1 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg },
  oscuro: { backgroundColor: color.contraste },
  textos: { gap: space.xs },
  textosFila: { flex: 1 },
  titulo: { fontFamily: font.family.heading, fontSize: font.size.lg, color: color.text },
  sobreOscuro: { color: color.onContraste },
  detalle: { fontFamily: font.family.body, fontSize: font.size.sm, lineHeight: font.size.sm * 1.4, color: color.textMuted },
  detalleOscuro: { color: color.contraste200 },
});
