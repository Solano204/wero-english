import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { FichaIcono } from '@/shared/ui/FichaIcono';
import { Icon } from '@/shared/ui/Icon';
import { MARCA_MUNDO, MARCA_MUNDO_NEUTRA } from '@/shared/ui/iconoMundo';
import { Presionable } from '@/shared/ui/Presionable';
import { color, font, layout, space } from '@/theme';

interface Props {
  nombre: string;
  bloque: string;
  mundo: string;
  onPress: () => void;
}

/** «Dónde vive» la frase: el ícono y el nombre de su mundo, el bloque y una flecha para abrirlo. */
export function FilaDondeVive({ nombre, bloque, mundo, onPress }: Props) {
  return (
    <Presionable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Dónde vive: ${nombre}, ${bloque}`}
      style={styles.fila}
    >
      <FichaIcono {...(MARCA_MUNDO[mundo] ?? MARCA_MUNDO_NEUTRA)} />
      <View style={styles.textos}>
        <Text style={styles.nombre}>{nombre}</Text>
        <Text style={styles.bloque}>{bloque}</Text>
      </View>
      <Icon name="chevron-right" size="sm" color={color.textFaint} />
    </Presionable>
  );
}

const styles = StyleSheet.create({
  fila: { minHeight: layout.tapMin, flexDirection: 'row', alignItems: 'center', gap: space.md },
  textos: { flex: 1 },
  nombre: { fontFamily: font.family.bodyStrong, fontSize: font.size.nota, color: color.text },
  bloque: { fontFamily: font.family.body, fontSize: font.size.sm, lineHeight: font.size.sm * 1.45, color: color.textMuted },
});
