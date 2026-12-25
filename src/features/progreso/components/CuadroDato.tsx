import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import { Icon, type IconName } from '@/shared/ui';
import { useMovimientoReducido } from '@/shared/hooks/useMovimientoReducido';
import { color, font, motionDuration, motionEasing, radius, space } from '@/theme';

/** Cuánto se enciende el dorado en el destello del récord. */
const OPACIDAD_DESTELLO = 0.45;

interface Props {
  icono: IconName;
  iconoColor: string;
  valor: string;
  etiqueta: string;
  /** Lo que lee el lector de pantalla: el dato completo en una frase. */
  accessibilityLabel: string;
  /** Un solo destello dorado (la racha alcanzó el récord). */
  celebrar?: boolean;
}

/** Un dato corto de Progreso: ícono, número grande y su nombre. Van tres por renglón. */
export function CuadroDato({ icono, iconoColor, valor, etiqueta, accessibilityLabel, celebrar = false }: Props) {
  const reducido = useMovimientoReducido();
  const destello = useSharedValue(0);

  React.useEffect(() => {
    if (!celebrar || reducido) return;
    destello.set(withDelay(
      motionDuration.lento,
      withSequence(
        withTiming(1, { duration: motionDuration.base, easing: motionEasing.entrar }),
        withTiming(0, { duration: motionDuration.lento, easing: motionEasing.salir })
      )
    ));
  }, [celebrar, reducido, destello]);
  const estilo = useAnimatedStyle(() => ({ opacity: destello.get() * OPACIDAD_DESTELLO }));

  return (
    <View style={styles.cuadro} accessible accessibilityLabel={accessibilityLabel}>
      <Icon name={icono} size="md" color={iconoColor} />
      <Text style={styles.numero}>{valor}</Text>
      <Text style={styles.etiqueta}>{etiqueta}</Text>
      <Animated.View pointerEvents="none" style={[styles.destello, estilo]} />
    </View>
  );
}

const styles = StyleSheet.create({
  cuadro: {
    flex: 1,
    alignItems: 'center',
    gap: space.xs,
    paddingVertical: space.md,
    paddingHorizontal: space.sm,
    borderRadius: radius.md,
    backgroundColor: color.cardVidrio,
    overflow: 'hidden',
  },
  numero: { fontFamily: font.family.display, fontSize: font.size.xl, fontVariant: ['tabular-nums'], color: color.text },
  etiqueta: { fontFamily: font.family.body, fontSize: font.size.xs, color: color.textMuted, textAlign: 'center' },
  destello: { ...StyleSheet.absoluteFill, backgroundColor: color.starBrillo },
});
