import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AudioButton } from '@/shared/ui/AudioButton';
import { Card } from '@/shared/ui';
import { Hueso } from '@/shared/ui/esqueleto';
import { ChipPalabra } from '@/features/sonidos/components/ChipPalabra';
import { color, font, layout, radius, space } from '@/theme';
import type { Entry } from '@/types';
import { origenReduccion } from '@/features/sonidos/logic/origenReduccion';

/** Una reducción: cómo se dice, de dónde viene, su IPA y ejemplos que se tocan para oírlos. */
export function TarjetaReduccion({ entry }: { entry: Entry }) {
  const { verbo, texto } = origenReduccion(entry);
  return (
    <Card style={styles.tarjeta}>
      <View style={styles.cabeza}>
        <View style={styles.textos}>
          <Text style={styles.titulo}>{entry.phrase_tts}</Text>
          <Text style={styles.origen}>
            {verbo ? `${verbo} ` : ''}
            <Text style={styles.fuerte}>{texto}</Text>
            {entry.ipa ? <Text style={styles.ipa}>{` · ${entry.ipa}`}</Text> : null}
          </Text>
        </View>
        <AudioButton path={entry.audio_en} descripcion={`Escuchar ${entry.phrase_tts}`} />
      </View>
      {entry.note ? <Text style={styles.nota}>{entry.note}</Text> : null}
      {entry.palabras_practica.length > 0 ? (
        <View style={styles.ejemplos}>
          {entry.palabras_practica.map((p) => (
            <ChipPalabra key={p.palabra} palabra={p.palabra} ruta={p.audio} />
          ))}
        </View>
      ) : null}
    </Card>
  );
}

/** La forma de la tarjeta mientras carga. */
export function HuesoReduccion() {
  return (
    <Card style={styles.tarjeta}>
      <View style={styles.cabeza}>
        <View style={styles.textos}>
          <Hueso width="40%" height={font.size.xl} />
          <Hueso width="70%" height={font.size.nota} />
        </View>
        <Hueso width={40} height={40} radius={radius.pill} />
      </View>
      <View style={styles.ejemplos}>
        <Hueso width={112} height={layout.chip} radius={radius.pill} />
        <Hueso width={96} height={layout.chip} radius={radius.pill} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  tarjeta: { gap: space.sm },
  cabeza: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  textos: { flex: 1, gap: space.xs },
  titulo: { fontFamily: font.family.heading, fontSize: font.size.xl, color: color.text },
  origen: { fontFamily: font.family.body, fontSize: font.size.nota, lineHeight: font.size.nota * 1.45, color: color.textMuted },
  fuerte: { fontFamily: font.family.bodyStrong, color: color.text },
  // Charis SIL solo trae Regular: se compensa con tamaño, no con peso.
  ipa: { fontFamily: font.family.ipa },
  nota: { fontFamily: font.family.body, fontSize: font.size.nota, lineHeight: font.size.nota * 1.45, color: color.textMuted },
  ejemplos: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.sm },
});
