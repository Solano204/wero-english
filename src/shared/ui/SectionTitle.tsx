import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { color, font, space, text, tono } from '@/theme';
import { Presionable } from '@/shared/ui';

interface Props {
  title: string;
  count?: number;
  actionLabel?: string;
  onAction?: () => void;
  /**
   * `lista` (por omisión): título de 18 con margen, para pantallas de listas. `bloque`: h2 sin
   * margen, para bloques ya separados por `gap` (Practicar).
   */
  variante?: 'lista' | 'bloque' | 'etiqueta';
  /** Dato corto a la derecha, sm (p. ej. un contador). */
  derecha?: string;
  /** El título en rojo: la zona donde se borran cosas. */
  cuidado?: boolean;
}

export function SectionTitle({ title, count, actionLabel, onAction, variante = 'lista', derecha, cuidado = false }: Props) {
  const bloque = variante === 'bloque';
  const etiqueta = variante === 'etiqueta';
  return (
    <View style={[styles.wrap, bloque && styles.wrapBloque, etiqueta && styles.wrapEtiqueta]}>
      <Text style={[etiqueta ? styles.etiqueta : bloque ? text.h2 : styles.title, cuidado && styles.cuidado]} accessibilityRole="header">
        {title}
        {typeof count === 'number' ? (
          <Text style={styles.count}>  {count}</Text>
        ) : null}
      </Text>
      {derecha ? <Text style={styles.count}>{derecha}</Text> : null}
      {actionLabel && onAction ? (
        <Presionable onPress={onAction} hitSlop={10} accessibilityRole="button">
          <Text style={styles.action}>{actionLabel}</Text>
        </Presionable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: space.sm,
    marginTop: space.md,
  },
  wrapBloque: { marginTop: 0, marginBottom: 0 },
  wrapEtiqueta: { marginTop: space.md, marginBottom: space.xs },
  etiqueta: {
    fontSize: font.size.sm,
    fontFamily: font.family.bodyStrong,
    color: color.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  cuidado: { color: tono.error.texto },
  title: {
    fontSize: font.size.lg,
    fontFamily: font.family.heading,
    color: color.text,
  },
  count: { fontFamily: font.family.body, fontSize: font.size.sm, color: color.textFaint },
  action: {
    fontSize: font.size.sm,
    color: color.accent,
    fontFamily: font.family.bodyStrong,
  },
});
