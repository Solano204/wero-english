import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import * as audio from '@/services/audio';
import { Icon, Presionable } from '@/shared/ui';
import { useHaySonido } from '@/shared/hooks/useHaySonido';
import { color, font, layout, radius, space } from '@/theme';

/** Una palabra que se toca y suena: con su grabación o con la voz del teléfono. Sin ninguna se lee, pero no se ofrece como botón. */
export function ChipPalabra({ palabra, ruta }: { palabra: string; ruta: string }) {
  const hay = useHaySonido(ruta);
  return (
    <Presionable
      onPress={() => void audio.play(ruta)}
      disabled={!hay}
      accessibilityRole="button"
      accessibilityLabel={`Escuchar ${palabra}`}
      accessibilityState={{ disabled: !hay }}
      style={styles.toque}
    >
      <View style={styles.pildora}>
        {hay ? <Icon name="play" size="sm" color={color.accentDeep} /> : null}
        <Text style={styles.pildoraTexto}>{palabra}</Text>
      </View>
    </Presionable>
  );
}

const styles = StyleSheet.create({
  toque: { minHeight: layout.tapMin, justifyContent: 'center' },
  pildora: {
    minHeight: layout.chip,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    backgroundColor: color.accentSoft,
  },
  pildoraTexto: { flexShrink: 1, fontFamily: font.family.bodyStrong, fontSize: font.size.sm, color: color.accentDeep },
});
