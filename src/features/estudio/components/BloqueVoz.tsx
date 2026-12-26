import React, { type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AudioButton } from '@/shared/ui/AudioButton';
import { FraseKaraoke } from '@/shared/ui/fx/FraseKaraoke';
import { OndaVoz } from '@/shared/ui/fx/OndaVoz';
import { useVozEnVivo } from '@/shared/ui/fx/useVozEnVivo';
import { esLarga } from '@/domain/exercise';
import { analizar } from '@/domain/marcas';
import { marcasDe } from '@/services/marcas';
import { color, font, space } from '@/theme';
import type { Entry } from '@/types';
import { FilaImagen } from './FilaImagen';
import { PistaEspanol } from './PistaEspanol';

const ALTO_ONDA = 72;

interface Props {
  entry: Entry;
  /**
   * frase: la frase con karaoke, su IPA y los botones de audio (Reconocer).
   * oido: sin texto, la onda junto a la imagen y «Otra vez» debajo (Escuchar y Dictado).
   * pista: el texto en español que se muestra y el botón para oírla en inglés (Construir).
   */
  variante: 'frase' | 'oido' | 'pista';
  pista?: string;
  dictado?: boolean;
  imagen: ReactNode;
}

/**
 * La voz de la tarjeta: junto a la imagen, la frase con karaoke, la pista o la onda; debajo, los botones de audio.
 * El audio lo disparan los botones y la tarjeta; esto solo mira cuándo suena.
 */
export function BloqueVoz({ entry, variante, pista = '', dictado = false, imagen }: Props) {
  const voz = useVozEnVivo(entry.audio_en);
  // Lo que se dice puede diferir de lo que se ve; los tiempos se calculan sobre lo dicho.
  const hablado = entry.phrase_tts || entry.phrase;
  const analisis = analizar(variante === 'frase' ? entry.phrase : hablado, hablado, marcasDe(entry.audio_en), voz.duracion);

  if (variante === 'oido') {
    return (
      <View style={styles.bloque}>
        <FilaImagen imagen={imagen}>
          <OndaVoz voz={voz} envolvente={analisis.envolvente} alto={ALTO_ONDA} />
        </FilaImagen>
        <View style={styles.botones}>
          <AudioButton path={entry.audio_en} label="Otra vez" />
          <AudioButton path={entry.audio_en} slow label="Más lento" />
        </View>
        {dictado ? <Text style={styles.ayuda}>No hay texto. Dale las veces que quieras.</Text> : null}
      </View>
    );
  }

  if (variante === 'pista') {
    return (
      <View style={styles.bloque}>
        <FilaImagen imagen={imagen}>
          <PistaEspanol texto={pista} />
        </FilaImagen>
        <View style={styles.botones}>
          <AudioButton path={entry.audio_en} label="Escuchar" />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.bloque}>
      <FilaImagen imagen={imagen}>
        <FraseKaraoke palabras={analisis.palabras} voz={voz} tamano={esLarga(entry.phrase) ? 'h3' : 'lg'} alinear="inicio" />
        {entry.ipa ? (
          <Text style={styles.ipa} numberOfLines={2}>
            {entry.ipa}
          </Text>
        ) : null}
      </FilaImagen>
      <View style={styles.botones}>
        <AudioButton path={entry.audio_en} label="Escuchar" />
        <AudioButton path={entry.audio_en} slow label="Lento" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bloque: { gap: space.sm },
  botones: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.sm },
  ayuda: { fontFamily: font.family.body, fontSize: font.size.sm, color: color.textMuted },
  ipa: { fontFamily: font.family.ipa, fontSize: font.size.nota, color: color.textMuted, letterSpacing: 0.3 },
});
