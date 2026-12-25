import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { color, font, radius } from '@/theme';

interface Props {
  nombre: string;
  /** La foto de la cuenta de Google. Sin ella, o si no carga, va la inicial. */
  foto?: string | null;
  lado?: 48 | 56;
}

/** Quién usa la app, en un círculo: su foto o su inicial. Decorativo: el nombre va escrito al lado. */
export function Avatar({ nombre, foto = null, lado = 48 }: Props) {
  const [sinFoto, setSinFoto] = useState(false);
  const medida = { width: lado, height: lado };
  if (foto && !sinFoto) {
    return (
      <Image
        source={{ uri: foto }}
        // Foto de la cuenta (remota): memoria para volver sin decodificar, disco para verla sin red.
        cachePolicy="memory-disk"
        style={[styles.circulo, medida]}
        onError={() => setSinFoto(true)}
        accessibilityIgnoresInvertColors
        accessible={false}
      />
    );
  }
  return (
    <View style={[styles.circulo, styles.vacio, medida]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Text style={styles.inicial}>{(nombre.trim()[0] ?? 'W').toUpperCase()}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circulo: { borderRadius: radius.pill },
  vacio: { backgroundColor: color.primario, alignItems: 'center', justifyContent: 'center' },
  inicial: { fontFamily: font.family.display, fontSize: font.size.xl, color: color.onPrimario },
});
