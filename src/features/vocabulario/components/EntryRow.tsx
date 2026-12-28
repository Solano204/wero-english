import React, { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { AudioButton } from '@/shared/ui/AudioButton';
import { Badge, Presionable, RiskBadge } from '@/shared/ui';
import { aparecerSubiendo, color, escalon, font, motionEscalon, space } from '@/theme';
import { Credito } from '@/shared/ui/Credito';
import type { Entry } from '@/types';

interface Props {
  entry: Entry;
  onPress: (entry: Entry) => void;
  dominada?: boolean;
  /** Ya le toca repaso. Manda sobre «Dominada»: es lo que hay que hacer con ella. */
  porRepasar?: boolean;
  /** Posición en la lista, para la entrada escalonada. Sin ella, entra sin demora. Solo los primeros
   *  `motionEscalon.max` renglones se animan: los que la lista monta al hacer scroll aparecen quietos
   *  (una animación de layout por renglón, a media lista, traba el scroll en gama media). */
  index?: number;
}

/**
 * Renglón de una lista de frases. Va dentro de una tarjeta blanca, con una línea fina entre uno y otro.
 *
 * Va memoizado porque las listas de packs llegan a cientos de renglones y sin
 * memo cualquier cambio de estado del padre los repinta todos.
 */
export const EntryRow = memo(function EntryRow({ entry, onPress, dominada = false, porRepasar = false, index = 0 }: Props) {
  const estado = porRepasar ? 'Por repasar' : dominada ? 'Dominada' : null;
  return (
    // La entrada va en un `Animated.View` aparte: `Presionable` anima su propio transform (la escala) y una
    // animación de layout en ese mismo nodo lo pisaría.
    <Animated.View entering={index < motionEscalon.max ? aparecerSubiendo(escalon(index)) : undefined}>
      <Presionable
        onPress={() => onPress(entry)}
        accessibilityRole="button"
        accessibilityLabel={[entry.phrase, entry.spanish_main, estado].filter(Boolean).join('. ')}
        style={styles.fila}
      >
        <View style={styles.textos}>
          <Text style={styles.frase}>{entry.phrase}</Text>
          <Text style={styles.traduccion}>{entry.spanish_main}</Text>
          <Credito usuario={entry.credito} />
          {estado || entry.vulgaridad > 0 ? (
            <View style={styles.etiquetas}>
              {estado ? <Badge label={estado} tone={porRepasar ? 'warn' : 'good'} /> : null}
              <RiskBadge vulgaridad={entry.vulgaridad} />
            </View>
          ) : null}
        </View>
        {entry.audio_en ? <AudioButton path={entry.audio_en} /> : null}
      </Presionable>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, paddingHorizontal: space.lg },
  textos: { flex: 1, gap: space.xs },
  frase: { fontFamily: font.family.bodyStrong, fontSize: font.size.md, color: color.text },
  traduccion: { fontFamily: font.family.body, fontSize: font.size.nota, lineHeight: font.size.nota * 1.4, color: color.textMuted },
  etiquetas: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
});
