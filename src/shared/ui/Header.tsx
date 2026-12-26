import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { color, font, layout, space } from '@/theme';
import { IconButton } from './IconButton';

interface Props {
  title?: string;
  /** Un texto, o un nodo que ya trae su estilo (`ConteoEncabezado`). */
  subtitle?: React.ReactNode;
  onBack?: () => void;
  /** `close`: a la izquierda va la equis, para una sesión que se cierra (Estudiar). */
  iconoAtras?: 'back' | 'close';
  onClose?: () => void;
  right?: React.ReactNode;
}

export function Header({ title, subtitle, onBack, iconoAtras = 'back', onClose, right }: Props) {
  return (
    <View style={styles.wrap}>
      <View style={styles.side}>
        {onBack ? (
          <IconButton
            icono={iconoAtras}
            etiqueta={iconoAtras === 'close' ? 'Salir' : 'Atrás'}
            tamano="sm"
            onPress={onBack}
          />
        ) : null}
      </View>

      <View style={styles.center}>
        {title ? (
          <Text style={styles.title} numberOfLines={1} accessibilityRole="header">
            {title}
          </Text>
        ) : null}
        {typeof subtitle === 'string' ? (
          <Text style={styles.subtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : (
          subtitle
        )}
      </View>

      <View style={[styles.side, styles.sideRight]}>
        {right ??
          (onClose ? (
            <IconButton
              icono="close"
              etiqueta="Salir"
              tamano="sm"
              onPress={onClose}
            />
          ) : null)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: layout.tapMin,
    marginBottom: space.sm,
  },
  // El derecho crece con su contenido: con ancho fijo, «Saltar» se recortaba a «S…».
  side: { width: layout.tapMin, justifyContent: 'center' },
  sideRight: { width: undefined, minWidth: layout.tapMin, alignItems: 'flex-end' },
  center: { flex: 1, alignItems: 'center' },
  title: {
    textAlign: 'center',
    fontSize: font.size.md,
    fontFamily: font.family.heading,
    color: color.text,
    marginBottom: 2,
  },
  subtitle: { fontFamily: font.family.body, fontSize: font.size.xs, color: color.textMuted, textAlign: 'center' },
});
