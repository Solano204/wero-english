import React, { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Card, Icon } from '@/shared/ui';
import { duracionClip, type Clip } from '@/domain/clips';
import { color, font, space } from '@/theme';

interface Props {
  clip: Clip;
  /** En un grupo mezclado, el renglón dice de qué película es. */
  conPelicula: boolean;
  /** YouTube no dejó ver su video la última vez. */
  caido: boolean;
  onAbrir: (clipId: string) => void;
}

export const FilaClip = memo(function FilaClip({ clip, conPelicula, caido, onAbrir }: Props) {
  const detalle = [conPelicula ? clip.pelicula : null, duracionClip(clip), caido ? 'No disponible' : null].filter(Boolean).join(' · ');

  return (
    <Card enLista compacta style={styles.fila} onPress={() => onAbrir(clip.id)} accessibilityLabel={`${clip.titulo}. ${detalle}`}>
      <Icon name={caido ? 'warning' : 'play'} size="sm" color={caido ? color.textMuted : color.accent} />
      <View style={styles.textos}>
        <Text style={styles.titulo} accessibilityLanguage="en-US">
          {clip.titulo}
        </Text>
        <Text style={styles.detalle}>{detalle}</Text>
      </View>
    </Card>
  );
});

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginBottom: space.sm },
  textos: { flex: 1 },
  titulo: { fontFamily: font.family.bodyStrong, fontSize: font.size.md, color: color.text },
  detalle: { fontFamily: font.family.body, fontSize: font.size.sm, color: color.textMuted },
});
