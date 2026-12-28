import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { textoCredito } from '@/domain/comunidad';
import { color, font } from '@/theme';

/** «💬 Frase de @usuario», debajo de una frase de la comunidad. Sin crédito (o si pidió quitarlo) no dibuja nada. */
export function Credito({ usuario }: { usuario?: string | null }) {
  if (!usuario) return null;
  return <Text style={styles.credito}>{textoCredito(usuario)}</Text>;
}

const styles = StyleSheet.create({
  credito: { fontFamily: font.family.bodyStrong, fontSize: font.size.xs, lineHeight: font.size.xs * 1.4, color: color.textMuted },
});
