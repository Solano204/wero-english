import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { esLarga } from '@/domain/exercise';
import { color, font } from '@/theme';

/** El español que se pide decir en inglés (Construir y Escribir). */
export function PistaEspanol({ texto }: { texto: string }) {
  return <Text style={[styles.texto, esLarga(texto) && styles.larga]}>{texto}</Text>;
}

const styles = StyleSheet.create({
  texto: { fontFamily: font.family.heading, fontSize: font.size.xl, lineHeight: font.size.xl * 1.3, color: color.text },
  larga: { fontSize: font.size.lg, lineHeight: font.size.lg * 1.35 },
});
