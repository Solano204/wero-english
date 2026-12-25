import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Vidrio } from '@/shared/ui/Vidrio';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  type SharedValue,
} from 'react-native-reanimated';
import { Header } from '@/shared/ui/Header';
import { Icon } from '@/shared/ui/Icon';
import { Marcador } from '@/shared/ui/fx/Marcador';
import { color, font, layout, space } from '@/theme';
import { miles } from '@/domain/texto';

/** Scroll (dp) que tarda la banda en llegar a su opacidad completa. */
const RANGO_BANDA = space.xl;

interface Props {
  titulo: string;
  /** Una línea con lo que se hace en el juego. */
  descripcion?: string;
  /** Las estrellas que se muestran (el contador rueda cuando cambia); `null` mientras cargan. */
  estrellas: number | null;
  maximo: number;
  scrollY: SharedValue<number>;
  onBack: () => void;
}

/**
 * El encabezado del mapa: el nombre del juego con su línea y «36 de 600 estrellas» (la cifra rueda con `Marcador`
 * cuando sube). Es fijo arriba y la lista empieza debajo, así que ninguna fila queda cortada; al hacer scroll toma la
 * banda de desenfoque (solo iOS; en Android, fondo sólido) con su filete.
 */
export function EncabezadoNiveles({ titulo, descripcion, estrellas, maximo, scrollY, onBack }: Props) {
  const banda = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.get(), [0, RANGO_BANDA], [0, 1], Extrapolation.CLAMP),
  }));
  const etiqueta = estrellas === null ? undefined : `${miles(estrellas)} de ${miles(maximo)} estrellas`;

  return (
    <View style={styles.wrap}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, banda]}>
        <Vidrio />
        <View style={styles.borde} />
      </Animated.View>

      <Header onBack={onBack} title={titulo} subtitle={descripcion} />

      <View style={styles.cuenta} accessible={estrellas !== null} accessibilityRole="text" accessibilityLabel={etiqueta}>
        {estrellas === null ? null : (
          <>
            <Icon name="star-filled" size="sm" color={color.starBrillo} />
            <Marcador valor={estrellas} tamano={font.size.nota} color={color.star} etiqueta={etiqueta} />
            <Text maxFontSizeMultiplier={1.2} style={styles.de}>
              de {miles(maximo)} estrellas
            </Text>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: layout.screenPad, paddingTop: space.sm, paddingBottom: space.md },
  borde: { position: 'absolute', left: 0, right: 0, bottom: 0, height: StyleSheet.hairlineWidth, backgroundColor: color.border },
  // El renglón se reserva mientras cargan las estrellas: al llegar no empuja la lista.
  cuenta: { minHeight: space.xl, flexDirection: 'row', alignItems: 'center', gap: space.xs },
  de: { fontFamily: font.family.bodyStrong, fontSize: font.size.nota, color: color.star },
});
