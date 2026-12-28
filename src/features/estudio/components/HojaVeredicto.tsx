import React, { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { BotonNota } from '@/shared/ui/BotonNota';
import { Button } from '@/shared/ui/Button';
import { Icon } from '@/shared/ui/Icon';
import { IconButton } from '@/shared/ui/IconButton';
import * as audio from '@/services/audio';
import { aparecerSubiendo, color, font, radius, space } from '@/theme';
import { useMovimientoReducido } from '@/shared/hooks/useMovimientoReducido';
import { useEnMazo } from '@/features/estudio/hooks/useEnMazo';
import { ACIERTO, elegirFrase } from '@/domain/frases';
import { BotonesFrase } from '@/features/estudio/components/BotonesFrase';
import type { Entry } from '@/types';
import type { OrigenNota } from '@/types/notas';

/** Lo más alto que llega la explicación; de ahí en adelante se desliza por dentro y las opciones no se aplastan. */
const ALTO_MAXIMO_TEXTO = 232;

interface PropsExplicacion {
  correct: boolean;
  /** De aquí salen la frase en inglés, su traducción, su explicación y sus audios. */
  entry: Entry;
  /** Cuándo no usarla. */
  nota?: string | null;
  /** Cuándo vuelve la tarjeta: «Vuelve en esta sesión», «La vuelves a ver mañana»… */
  repaso?: string;
  /** Reemplaza la frase en inglés (la frase con lo que faltó y lo que sobró marcado en un dictado). */
  frase?: ReactNode;
  onDetail: () => void;
}

interface Props {
  /** Un salto ya está en curso en la sesión: comparte el candado con "Saltar". */
  avanzando?: boolean;
  onContinue: () => void;
  entryId: number;
  /** La frase de la tarjeta, para guardarle una nota. Sale aquí y no en la tarjeta: la hoja de nota enseña la respuesta. */
  origen: OrigenNota;
}

/**
 * El veredicto de una tarjeta, justo debajo de las opciones y sin taparlas: en verde si le atinaste o en rojo suave si
 * no. Siempre lleva la frase en inglés, su traducción y cómo suenan las dos, y luego la explicación. Nunca dice
 * «incorrecto»: dice «Era esta».
 */
export function Explicacion({ correct, entry, nota, repaso, frase, onDetail }: PropsExplicacion) {
  const reducido = useMovimientoReducido();
  // Una felicitación distinta cada vez (frases.ts): la oye el lector de pantalla; en pantalla manda «Eso es».
  const [felicitacion] = useState(() => (correct ? elegirFrase(ACIERTO) : 'Era esta'));

  const tinta = correct ? styles.textoOk : styles.textoMal;
  return (
    <Animated.View entering={reducido ? undefined : aparecerSubiendo()} style={[styles.caja, correct ? styles.ok : styles.mal]}>
      <Icon name="hint" size="md" color={correct ? color.correct : color.wrong} />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.textos} showsVerticalScrollIndicator={false}>
        <View
          style={styles.textos}
          accessible
          accessibilityLiveRegion="polite"
          accessibilityLabel={[felicitacion, entry.phrase, entry.spanish_main, repaso].filter(Boolean).join('. ')}
        >
          <View style={styles.cabeza}>
            <Text style={[styles.veredicto, tinta]}>{correct ? 'Eso es' : 'Era esta'}</Text>
            {repaso ? <Text style={[styles.repaso, tinta]}>{repaso}</Text> : null}
          </View>
          {frase ?? <Text style={[styles.respuesta, tinta]}>{entry.phrase}</Text>}
          <Text style={[styles.traduccion, tinta]}>{entry.spanish_main}</Text>
        </View>
        <BotonesFrase entry={entry} conEspanol />
        {entry.note ? <Text style={[styles.texto, tinta]}>{entry.note}</Text> : null}
        {nota ? <Text style={[styles.texto, tinta]}>{nota}</Text> : null}
        <Button label="Ver detalle" variant="ghost" size="sm" onPress={onDetail} style={styles.detalle} />
      </ScrollView>
    </Animated.View>
  );
}

/** Abajo, fijos, ya contestada la tarjeta: la nota, Mi mazo y «Siguiente». */
export function HojaVeredicto({ avanzando = false, onContinue, entryId, origen }: Props) {
  const reducido = useMovimientoReducido();
  const { enMazo, alternar } = useEnMazo(entryId);
  const [esperando, setEsperando] = useState(false);

  const continuar = async () => {
    if (esperando || avanzando) return;
    setEsperando(true);
    // Espera a que termine el audio antes de pasar: tocar tres veces seguido
    // dejaba tres audios encimados y se oía el primero viendo la cuarta frase.
    await audio.waitUntilDone();
    setEsperando(false);
    onContinue();
  };

  return (
    <Animated.View entering={reducido ? undefined : aparecerSubiendo()} style={styles.acciones}>
      <BotonNota origen={origen} tono="claro" tamano="lg" />
      <IconButton
        icono={enMazo ? 'star-filled' : 'star'}
        etiqueta={enMazo ? 'Guardada en Mi mazo. Toca para quitarla' : 'Guardar en Mi mazo'}
        tamano="lg"
        tono={enMazo ? 'suave' : 'claro'}
        onPress={alternar}
      />
      <Button label="Siguiente" size="lg" loading={esperando} disabled={esperando || avanzando} onPress={() => void continuar()} style={styles.siguiente} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // En un teléfono chico primero se acortan las opciones; solo si ya no pueden más, la explicación.
  caja: { flexShrink: 0.1, flexDirection: 'row', alignItems: 'flex-start', gap: space.sm, borderRadius: radius.md, padding: space.md },
  ok: { backgroundColor: color.correctFondo },
  mal: { backgroundColor: color.wrongFondo },
  textoOk: { color: color.correctDeep },
  textoMal: { color: color.wrongDeep },
  scroll: { flex: 1, alignSelf: 'stretch', maxHeight: ALTO_MAXIMO_TEXTO },
  textos: { gap: space.xs },
  cabeza: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.sm },
  veredicto: { fontFamily: font.family.heading, fontSize: font.size.fila },
  repaso: { flexShrink: 1, fontFamily: font.family.body, fontSize: font.size.xs, textAlign: 'right' },
  respuesta: { fontFamily: font.family.heading, fontSize: font.size.lg, lineHeight: font.size.lg * 1.3 },
  traduccion: { fontFamily: font.family.bodyStrong, fontSize: font.size.md, lineHeight: font.size.md * 1.4 },
  texto: { fontFamily: font.family.body, fontSize: font.size.nota, lineHeight: font.size.nota * 1.45 },
  detalle: { alignSelf: 'flex-start', paddingHorizontal: 0 },
  acciones: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg, paddingBottom: space.md },
  siguiente: { flex: 1 },
});
