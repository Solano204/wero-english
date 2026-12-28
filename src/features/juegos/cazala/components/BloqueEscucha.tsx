import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import * as player from '@/services/audio';
import { Button, Card } from '@/shared/ui';
import { useHaySonido } from '@/shared/hooks/useHaySonido';
import { AudioButton } from '@/shared/ui/AudioButton';
import { OndaVoz } from '@/shared/ui/fx/OndaVoz';
import { type VozEnVivo } from '@/shared/ui/fx/useVozEnVivo';
import { color, font, motionDuration, motionEasing, space } from '@/theme';
import { useMovimientoReducido } from '@/shared/hooks/useMovimientoReducido';

const ALTO_ONDA = 32;
const GROSOR_MARCA = 2;

/** Las reducciones que van sonando al revisar: la posición del audio y el segundo en que suena cada una. */
export interface Caceria {
  pos: SharedValue<number>;
  tiempos: number[];
}

/** Un marcador vertical en el centro de la onda, el «ahora» de la señal, cada vez que suena una reducción. */
function MarcaCaza({ caceria }: { caceria: Caceria }) {
  const reducido = useMovimientoReducido();
  const destello = useSharedValue(0);
  const { pos, tiempos } = caceria;

  useAnimatedReaction(
    () => (reducido ? 0 : tiempos.reduce((n, t) => n + (pos.get() >= t ? 1 : 0), 0)),
    (cuenta, antes) => {
      if (antes !== null && cuenta > antes) {
        destello.set(withSequence(
          withTiming(1, { duration: motionDuration.rapido, easing: motionEasing.entrar }),
          withTiming(0, { duration: motionDuration.base, easing: motionEasing.salir })
        ));
      }
    },
    [pos, tiempos, reducido]
  );

  const estilo = useAnimatedStyle(() => ({ opacity: destello.get(), transform: [{ scaleY: 0.6 + 0.4 * destello.get() }] }));
  if (reducido) return null;
  return <Animated.View pointerEvents="none" style={[styles.marca, estilo]} />;
}

interface Props {
  audio: string;
  audioLento: string;
  voz: VozEnVivo;
  vozLenta: VozEnVivo;
  /** La energía de la voz natural y la de la lenta (`analizar().envolvente`). */
  envolvente: number[];
  envolventeLenta: number[];
  /** Al revisar la instrucción se apaga, pero guarda su lugar: si se quitara, los botones y las opciones subirían. */
  conInstruccion: boolean;
  /** Solo al revisar: la onda marca el instante en que suena cada reducción correcta. */
  caceria: Caceria | null;
}

/**
 * La tarjeta de audio de Cázala: la instrucción, un botón grande de Escuchar (que pasa a «Otra vez»), Lento y la onda
 * de la frase, que sube con la voz que suena (la natural o la lenta) y se aplana al terminar.
 */
export function BloqueEscucha({
  audio,
  audioLento,
  voz,
  vozLenta,
  envolvente,
  envolventeLenta,
  conInstruccion,
  caceria,
}: Props) {
  const hay = useHaySonido(audio);
  // La frase que ya se oyó: la ronda siguiente trae otra y el botón vuelve a decir «Escuchar».
  const [oida, setOida] = useState<string | null>(null);
  const escuchar = () => {
    setOida(audio);
    void player.play(audio);
  };
  const estiloInstruccion = useAnimatedStyle(() => ({
    opacity: withTiming(conInstruccion ? 1 : 0, { duration: motionDuration.rapido, easing: motionEasing.salir }),
  }));
  const lenta = vozLenta.sonando;
  const onda = (
    <View
      style={styles.onda}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
    >
      <OndaVoz voz={lenta ? vozLenta : voz} envolvente={lenta ? envolventeLenta : envolvente} alto={ALTO_ONDA} />
      {caceria ? <MarcaCaza caceria={caceria} /> : null}
    </View>
  );

  return (
    <Card compacta>
      <Animated.Text
        style={[styles.instruccion, estiloInstruccion]}
        importantForAccessibility={conInstruccion ? 'auto' : 'no-hide-descendants'}
        accessibilityElementsHidden={!conInstruccion}
      >
        Escucha y marca las 3 reducciones que oíste
      </Animated.Text>
      <View style={styles.fila}>
        <Button
          label={!hay ? 'Escuchar · sin descargar' : oida === audio ? 'Otra vez' : 'Escuchar'}
          icon="play"
          variant="dark"
          disabled={!hay}
          onPress={escuchar}
          style={styles.escuchar}
        />
        <AudioButton path={audioLento} size="md" slow label="Lento" />
      </View>
      {onda}
    </Card>
  );
}

const styles = StyleSheet.create({
  instruccion: {
    fontFamily: font.family.heading,
    fontSize: font.size.lg,
    lineHeight: font.size.lg * 1.35,
    color: color.text,
  },
  fila: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  onda: { height: ALTO_ONDA, alignSelf: 'stretch' },
  escuchar: { flex: 1 },
  marca: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: '50%',
    marginLeft: -GROSOR_MARCA / 2,
    width: GROSOR_MARCA,
    borderRadius: GROSOR_MARCA / 2,
    backgroundColor: color.accent50,
  },
});
