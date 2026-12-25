import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { anuncioGravedad, etiquetaGravedad } from '@/domain/errores';
import { color, escalon, font, layout, motionDuration, motionEasing, radius, space, tono, type Tono } from '@/theme';
import { useMovimientoReducido } from '@/shared/hooks/useMovimientoReducido';

const BARRAS = [1, 2, 3] as const;
const ANCHO_BARRA = 6;
/** Alto de la barra más baja y cuánto crece cada una, en dp: suben como las rayitas de una señal. */
const ALTO_BASE = 8;
const ALTO_PASO = 4;
const RADIO_BARRA = 2;

interface BarraProps {
  numero: 1 | 2 | 3;
  encendida: boolean;
  animada: boolean;
  retraso: number;
}

function Barra({ numero, encendida, animada, retraso }: BarraProps) {
  const reducido = useMovimientoReducido();
  const luz = useSharedValue(animada && !reducido ? 0 : encendida ? 1 : 0);

  useEffect(() => {
    if (!animada || reducido) {
      luz.set(encendida ? 1 : 0);
      return;
    }
    luz.set(encendida
      ? withDelay(retraso + escalon(numero - 1), withTiming(1, { duration: motionDuration.base, easing: motionEasing.entrar }))
      : 0);
    return () => cancelAnimation(luz);
  }, [animada, reducido, encendida, retraso, numero, luz]);

  const estilo = useAnimatedStyle(() => ({ opacity: luz.get() }));
  return (
    <View style={[styles.barra, { height: ALTO_BASE + ALTO_PASO * (numero - 1) }]}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.encendida, estilo]} />
    </View>
  );
}

const TONO_GRAVEDAD: Record<1 | 2 | 3, Tono> = { 1: 'gris', 2: 'aviso', 3: 'error' };

interface Props {
  gravedad: 1 | 2 | 3;
  /** `etiqueta`: solo el texto, en una píldora (la lista). `fila`: las barras y el texto al lado (el detalle). */
  disposicion?: 'etiqueta' | 'fila';
  /** Las barras se encienden una tras otra al montarse (una sola vez). */
  animado?: boolean;
  /** Espera antes de encenderse (ms), para acompañar una secuencia. */
  retraso?: number;
}

/**
 * La gravedad de un error («Suena raro», «Te delata», «Cambia el significado»). En la lista es una píldora de color; en el
 * detalle, tres barras que suben, de 1 a 3 encendidas en `wrong`, con su texto al lado. Nada se comunica solo con las
 * barras ni con el color: el lector de pantalla oye «Gravedad: Te delata, 2 de 3». Con «reducir movimiento» las barras ya están encendidas.
 */
export function MedidorGravedad({ gravedad, disposicion = 'etiqueta', animado = false, retraso = 0 }: Props) {
  if (disposicion === 'etiqueta') {
    const { fondo, texto } = tono[TONO_GRAVEDAD[gravedad]];
    return (
      <View style={[styles.pildora, { backgroundColor: fondo }]} accessible accessibilityLabel={anuncioGravedad(gravedad)}>
        <Text style={[styles.etiqueta, { color: texto }]}>{etiquetaGravedad(gravedad)}</Text>
      </View>
    );
  }
  return (
    <View style={styles.fila} accessible accessibilityLabel={anuncioGravedad(gravedad)}>
      <View style={styles.barras} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {BARRAS.map((n) => (
          <Barra key={n} numero={n} encendida={n <= gravedad} animada={animado} retraso={retraso} />
        ))}
      </View>
      <Text
        style={styles.etiqueta}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {etiquetaGravedad(gravedad)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pildora: { minHeight: layout.etiqueta, justifyContent: 'center', paddingHorizontal: space.sm, borderRadius: radius.pill },
  fila: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  barras: { flexDirection: 'row', alignItems: 'flex-end', gap: space.xs },
  barra: { width: ANCHO_BARRA, borderRadius: RADIO_BARRA, backgroundColor: color.borderStrong, overflow: 'hidden' },
  encendida: { backgroundColor: color.wrong },
  etiqueta: { fontFamily: font.family.bodyStrong, fontSize: font.size.xs, color: color.textMuted },
});
