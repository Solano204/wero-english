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
  onPress: () => void;
}

/** Un acceso de media pantalla: ícono arriba, título y una línea abajo. */
export function Mosaico({ titulo, detalle, icono, tinte, oscuro = false, onPress }: Props) {
  return (
    <Presionable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${titulo}. ${detalle}`}
      style={[styles.mosaico, oscuro && styles.oscuro]}
    >
      <FichaIcono icono={icono} tinte={tinte} />
      <View style={styles.textos}>
        <Text style={[styles.titulo, oscuro && styles.sobreOscuro]}>{titulo}</Text>
        <Text style={[styles.detalle, oscuro && styles.detalleOscuro]}>{detalle}</Text>
      </View>
    </Presionable>
  );
}

const styles = StyleSheet.create({
  mosaico: {
    flex: 1,
    minHeight: 160,
    justifyContent: 'space-between',
    gap: space.md,
    padding: space.lg,
    borderRadius: radius.lg,
    backgroundColor: color.cardVidrio,
  },
  oscuro: { backgroundColor: color.contraste },
  textos: { gap: space.xs },
  titulo: { fontFamily: font.family.heading, fontSize: font.size.lg, color: color.text },
  sobreOscuro: { color: color.onContraste },
  detalle: { fontFamily: font.family.body, fontSize: font.size.sm, lineHeight: font.size.sm * 1.4, color: color.textMuted },
  detalleOscuro: { color: color.contraste200 },
});
