import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { runOnJS, useAnimatedReaction, type SharedValue } from 'react-native-reanimated';
import { Badge, Card, FichaIcono, Icon, ProgressBar } from '@/shared/ui';
import { SectionTitle } from '@/shared/ui/SectionTitle';
import { Marcador } from '@/shared/ui/fx/Marcador';
import { useVisibilidad } from '@/shared/hooks/useVisibilidad';
import { aparecerZoom, color, font, space } from '@/theme';
import { conteo, plural } from '@/domain/texto';
import { useMovimientoReducido } from '@/shared/hooks/useMovimientoReducido';
import { useCelebracion } from '@/estado/useCelebracion';
import { contadorReto, diasQueQuedan, textoDiasReto } from '@/features/practicar/logic/reto';

interface Props {
  llevas: number;
  meta: number;
  cumplido: boolean;
  /** Lunes de la semana en curso, YYYY-MM-DD. */
  desde: string;
  /** Hoy, YYYY-MM-DD. */
  hoy: string;
  usuarioId: number | null;
  scrollY: SharedValue<number>;
}

/**
 * El reto de la semana: los días que quedan, el contador que rueda como marcador al entrar a la vista y su barra. Al
 * completarlo, una estrella que salta una vez por semana, sin confeti. Nada se mueve en bucle.
 */
export function RetoSemana({ llevas, meta, cumplido, desde, hoy, usuarioId, scrollY }: Props) {
  const reducido = useMovimientoReducido();
  const { ref, visible, alAcomodar } = useVisibilidad(scrollY);
  const [visto, setVisto] = useState(false);

  useAnimatedReaction(
    () => visible.get(),
    (ahora, antes) => {
      if (ahora === 1 && antes !== 1) runOnJS(setVisto)(true);
    }
  );

  const celebrar = useCelebracion(visto && cumplido, usuarioId, 'reto', desde);

  return (
    <Animated.View ref={ref} collapsable={false} onLayout={alAcomodar}>
      <SectionTitle title="Esta semana" variante="etiqueta" />
      <Card>
        <View style={styles.fila}>
          <FichaIcono icono="target" tinte="sol" />
          <Text style={styles.titulo}>Reto de la semana</Text>
          {cumplido ? null : <Badge label={textoDiasReto(diasQueQuedan(desde, hoy))} tone="accent" />}
        </View>
        <View
          style={styles.avance}
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={`${contadorReto(llevas, meta)} de ${meta} ${plural(meta, 'acierto')} esta semana`}
          accessibilityValue={{ min: 0, max: meta, now: Math.min(llevas, meta) }}
        >
          <View style={styles.contador}>
            <Marcador valor={visto ? contadorReto(llevas, meta) : 0} tamano={font.size.xxl} color={color.text} />
            <Text style={styles.de}>{`de ${conteo(meta, 'acierto')}`}</Text>
          </View>
          <ProgressBar value={visto ? llevas : 0} total={meta} height={8} />
        </View>
        {cumplido ? (
          <Animated.View
            key={celebrar ? 'celebra' : 'quieto'}
            entering={celebrar && !reducido ? aparecerZoom() : undefined}
            style={styles.completo}
          >
            <Icon name="star-filled" size="lg" color={color.star} />
            <Text style={[styles.cuerpo, styles.flex]}>{`Reto completo. ${conteo(meta, 'acierto')} esta semana.`}</Text>
          </Animated.View>
        ) : (
          <Text style={styles.cuerpo}>Cuenta lo que aciertas estudiando y jugando. Sin reloj y sin perder.</Text>
        )}
      </Card>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  titulo: { flex: 1, fontFamily: font.family.heading, fontSize: font.size.md, color: color.text },
  avance: { gap: space.sm },
  contador: { flexDirection: 'row', alignItems: 'baseline', gap: space.xs },
  de: { fontFamily: font.family.bodySemi, fontSize: font.size.fila, color: color.textMuted },
  completo: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  flex: { flex: 1 },
  cuerpo: { fontFamily: font.family.body, fontSize: font.size.sm, lineHeight: font.size.sm * 1.4, color: color.textMuted },
});
