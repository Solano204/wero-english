import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { color, font, layout, radius, space } from '@/theme';
import { Icon } from '@/shared/ui/Icon';
import { Presionable } from '@/shared/ui/Presionable';
import * as audio from '@/services/audio';
import * as haptics from '@/services/haptics';
import { useHaySonido } from '@/shared/hooks/useHaySonido';

interface Props {
  path: string | null;
  size?: 'sm' | 'md' | 'lg';
  slow?: boolean;
  label?: string;
  /** Lo que lee el lector de pantalla cuando el botón no lleva `label` visible («Escuchar el significado»). */
  descripcion?: string;
  /** Corre justo antes de pedir el audio, sin detener nada por su cuenta. */
  onBeforePlay?: () => void;
}

/**
 * Botón de audio. Suena con la grabación o, mientras no está descargada, con la voz del teléfono (`useHaySonido`). Sin
 * ninguna de las dos se ve apagado y dice por qué: nunca un botón que no hace nada ni un hueco donde debía estar.
 */
export function AudioButton({ path, size = 'md', slow = false, label, descripcion, onBeforePlay }: Props) {
  const hay = useHaySonido(path);
  // El reloj de arena solo no dice "lento": en slow el texto siempre se ve.
  const etiqueta = slow ? (label ?? 'Lento') : label;
  const onPress = () => {
    onBeforePlay?.();
    haptics.tapLight();
    void (slow ? audio.playSlow(path) : audio.play(path));
  };

  if (!path) return null;

  return (
    <Presionable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label ?? descripcion ?? (slow ? 'Escuchar lento' : 'Escuchar')}
      disabled={!hay}
      accessibilityState={{ disabled: !hay }}
      accessibilityHint={hay ? 'Reproduce el audio de la frase' : 'Sin descargar: necesita internet'}
      style={[styles.toque, !hay && styles.apagado]}
    >
      <View style={[styles.btn, etiqueta ? styles.conTexto : sizes[size]]}>
        <Icon name={slow ? 'slow' : 'play'} size={size === 'lg' ? 'md' : 'sm'} color={etiqueta ? color.text : color.accentDeep} />
        {etiqueta ? <Text style={styles.label}>{hay ? etiqueta : `${etiqueta} · sin descargar`}</Text> : null}
      </View>
    </Presionable>
  );
}

/** Tamaño del círculo que se ve cuando va solo el ícono. Lo que se toca es `styles.toque`: 48 dp o más. */
const sizes = {
  sm: { width: 36, height: 36 },
  md: { width: 40, height: 40 },
  lg: { width: 52, height: 52 },
} as const;

const styles = StyleSheet.create({
  toque: {
    minWidth: layout.tapMin,
    minHeight: layout.tapMin,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  apagado: { opacity: 0.4 },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.accentSoft,
    borderRadius: radius.pill,
  },
  conTexto: {
    minHeight: layout.chip,
    gap: space.sm,
    paddingHorizontal: space.md,
    backgroundColor: color.cardVidrio,
    borderWidth: 1,
    borderColor: color.border,
  },
  label: {
    color: color.text,
    fontSize: font.size.sm,
    fontFamily: font.family.bodyStrong,
  },
});
