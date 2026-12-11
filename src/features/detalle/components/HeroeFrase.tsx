import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AudioButton } from '@/shared/ui/AudioButton';
import { Badge } from '@/shared/ui/Badge';
import { Card } from '@/shared/ui/Card';
import { FraseKaraoke } from '@/shared/ui/fx/FraseKaraoke';
import { OndaVoz } from '@/shared/ui/fx/OndaVoz';
import { useVozEnVivo } from '@/shared/ui/fx/useVozEnVivo';
import { analizar } from '@/domain/marcas';
import { marcasDe } from '@/services/marcas';
import { color, font, space } from '@/theme';
import type { Entry } from '@/types';
import { NotaPlegable } from './NotaPlegable';

const ALTO_ONDA = 36;

interface Props {
  entry: Entry;
}

/**
 * El héroe de Detalle: tarjeta de vidrio escarchado con la frase en display (karaoke),
 * IPA, traducción, aviso ámbar de «Palabras fuertes» si aplica, onda de voz y controles
 * de audio (normal, lento y español).
 */
export function HeroeFrase({ entry }: Props) {
  const vozEn = useVozEnVivo(entry.audio_en);
  const vozEs = useVozEnVivo(entry.audio_es);
  const hablado = entry.phrase_tts || entry.phrase;

  const en = analizar(entry.phrase, hablado, marcasDe(entry.audio_en), vozEn.duracion);
  const es = analizar(entry.spanish_main, entry.spanish_main, undefined, vozEs.duracion);

  const hablaEs = vozEs.sonando && !vozEn.sonando;

  return (
    <Card elevated style={styles.card}>
      {entry.vulgaridad > 0 ? (
        <View style={styles.topTag}>
          <Badge label="Palabras fuertes" tone="warn" small />
        </View>
      ) : null}

      <View style={styles.principal}>
        <View style={styles.textoCol}>
          <FraseKaraoke palabras={en.palabras} voz={vozEn} tamano="display" alinear="inicio" />
          {entry.ipa ? <Text style={styles.ipa}>{entry.ipa}</Text> : null}
          <Text style={styles.spanish}>{entry.spanish_main}</Text>
        </View>
        <AudioButton path={entry.audio_en} size="lg" descripcion="Escuchar frase en inglés" />
      </View>

      <OndaVoz
        voz={hablaEs ? vozEs : vozEn}
        envolvente={hablaEs ? es.envolvente : en.envolvente}
        alto={ALTO_ONDA}
        tono={hablaEs ? 'neutro' : 'senal'}
      />

      <View style={styles.acciones}>
        <AudioButton path={entry.audio_en} size="sm" slow label="Lento" />
        {entry.audio_es ? (
          <AudioButton path={entry.audio_es} size="sm" label="Español" descripcion="Escuchar traducción en español" />
        ) : null}
      </View>

      {entry.ipa_note ? <NotaPlegable titulo="Cómo se pronuncia" nota={entry.ipa_note} /> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  topTag: { flexDirection: 'row', justifyContent: 'flex-end' },
  principal: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: space.md,
  },
  textoCol: { flex: 1, gap: space.xs },
  ipa: {
    fontFamily: font.family.ipa,
    fontSize: font.size.md,
    color: color.textFaint,
    letterSpacing: 0.3,
  },
  spanish: {
    fontFamily: font.family.body,
    fontSize: font.size.xl,
    lineHeight: font.size.xl * 1.3,
    color: color.textMuted,
    marginTop: space.xs,
  },
  acciones: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space.sm,
  },
});
