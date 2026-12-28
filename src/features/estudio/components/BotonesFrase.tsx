import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AudioButton } from '@/shared/ui/AudioButton';
import { space } from '@/theme';
import type { Entry } from '@/types';

interface Props {
  entry: Entry;
  /** Cuando el audio ya sonó solo (Escuchar y Dictado), el primer botón dice «Otra vez». */
  yaSono?: boolean;
  /** También la traducción en voz alta (ya contestada la tarjeta). */
  conEspanol?: boolean;
  /** Antes de sonar: donde el audio da la respuesta, cuenta como pista. */
  alPedir?: () => void;
}

/** Oír la frase de la tarjeta: normal, lento y, ya contestada, en español. Los mismos botones en los seis ejercicios. */
export function BotonesFrase({ entry, yaSono = false, conEspanol = false, alPedir }: Props) {
  return (
    <View style={styles.fila}>
      <AudioButton path={entry.audio_en} label={yaSono ? 'Otra vez' : 'Escuchar'} onBeforePlay={alPedir} />
      <AudioButton path={entry.audio_en} slow label={yaSono ? 'Más lento' : 'Lento'} onBeforePlay={alPedir} />
      {conEspanol ? <AudioButton path={entry.audio_es} label="Español" /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.sm },
});
