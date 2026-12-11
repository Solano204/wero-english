import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Card } from '@/shared/ui/Card';
import { Icon } from '@/shared/ui/Icon';
import { PuntoMundo } from '@/shared/ui/PuntoMundo';
import { color, font, space } from '@/theme';

interface Props {
  nombre: string;
  bloque: string;
  /** El color del mundo: solo el punto. */
  tinte: string;
  /** Id del mundo, para su ícono. */
  mundo?: string;
  onPress: () => void;
}

/**
 * «Dónde vive» la frase: tarjeta de vidrio tocable con el ícono del mundo, su nombre,
 * el bloque y un chevron para abrir el mundo.
 */
export function FilaDondeVive({ nombre, bloque, tinte, mundo, onPress }: Props) {
  return (
    <Card
      compacta
      onPress={onPress}
      accessibilityLabel={`Dónde vive: ${nombre}, ${bloque}`}
    >
      <View style={styles.fila}>
        <PuntoMundo tinte={tinte} mundo={mundo} />
        <View style={styles.textos}>
          <Text style={styles.nombre}>{nombre}</Text>
          <Text style={styles.bloque}>{bloque}</Text>
        </View>
        <Icon name="chevron-right" size="md" color={color.textFaint} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
  textos: { flex: 1, gap: space.xs },
  nombre: { fontFamily: font.family.bodyStrong, fontSize: font.size.md, color: color.text },
  bloque: { fontFamily: font.family.body, fontSize: font.size.sm, color: color.textMuted, lineHeight: font.size.sm * 1.45 },
});
