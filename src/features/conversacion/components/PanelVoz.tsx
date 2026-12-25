import React, { type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { conteo } from '@/domain/texto';
import type { LineaVoz } from '@/domain/transcripcionVoz';
import { Button } from '@/shared/ui';
import { color, font, radius, space } from '@/theme';

interface Props {
  tipo: 'conectando' | 'hablando' | 'terminada';
  ultima?: LineaVoz;
  /** Cuántas frases dijo la persona. */
  frases: number;
  onResumen: () => void;
  /** El botón de terminar o de volver a hablar. */
  children: ReactNode;
}

/** Alturas de la onda, en dp: un dibujo fijo, no el volumen (la app no lo mide mientras habla Wero). */
const ONDA = [8, 16, 12, 24, 16, 8, 20, 12, 24, 16, 20, 8, 16, 24, 12, 16, 8, 12];

/** Abajo de la conversación: quién habla, el botón y, al terminar, el resumen. */
export function PanelVoz({ tipo, ultima, frases, onResumen, children }: Props) {
  const hablaWero = tipo === 'hablando' && ultima?.quien === 'wero' && !ultima.cerrada;
  const estado = tipo === 'conectando' ? 'Conectando…' : tipo === 'terminada' ? 'Terminó la conversación' : hablaWero ? 'Wero está hablando…' : 'Te escucho…';
  return (
    <View style={styles.panel}>
      <View style={styles.fila}>
        <View style={styles.textos}>
          {tipo === 'terminada' ? null : (
            <View style={styles.onda} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              {ONDA.map((alto, i) => (
                <View key={i} style={[styles.barra, { height: hablaWero ? alto : BARRA }, hablaWero && styles.barraOn]} />
              ))}
            </View>
          )}
          <Text style={styles.estado} accessibilityLiveRegion="polite">
            {estado}
          </Text>
          {tipo === 'terminada' ? <Text style={styles.detalle}>{`Dijiste ${conteo(frases, 'frase')}. Toca el micrófono para empezar otra.`}</Text> : null}
        </View>
        {children}
      </View>
      {tipo === 'terminada' && frases > 0 ? <Button label="Ver mi resumen" onPress={onResumen} full /> : null}
    </View>
  );
}

const BARRA = 4;

const styles = StyleSheet.create({
  panel: { gap: space.lg, padding: space.lg, marginTop: space.sm, borderRadius: radius.xl, backgroundColor: color.cardVidrio },
  fila: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  textos: { flex: 1, gap: space.sm },
  onda: { height: 24, flexDirection: 'row', alignItems: 'center', gap: space.xs },
  barra: { width: BARRA, borderRadius: radius.pill, backgroundColor: color.borderStrong },
  barraOn: { backgroundColor: color.primario },
  estado: { fontFamily: font.family.bodyStrong, fontSize: font.size.sm, color: color.text },
  detalle: { fontFamily: font.family.body, fontSize: font.size.sm, color: color.textMuted },
});
