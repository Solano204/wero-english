import React, { useEffect, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import {
  color,
  font,
  layout,
  motionDuration,
  motionEasing,
  motionSpring,
  radius,
  space,
} from '@/theme';
import { useMovimientoReducido } from '@/shared/hooks/useMovimientoReducido';
import { AudioButton } from '@/shared/ui/AudioButton';
import { Icon } from '@/shared/ui/Icon';
import { Presionable } from '@/shared/ui/Presionable';
import type { Rect } from '@/shared/ui/fx/useDesfaseVentana';

export type OptionState = 'idle' | 'chosen' | 'correct' | 'wrong' | 'dimmed';

interface Props {
  label: string;
  state: OptionState;
  onPress: () => void;
  disabled?: boolean;
  index: number;
  /** Teléfono chico: opción de 52 dp en vez de 56, para que las cuatro quepan sin scroll. */
  compacta?: boolean;
  /** Al tocarla, mide dónde está en la ventana (para que salgan cubitos o vuele la palabra desde ella). */
  alMedir?: (rect: Rect) => void;
  /** La palabra ya salió de aquí (voló al hueco de la frase): el texto se va y queda el veredicto. */
  vaciada?: boolean;
  /**
   * Cómo suena la opción (Aventura: es la frase que el usuario va a decir). Con ruta, a su derecha va un botón para
   * oírla antes de elegirla; tocarlo no la elige.
   */
  audio?: string | null;
  /** El español de la opción, más chico y debajo (Aventura). */
  traduccion?: string;
}

/** Hueco fijo a la derecha para la marca de acierto o de fallo: así el texto no se reacomoda al aparecer. */
const HUECO_MARCA = 20;

/**
 * Opción de respuesta.
 *
 * Entra escalonada por índice, así el ojo baja en orden. El veredicto se da EN la
 * opción, sin velo encima: la correcta se enciende en verde con una marca de
 * palomita y un pulso; la que elegiste mal se sacude en rojo con una equis
 * (movimiento y símbolo, no solo color) mientras la correcta se enciende al
 * mismo tiempo; las demás bajan a 0.45.
 */
export function OptionButton({
  label,
  state,
  onPress,
  disabled,
  index,
  compacta = false,
  alMedir,
  vaciada = false,
  audio = null,
  traduccion,
}: Props) {
  const enter = useSharedValue(0);
  const veredicto = useSharedValue(0);
  const marca = useSharedValue(0);
  const reducido = useMovimientoReducido();
  const raiz = useRef<View>(null);
  const conVeredicto = state === 'correct' || state === 'wrong';

  useEffect(() => {
    enter.set(reducido
      ? withTiming(1, { duration: 0 })
      : withDelay(
          index * 30,
          withTiming(1, {
            duration: motionDuration.base,
            easing: motionEasing.entrar,
          })
        ));
  }, [enter, reducido, index]);

  useEffect(() => {
    if (!conVeredicto) {
      veredicto.set(0);
      marca.set(0);
      return;
    }
    veredicto.set(reducido ? 1 : withTiming(1, { duration: motionDuration.base, easing: motionEasing.entrar }));
    marca.set(reducido ? 1 : withSpring(1, motionSpring.rebote));
  }, [conVeredicto, reducido, veredicto, marca]);

  const anim = useAnimatedStyle(() => ({
    opacity: enter.get(),
    transform: [{ translateY: (1 - enter.get()) * 12 }],
  }));
  const luz = useAnimatedStyle(() => ({ opacity: veredicto.get() }));
  const simbolo = useAnimatedStyle(() => ({
    opacity: veredicto.get(),
    transform: [{ scale: 0.4 + 0.6 * marca.get() }],
  }));

  const alTocar = () => {
    raiz.current?.measureInWindow((x, y, width, height) => alMedir?.({ x, y, width, height }));
    onPress();
  };

  const leida = traduccion ? `${label}. ${traduccion}` : label;
  const etiqueta =
    state === 'correct' ? `${leida}. Correcta` : state === 'wrong' ? `${leida}. No era esta` : leida;

  const boton = (
    <Presionable
      onPress={alTocar}
      disabled={disabled}
      // Para las pruebas de humo (e2e/): no se ve ni lo anuncia el lector.
      testID={`opcion-${index}`}
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      accessibilityState={{ disabled, selected: state === 'chosen' || state === 'wrong' }}
      resultado={state === 'correct' ? 'acierto' : state === 'wrong' ? 'fallo' : null}
      style={{ zIndex: 10 - index }}
    >
      <Animated.View
        ref={raiz}
        collapsable={false}
        style={[styles.contenedor, state === 'dimmed' && styles.atenuada, anim]}
      >
        <View
          style={[
            styles.base,
            compacta && styles.baseCompacta,
            state === 'chosen' && styles.elegida,
          ]}
        >
          {conVeredicto ? (
            <Animated.View
              style={[
                StyleSheet.absoluteFill,
                state === 'correct' ? styles.veredictoOk : styles.veredictoMal,
                luz,
              ]}
              pointerEvents="none"
            />
          ) : null}
          <Text
            style={[
              styles.label,
              conVeredicto && (state === 'correct' ? styles.textoOk : styles.textoMal),
              state === 'dimmed' && styles.textoAtenuado,
              vaciada && styles.vaciada,
            ]}
          >
            {label}
          </Text>
          {traduccion ? <Text style={styles.traduccion}>{traduccion}</Text> : null}
          <Animated.View style={[styles.marca, simbolo]} pointerEvents="none">
            {state === 'correct' ? <Icon name="check" size="md" color={color.correct} /> : null}
            {state === 'wrong' ? <Icon name="close" size="md" color={color.wrong} /> : null}
          </Animated.View>
        </View>
      </Animated.View>
    </Presionable>
  );
  if (!audio) return boton;
  return (
    <View style={[styles.conAudio, { zIndex: 10 - index }]}>
      <View style={styles.flexible}>{boton}</View>
      <AudioButton path={audio} size="sm" descripcion={`Escuchar cómo se dice: ${label}`} />
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: { borderRadius: radius.md },
  atenuada: { opacity: 0.45 },
  conAudio: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  flexible: { flex: 1 },
  base: {
    minHeight: layout.tapMin + 8,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.border,
    overflow: 'hidden',
    backgroundColor: color.cardVidrio,
    paddingLeft: space.lg,
    paddingRight: space.lg + HUECO_MARCA,
    paddingVertical: space.md,
    justifyContent: 'center',
  },
  baseCompacta: { minHeight: layout.tapMin + 4, paddingVertical: space.sm },
  elegida: { backgroundColor: color.surfaceHigh, borderColor: color.accent },
  veredictoOk: { backgroundColor: color.correctFondo, borderRadius: radius.md, borderWidth: 2, borderColor: color.correct },
  veredictoMal: { backgroundColor: color.wrongFondo, borderRadius: radius.md, borderWidth: 2, borderColor: color.wrong },
  label: {
    fontFamily: font.family.bodyStrong,
    fontSize: font.size.fila,
    lineHeight: font.size.fila * 1.4,
    color: color.text,
  },
  traduccion: { fontFamily: font.family.body, fontSize: font.size.sm, lineHeight: font.size.sm * 1.4, color: color.textMuted },
  textoOk: { color: color.correctDeep },
  textoMal: { color: color.wrongDeep },
  textoAtenuado: { color: color.textMuted },
  vaciada: { opacity: 0 },
  marca: {
    position: 'absolute',
    right: space.md,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
  },
});
