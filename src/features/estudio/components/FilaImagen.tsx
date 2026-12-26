import React, { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { space } from '@/theme';

interface Props {
  imagen: ReactNode;
  /** Lo que se pregunta: la frase, el hueco, el español o la onda. */
  children: ReactNode;
}

/** Dentro de la tarjeta de estudio: la imagen a la izquierda y lo que se pregunta a su lado. */
export function FilaImagen({ imagen, children }: Props) {
  return (
    <View style={styles.fila}>
      {imagen}
      <View style={styles.contenido}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  contenido: { flex: 1, gap: space.xs },
});
