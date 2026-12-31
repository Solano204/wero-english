import React, { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Icon, Presionable } from '@/shared/ui';
import { useHaySonido } from '@/shared/hooks/useHaySonido';
import { useAudioSonando } from '@/features/gramatica/hooks/useAudioSonando';
import * as audio from '@/services/audio';
import * as haptics from '@/services/haptics';
import { color, font, layout, radius, space } from '@/theme';
import type { GramaticaPersona } from '@/types';

/** Todas las personas escritas; cada forma (completa y contraída) es su propio botón de audio. */
export function TablaPersonas({ personas }: { personas: readonly GramaticaPersona[] }) {
  const { sonando, callar } = useAudioSonando();
  return (
    <View style={styles.tabla}>
      {personas.map((p) => (
        <React.Fragment key={p.formas[0]?.audio}>
          {p.grupo ? <Text style={styles.grupo}>{p.grupo}</Text> : null}
          <View style={styles.persona}>
            {p.formas.map((f) => (
              <BotonForma key={f.audio} texto={f.texto} ruta={f.audio} suena={sonando === f.audio} callar={callar} />
            ))}
          </View>
        </React.Fragment>
      ))}
    </View>
  );
}

interface BotonFormaProps {
  texto: string;
  ruta: string;
  suena: boolean;
  callar: () => void;
}

/** Un toque lo oye; otro, mientras suena, lo pausa; el siguiente lo repite desde el inicio. */
const BotonForma = memo(function BotonForma({ texto, ruta, suena, callar }: BotonFormaProps) {
  const hay = useHaySonido(ruta);
  const onPress = () => {
    haptics.tapLight();
    if (suena) callar();
    else void audio.play(ruta);
  };
  return (
    <Presionable
      onPress={onPress}
      disabled={!hay}
      accessibilityRole="button"
      accessibilityLabel={`${suena ? 'Pausar' : 'Escuchar'}: ${texto}`}
      accessibilityState={{ disabled: !hay }}
      accessibilityHint={hay ? undefined : 'Sin descargar: necesita internet'}
      style={[styles.toque, !hay && styles.apagado]}
    >
      <View style={[styles.boton, suena && styles.sonando]}>
        <Icon name={suena ? 'pause' : 'play'} size="sm" color={color.accentDeep} />
        <Text style={styles.texto}>{texto}</Text>
      </View>
    </Presionable>
  );
});

const styles = StyleSheet.create({
  tabla: { marginTop: space.md },
  grupo: { fontFamily: font.family.bodyStrong, fontSize: font.size.sm, color: color.textMuted, marginTop: space.md },
  persona: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.sm },
  toque: { minHeight: layout.tapMin, justifyContent: 'center', maxWidth: '100%' },
  apagado: { opacity: 0.4 },
  boton: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: layout.chip,
    gap: space.xs,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.cardVidrio,
  },
  sonando: { backgroundColor: color.accentSoft, borderColor: color.accent },
  texto: { flexShrink: 1, color: color.text, fontSize: font.size.md, fontFamily: font.family.bodyStrong },
});
