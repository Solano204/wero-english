import React from 'react';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { color, radius, senal } from '@/theme';

/** Cuánto se levanta la ficha a media trayectoria. */
export const ARCO = 14;
/** Desde qué punto del vuelo (0 a 1) el hexágono se funde con la ranura. */
const FUNDE_DESDE = 0.45;

/** Una ficha que vuela a su ranura: por un toque, por una pista o porque la ayuda completó la frase. */
export interface Vuelo {
  /** Del centro del hexágono al centro de su ranura. */
  dx: number;
  dy: number;
  /** El tamaño de la ranura, y el de su letra: el hexágono se aplasta hasta esa proporción. */
  ranuraAncho: number;
  ranuraAlto: number;
  fuente: number;
  /** Cuánto espera antes de salir (el brillo de la pista, o el escalón de «No me sale»). */
  retraso: number;
  tipo: 'toque' | 'pista' | 'ayuda';
}

interface RastroProps {
  /** El mismo avance (0 a 1) que mueve la ficha: cada punto va un poco atrás en el camino. */
  avance: SharedValue<number>;
  vx: SharedValue<number>;
  vy: SharedValue<number>;
  atraso: number;
  opacidad: number;
}

export function PuntoRastro({ avance, vx, vy, atraso, opacidad }: RastroProps) {
  const estilo = useAnimatedStyle(() => {
    const p = avance.get();
    const q = Math.max(0, p - atraso);
    return {
      opacity: p > 0 && p < 1 ? opacidad * (1 - p) : 0,
      transform: [
        { translateX: (q - p) * vx.get() },
        { translateY: (q - p) * vy.get() - ARCO * (Math.sin(Math.PI * q) - Math.sin(Math.PI * p)) },
      ],
    };
  });
  return <Animated.View pointerEvents="none" style={[styles.punto, estilo]} />;
}

/** Una capa que solo cambia de opacidad. Su estilo animado existe solo mientras la capa está montada. */
export function CapaLuz({ opacidad, children }: { opacidad: SharedValue<number>; children: React.ReactNode }) {
  const estilo = useAnimatedStyle(() => ({ opacity: opacidad.get() }));
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, estilo]}>{children}</Animated.View>;
}

/** Cuánto va fundida la ficha con su ranura (0 a 1). */
export function fundido(morph: number, avance: number): number {
  'worklet';
  return morph * Math.min(1, Math.max(0, (avance - FUNDE_DESDE) / (1 - FUNDE_DESDE)));
}

interface RanuraProps {
  vuelo: Vuelo;
  ancho: number;
  alto: number;
  morph: SharedValue<number>;
  avance: SharedValue<number>;
}

/** La ranura que aparece debajo de la ficha mientras vuela. */
export function RanuraFundida({ vuelo, ancho, alto, morph, avance }: RanuraProps) {
  const estilo = useAnimatedStyle(() => ({ opacity: fundido(morph.get(), avance.get()) }));
  const ayuda = vuelo.tipo === 'ayuda';
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.ranura,
        {
          left: (ancho - vuelo.ranuraAncho) / 2,
          top: (alto - vuelo.ranuraAlto) / 2,
          width: vuelo.ranuraAncho,
          height: vuelo.ranuraAlto,
          backgroundColor: ayuda ? color.wrongSoft : color.accentSoft,
          borderBottomColor: ayuda ? color.wrong : color.accent,
        },
        estilo,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  ranura: {
    position: 'absolute',
    borderRadius: radius.sm,
    borderBottomWidth: 2,
  },
  punto: {
    position: 'absolute',
    left: '50%',
    top: '50%',
    width: 8,
    height: 8,
    marginLeft: -4,
    marginTop: -4,
    borderRadius: radius.pill,
    backgroundColor: senal[1],
  },
});
