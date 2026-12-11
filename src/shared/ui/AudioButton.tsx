import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { color, font, layout, radius, space } from '@/theme';
import { Icon } from '@/shared/ui/Icon';
import { Presionable } from '@/shared/ui/Presionable';
import * as audio from '@/services/audio';
import * as haptics from '@/services/haptics';
import { estaLocal, hayArchivo } from '@/services/media';
import { useHayMedio } from '@/shared/hooks/useHayMedio';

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

/** Empaquetado o ya descargado a disco: lo mismo que acepta media.resolve(). */
export function hayAudio(path: string | null): boolean {
  return hayArchivo(path);
}

/**
 * Botón de audio. Si el archivo no está en el teléfono no se dibuja: mientras baja de R2 no hay botón, y al llegar
 * aparece (`useHayMedio`). Si no se puede bajar, o falla al sonar, la tarjeta se queda sin botón, nunca uno que truena.
 */
export function AudioButton({ path, size = 'md', slow = false, label, descripcion, onBeforePlay }: Props) {
  const [missing, setMissing] = useState(false);
  const hay = useHayMedio(path);
  // El reloj de arena solo no dice "lento": en slow el texto siempre se ve.
  const etiqueta = slow ? (label ?? 'Lento') : label;
  const onPress = async () => {
    onBeforePlay?.();
    haptics.tapLight();
    const ok = slow ? await audio.playSlow(path) : await audio.play(path);
    // `false` también sale cuando otra voz la interrumpió: solo se quita el botón si el archivo de verdad no está.
    if (!ok && !estaLocal(path)) setMissing(true);
  };

  if (!hay || missing) return null;

  return (
    <Presionable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label ?? descripcion ?? (slow ? 'Escuchar lento' : 'Escuchar')}
      accessibilityHint="Reproduce el audio de la frase"
      style={styles.toque}
    >
      <View style={[styles.btn, sizes[size]]}>
        <Icon name={slow ? 'slow' : 'play'} size={size} color={color.accent} />
        {etiqueta ? <Text style={styles.label}>{etiqueta}</Text> : null}
      </View>
    </Presionable>
  );
}

/** Tamaño de la píldora que se ve. Lo que se toca es `styles.toque`: 48 dp o más. */
const sizes = {
  sm: { minHeight: 34, paddingHorizontal: space.sm },
  md: { minHeight: 44, paddingHorizontal: space.md },
  lg: { minHeight: 56, paddingHorizontal: space.lg },
} as const;

const styles = StyleSheet.create({
  toque: {
    minWidth: layout.tapMin,
    minHeight: layout.tapMin,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    backgroundColor: color.accentSoft,
    borderRadius: radius.pill,
  },
  label: {
    color: color.accent,
    fontSize: font.size.sm,
    fontFamily: font.family.bodyStrong,
  },
});
