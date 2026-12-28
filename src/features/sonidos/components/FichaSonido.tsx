import React, { useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import * as audio from '@/services/audio';
import { Button, Card } from '@/shared/ui';
import { ChipPalabra } from '@/features/sonidos/components/ChipPalabra';
import { useHaySonido } from '@/shared/hooks/useHaySonido';
import type { Rect } from '@/shared/ui/fx/useDesfaseVentana';
import { sinBarras } from '@/domain/vocales';
import { color, font, radius, space } from '@/theme';
import type { Fonema } from '@/types';

/** El tamaño del símbolo en la ficha: el viaje hacia la página parte de aquí. */
export const SIMBOLO_FICHA = font.size.xxl;
const LADO_FICHA = 64;
const EJEMPLOS = 4;

interface Props {
  fonema: Fonema;
  /** Abre la página completa; `rect` es donde está el símbolo en la ventana. */
  onAbrir: (rect: Rect) => void;
}

/** El sonido elegido en la cuadrícula: su símbolo, cómo se hace, en qué palabras está y el paso a su página. */
export function FichaSonido({ fonema, onAbrir }: Props) {
  const caja = useRef<View>(null);
  // Sin sonido aislado todavía, se oye en su primera palabra de ejemplo.
  const ruta = fonema.audio_manual ? (fonema.ejemplos[0]?.audio ?? null) : fonema.audio;
  const hay = useHaySonido(ruta);
  const abrir = () => caja.current?.measureInWindow((x, y, width, height) => onAbrir({ x, y, width, height }));

  return (
    <Card style={styles.tarjeta}>
      <View style={styles.cabeza}>
        <View ref={caja} collapsable={false} style={styles.ficha}>
          <Text style={styles.simbolo}>{sinBarras(fonema.ipa)}</Text>
        </View>
        <View style={styles.textos}>
          <Text style={styles.nombre}>{fonema.nombre}</Text>
          <Text style={styles.como} numberOfLines={3}>
            {fonema.existe_en_espanol ? '' : 'No existe en español. '}
            {fonema.como_producirlo}
          </Text>
        </View>
      </View>
      <View style={styles.palabras}>
        {fonema.ejemplos.slice(0, EJEMPLOS).map((e) => (
          <ChipPalabra key={e.palabra} palabra={e.palabra} ruta={e.audio} />
        ))}
      </View>
      <View style={styles.botones}>
        {hay ? (
          <Button label="Escuchar" icon="volume" variant="secondary" onPress={() => void audio.play(ruta)} style={styles.boton} />
        ) : null}
        <Button label="Practicar" icon="microphone" onPress={abrir} accessibilityHint="Abre la página completa de este sonido" style={styles.boton} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  tarjeta: { gap: space.md },
  cabeza: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  ficha: {
    width: LADO_FICHA,
    height: LADO_FICHA,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.accentSoft,
  },
  // Charis SIL solo trae Regular: se compensa con tamaño, no con peso.
  simbolo: { fontFamily: font.family.ipa, fontSize: SIMBOLO_FICHA, color: color.accentDeep },
  textos: { flex: 1, gap: space.xs },
  nombre: { fontFamily: font.family.heading, fontSize: font.size.lg, color: color.text },
  como: { fontFamily: font.family.body, fontSize: font.size.sm, lineHeight: font.size.sm * 1.4, color: color.textMuted },
  palabras: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  botones: { flexDirection: 'row', gap: space.sm },
  boton: { flex: 1 },
});
