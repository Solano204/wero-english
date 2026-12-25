import React, { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Card, Icon } from '@/shared/ui';
import type { AvanceClip } from '@/data/repos/vistos';
import { duracionClip, type Clip } from '@/domain/clips';
import { color, font, radius, space } from '@/theme';

interface Props {
  clip: Clip;
  /** En un grupo mezclado, el renglón dice de qué película es. */
  conPelicula: boolean;
  /** YouTube no dejó ver su video la última vez. */
  caido: boolean;
  /** Hasta dónde se vio; sin él, nunca se ha abierto. */
  avance?: AvanceClip;
  onAbrir: (clipId: string) => void;
}

export const FilaClip = memo(function FilaClip({ clip, conPelicula, caido, avance, onAbrir }: Props) {
  const estado = caido ? 'No disponible' : avance?.visto ? 'Visto' : avance ? `Viendo · línea ${avance.linea} de ${clip.lineas.length}` : null;
  const lectura = [clip.titulo, conPelicula ? clip.pelicula : null, duracionClip(clip), estado].filter(Boolean).join('. ');

  return (
    <Card compacta style={styles.fila} onPress={() => onAbrir(clip.id)} accessibilityLabel={lectura}>
      <View style={styles.video}>
        <Icon name={caido ? 'warning' : 'play'} size="md" color={color.onContraste} />
        <Text style={styles.duracion}>{duracionClip(clip)}</Text>
      </View>
      <View style={styles.textos}>
        <Text style={styles.titulo} accessibilityLanguage="en-US">
          {clip.titulo}
        </Text>
        {conPelicula && clip.pelicula ? <Text style={styles.detalle}>{clip.pelicula}</Text> : null}
        {estado ? <Text style={[styles.estado, avance?.visto && !caido && styles.visto, caido && styles.caido]}>{estado}</Text> : null}
      </View>
    </Card>
  );
});

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginBottom: space.sm },
  video: {
    width: 104,
    height: 64,
    borderRadius: radius.sm,
    backgroundColor: color.contraste,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs,
  },
  duracion: { fontFamily: font.family.bodyStrong, fontSize: font.size.mini, color: color.onContraste },
  textos: { flex: 1, gap: space.xs },
  titulo: { fontFamily: font.family.heading, fontSize: font.size.fila, lineHeight: font.size.fila * 1.35, color: color.text },
  detalle: { fontFamily: font.family.body, fontSize: font.size.sm, color: color.textMuted },
  estado: { fontFamily: font.family.bodyStrong, fontSize: font.size.xs, color: color.accent },
  visto: { color: color.correct },
  caido: { color: color.textMuted },
});
