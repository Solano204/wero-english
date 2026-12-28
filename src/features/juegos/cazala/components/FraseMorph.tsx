import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { aparecer, color, escalon, font, motionCaza, motionEasing, motionEscalon, radius, space } from '@/theme';
import { useMovimientoReducido } from '@/shared/hooks/useMovimientoReducido';

/** Cuánto sube la letra que se va y baja la que llega (dp). */
const DESPLAZA = 6;
const LINEA = font.size.md * 1.3;
const ESCALON = motionEscalon.ms;
const LETRA = motionCaza.letra;

/** Una reducción de la frase, con el segundo del audio en que suena. */
export interface ItemMorph {
  reducida: string;
  completa: string | null;
  suena: string | null;
  t: number;
}

interface LetraProps {
  letra: string;
  indice: number;
  total: number;
  progreso: SharedValue<number>;
  /** La letra nueva baja y llega; la vieja sube y se va. Cada una a su turno. */
  llega: boolean;
}

/** Un espacio suelto en su propio texto no mide nada: el que no se parte sí. */
const conEspacios = (texto: string) => texto.replaceAll(' ', '\u00A0');

function LetraMorph({ letra, indice, total, progreso, llega }: LetraProps) {
  const estilo = useAnimatedStyle(() => {
    const l = Math.min(1, Math.max(0, (progreso.get() * total - indice * ESCALON) / LETRA));
    return { opacity: llega ? l : 1 - l, transform: [{ translateY: llega ? (1 - l) * DESPLAZA : -l * DESPLAZA }] };
  });
  return <Animated.Text style={[styles.letra, estilo]}>{conEspacios(letra)}</Animated.Text>;
}

/** Cuántas letras del principio comparten las dos palabras. */
function letrasIguales(a: string, b: string): number {
  let k = 0;
  while (k < a.length && a[k] === b[k]) k++;
  return k;
}

interface ChipProps {
  item: ItemMorph;
  indice: number;
  /** La posición del audio (o la de su reloj sin voz): la transformación arranca al pasar por `item.t`. */
  pos: SharedValue<number>;
  /** Sin movimiento: aparece ya la forma completa, con un fundido. */
  estatico: boolean;
}

/** «chillin'» que se convierte en «chilling» letra por letra cuando el karaoke pasa por esa palabra. */
function ChipMorph({ item, indice, pos, estatico }: ChipProps) {
  const desde = item.reducida;
  const hasta = item.completa ?? item.reducida;
  const n = Math.max(desde.length, hasta.length);
  const total = LETRA + (n - 1) * ESCALON;
  const progreso = useSharedValue(0);
  const t = item.t;

  useAnimatedReaction(
    () => !estatico && pos.get() >= t,
    (ya, antes) => {
      if (ya && !antes) progreso.set(withTiming(1, { duration: total, easing: motionEasing.lineal }));
    },
    [pos, t, total, estatico]
  );

  const iguales = letrasIguales(desde, hasta);
  const letras = (palabra: string, llega: boolean) =>
    [...palabra.slice(iguales)].map((letra, k) => (
      <LetraMorph key={k} letra={letra} indice={iguales + k} total={total} progreso={progreso} llega={llega} />
    ));

  const etiqueta = `${desde}, forma completa: ${hasta}`;
  if (estatico) {
    return (
      <Animated.View entering={aparecer(escalon(indice))} style={styles.chip} accessible accessibilityLabel={etiqueta}>
        <Text style={styles.letra}>{hasta}</Text>
      </Animated.View>
    );
  }
  return (
    <View style={styles.chip} accessible accessibilityLabel={etiqueta}>
      {iguales > 0 ? <Text style={styles.letra}>{conEspacios(desde.slice(0, iguales))}</Text> : null}
      <View>
        <View style={styles.viejas}>{letras(desde, false)}</View>
        <View style={styles.nuevas}>{letras(hasta, true)}</View>
      </View>
    </View>
  );
}

/** Las de «suena» (little → «lirol») no se transforman: se ven tal cual y dicen cómo suenan. */
function ChipSuena({ item, indice }: { item: ItemMorph; indice: number }) {
  return (
    <Animated.View
      entering={aparecer(escalon(indice))}
      style={[styles.chip, styles.chipSuena]}
      accessible
      accessibilityLabel={`${item.reducida}, suena ${item.suena}`}
    >
      <Text style={styles.letra}>{item.reducida}</Text>
      <Text style={styles.suena}>{`suena «${item.suena}»`}</Text>
    </Animated.View>
  );
}

interface Props {
  /** Las reducciones que tienen algo que mostrar (forma completa o cómo suenan), en el orden en que suenan. */
  reducciones: ItemMorph[];
  pos: SharedValue<number>;
}

/**
 * La forma completa de cada reducción: un chip por reducción que se transforma en su forma completa, una tras otra,
 * cuando el karaoke pasa por ella. Las letras del principio que no cambian se quedan quietas. Con «reducir movimiento» no hay
 * transformación: aparece la forma completa con un fundido.
 */
export function FraseMorph({ reducciones, pos }: Props) {
  const estatico = useMovimientoReducido();
  if (reducciones.length === 0) return null;
  return (
    <View style={styles.fila}>
      {reducciones.map((r, i) =>
        r.completa ? (
          <ChipMorph key={r.reducida} item={r} indice={i} pos={pos} estatico={estatico} />
        ) : (
          <ChipSuena key={r.reducida} item={r} indice={i} />
        )
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.sm,
    paddingVertical: space.xs,
    borderRadius: radius.sm,
    backgroundColor: color.accentSoft,
  },
  chipSuena: { gap: space.sm },
  // Las viejas no ocupan alto: quedan encima de las nuevas, y el chip mide lo que la más ancha de las dos desde el principio.
  viejas: { flexDirection: 'row', alignItems: 'flex-start', height: 0 },
  nuevas: { flexDirection: 'row' },
  letra: { fontFamily: font.family.heading, fontSize: font.size.md, lineHeight: LINEA, color: color.text },
  suena: { fontFamily: font.family.body, fontSize: font.size.xs, color: color.textMuted },
});
