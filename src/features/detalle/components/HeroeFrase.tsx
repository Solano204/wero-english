import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';
import { AudioButton } from '@/shared/ui/AudioButton';
import { Badge } from '@/shared/ui/Badge';
import { Card } from '@/shared/ui/Card';
import { Credito } from '@/shared/ui/Credito';
import { MarcoImagen } from '@/shared/ui/MarcoImagen';
import { FraseKaraoke } from '@/shared/ui/fx/FraseKaraoke';
import { useVozEnVivo } from '@/shared/ui/fx/useVozEnVivo';
import { useHayMedio } from '@/shared/hooks/useHayMedio';
import { esComunidad } from '@/domain/comunidad';
import { analizar } from '@/domain/marcas';
import { marcasDe } from '@/services/marcas';
import { color, font, space } from '@/theme';
import type { Entry } from '@/types';
import { NotaPlegable } from './NotaPlegable';

/** Lado de la ilustración: cuadrada, como el arte, y baja, para que la frase quede a la vista sin bajar. */
export const LADO_IMAGEN = 168;

interface Props {
  entry: Entry;
  scrollY: SharedValue<number>;
}

/**
 * La tarjeta principal de Detalle: ilustración (si la hay), la frase con karaoke, IPA, traducción y los tres audios:
 * normal, lento y en español. Con «Palabras fuertes» arriba si aplica.
 */
export function HeroeFrase({ entry, scrollY }: Props) {
  const vozEn = useVozEnVivo(entry.audio_en);
  const hayImagen = useHayMedio(entry.imagen);
  const hablado = entry.phrase_tts || entry.phrase;
  const { palabras } = analizar(entry.phrase, hablado, marcasDe(entry.audio_en), vozEn.duracion);

  return (
    <Card>
      {/* Una de la comunidad sin imagen lleva la ilustración de Wero. */}
      {(entry.imagen && hayImagen) || esComunidad(entry.id) ? (
        <MarcoImagen path={entry.imagen} mundo={entry.mundo} ancho={LADO_IMAGEN} alto={LADO_IMAGEN} scrollY={scrollY} zoomEntrada style={styles.imagen} />
      ) : null}
      {entry.vulgaridad > 0 ? <Badge label="Muy coloquial" tone="warn" /> : null}

      <View style={styles.textos}>
        <FraseKaraoke palabras={palabras} voz={vozEn} tamano="lg" alinear="inicio" />
        {entry.ipa ? <Text style={styles.ipa}>{entry.ipa}</Text> : null}
        <Text style={styles.traduccion}>{entry.spanish_main}</Text>
        <Credito usuario={entry.credito} />
      </View>

      <View style={styles.audios}>
        <AudioButton path={entry.audio_en} label="Escuchar" />
        <AudioButton path={entry.audio_en} slow label="Lento" />
        {entry.audio_es ? <AudioButton path={entry.audio_es} label="Español" /> : null}
      </View>

      {entry.ipa_note ? <NotaPlegable titulo="Cómo se pronuncia" nota={entry.ipa_note} /> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  imagen: { alignSelf: 'center' },
  textos: { gap: space.sm },
  ipa: { fontFamily: font.family.ipa, fontSize: font.size.fila, letterSpacing: 0.3, color: color.textMuted },
  traduccion: { fontFamily: font.family.body, fontSize: font.size.lg, lineHeight: font.size.lg * 1.4, color: color.text },
  audios: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm },
});
