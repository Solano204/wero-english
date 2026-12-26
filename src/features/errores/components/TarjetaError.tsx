import React, { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { origenDeError } from '@/domain/notas';
import { AudioButton, Badge, BotonNota, Card, Icon } from '@/shared/ui';
import { anuncioDeError, anuncioGravedad, comoSuena } from '@/domain/errores';
import { aparecerSubiendo, color, escalon, font, space, tono } from '@/theme';
import { useMovimientoReducido } from '@/shared/hooks/useMovimientoReducido';
import type { ErrorCard } from '@/types';
import { MedidorGravedad } from './MedidorGravedad';

/** Ancho de la columna de los íconos: el de `md`, para que los dos renglones queden alineados. */
const ANCHO_ICONO = 20;

interface Props {
  error: ErrorCard;
  /** Posición en la lista, para la entrada escalonada. */
  indice: number;
  /** Solo las primeras de una lista entran animadas; el resto aparece directo. */
  animar: boolean;
  onAbrir: (errorId: string) => void;
}

/**
 * Un error de la lista: arriba su gravedad y, si se puede contar, «Para contar»; luego lo que dices tachado con una ✕ en
 * `wrong`, a qué suena, y lo correcto con una ✓ en `correct` y su audio. La entrada va en un `Animated.View` aparte
 * porque `Card` anima su propia escala al presionar. Para el lector de pantalla es un solo botón que dice el malentendido completo y su gravedad.
 */
export const TarjetaError = memo(function TarjetaError({ error: e, indice, animar, onAbrir }: Props) {
  const reducido = useMovimientoReducido();
  const abrir = () => onAbrir(e.id);
  const descripcion = `${anuncioDeError(e)} ${anuncioGravedad(e.gravedad)}.${e.compartible ? ' Para contar.' : ''}`;

  return (
    <Animated.View entering={animar && !reducido ? aparecerSubiendo(escalon(indice)) : undefined}>
      <Card onPress={abrir} accessibilityLabel={descripcion}>
        <View style={styles.cabeza}>
          <MedidorGravedad gravedad={e.gravedad} />
          {e.compartible ? <Badge label="Para contar" tone="accent" /> : null}
        </View>
        <View style={styles.renglon}>
          <View style={styles.icono}>
            <Icon name="close" size="md" color={color.wrong} />
          </View>
          <View style={styles.textos}>
            <Text style={styles.dice}>{e.lo_que_dices}</Text>
            <Text style={styles.entienden}>{comoSuena(e.lo_que_entienden)}</Text>
          </View>
        </View>
        <View style={[styles.renglon, styles.bien]}>
          <Icon name="check" size="md" color={color.correct} />
          <Text style={styles.correcto}>{e.lo_correcto}</Text>
          <AudioButton path={e.audio} size="sm" descripcion="Escuchar lo correcto" />
          <BotonNota origen={origenDeError(e)} />
        </View>
      </Card>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  cabeza: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm },
  renglon: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  bien: { alignItems: 'center' },
  icono: { width: ANCHO_ICONO, alignItems: 'center' },
  textos: { flex: 1, gap: space.xs },
  dice: {
    fontFamily: font.family.bodyStrong,
    fontSize: font.size.md,
    lineHeight: font.size.md * 1.35,
    color: color.wrong,
    textDecorationLine: 'line-through',
  },
  entienden: { fontFamily: font.family.body, fontSize: font.size.sm, lineHeight: font.size.sm * 1.45, color: tono.aviso.texto },
  correcto: { flex: 1, fontFamily: font.family.heading, fontSize: font.size.lg, lineHeight: font.size.lg * 1.3, color: color.correct },
});
