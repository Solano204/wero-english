import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { FichaIcono, Icon, Presionable, type IconName } from '@/shared/ui';
import { color, font, radius, space, type Tono } from '@/theme';

interface Props {
  titulo: string;
  detalle: string;
  icono: IconName;
  tinte?: Tono;
  /** La de Wero: azul, con el dato en negritas. */
  principal?: boolean;
  /** Una línea corta de estado («Te quedan 4 minutos»). */
  estado?: string;
  onPress: () => void;
}

/** Una forma de practicar en voz alta: ícono, título, qué es y cómo vas. */
export function TarjetaModoHablar({ titulo, detalle, icono, tinte = 'marca', principal = false, estado, onPress }: Props) {
  const claro = principal && styles.claro;
  return (
    <Presionable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={[titulo, detalle, estado].filter(Boolean).join('. ')}
      style={[styles.tarjeta, principal && styles.principal]}
    >
      <FichaIcono icono={icono} tinte={tinte} />
      <View style={styles.textos}>
        <Text style={[styles.titulo, claro]}>{titulo}</Text>
        <Text style={[styles.detalle, claro]}>{detalle}</Text>
        {estado ? <Text style={[styles.estado, claro]}>{estado}</Text> : null}
      </View>
      <Icon name="chevron-right" size="sm" color={principal ? color.onPrimario : color.textFaint} />
    </Presionable>
  );
}

const styles = StyleSheet.create({
  tarjeta: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.lg, backgroundColor: color.cardVidrio },
  principal: { backgroundColor: color.primario },
  textos: { flex: 1, gap: space.xs },
  titulo: { fontFamily: font.family.heading, fontSize: font.size.lg, color: color.text },
  detalle: { fontFamily: font.family.body, fontSize: font.size.sm, lineHeight: font.size.sm * 1.4, color: color.textMuted },
  estado: { fontFamily: font.family.bodyStrong, fontSize: font.size.xs, color: color.accent },
  claro: { color: color.onPrimario },
});
