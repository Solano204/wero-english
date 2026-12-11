import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button, Presionable } from '@/shared/ui';
import { METAS_ONBOARDING } from '@/features/cuenta/hooks/usePrimerosPasos';
import { color, font, layout, radius, shadow, space } from '@/theme';

interface Props {
  metaDiaria: number;
  onElegir: (valor: number) => void;
  onSiguiente: () => void;
  onSaltar: () => void;
}

/**
 * Paso de meta diaria en Onboarding (mockup 87): 5 / 15 (Recomendado) / 30 frases por sesión,
 * antes del resumen final.
 */
export function PasoMeta({ metaDiaria, onElegir, onSiguiente, onSaltar }: Props) {
  return (
    <View style={styles.paso}>
      <Text style={styles.titulo} accessibilityRole="header">
        ¿Cuántas frases quieres por sesión?
      </Text>
      <View style={styles.opciones} accessibilityRole="radiogroup">
        {METAS_ONBOARDING.map((op) => {
          const elegida = metaDiaria === op.valor;
          return (
            <Presionable
              key={op.valor}
              onPress={() => onElegir(op.valor)}
              accessibilityRole="radio"
              accessibilityState={{ checked: elegida }}
              accessibilityLabel={`${op.valor} ${op.subtitulo}, ${op.etiqueta}`}
              style={[styles.card, elegida && styles.cardOn]}
            >
              <View style={styles.izq}>
                <Text style={[styles.numero, elegida && styles.numeroOn]}>{op.valor}</Text>
                <Text style={styles.sub}>{op.subtitulo}</Text>
              </View>
              <Text style={[styles.etiqueta, elegida && styles.etiquetaOn]}>{op.etiqueta}</Text>
            </Presionable>
          );
        })}
      </View>
      <View style={styles.pie}>
        <Button label="Siguiente" onPress={onSiguiente} full size="lg" />
        <Presionable
          onPress={onSaltar}
          accessibilityRole="button"
          accessibilityLabel="Saltar la configuración"
          style={styles.saltar}
        >
          <Text style={styles.saltarTexto}>Saltar la configuración</Text>
        </Presionable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  paso: { gap: space.lg },
  titulo: {
    fontSize: font.size.xxl,
    letterSpacing: font.size.xxl * -0.015,
    fontFamily: font.family.display,
    color: color.text,
  },
  opciones: { gap: space.md },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.lg,
    paddingVertical: space.lg,
    borderRadius: radius.lg,
    backgroundColor: color.cardVidrio,
    borderWidth: 1,
    borderColor: color.bordeVidrio,
    ...shadow.card,
  },
  cardOn: {
    backgroundColor: color.accentSoft,
    borderColor: color.primario,
  },
  izq: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  numero: { fontFamily: font.family.display, fontSize: font.size.xxl, color: color.text },
  numeroOn: { color: color.accent },
  sub: { fontFamily: font.family.body, fontSize: font.size.sm, color: color.textMuted },
  etiqueta: { fontFamily: font.family.bodyStrong, fontSize: font.size.sm, color: color.textMuted },
  etiquetaOn: { color: color.accent },
  pie: { gap: space.sm, marginTop: space.md },
  saltar: { minHeight: layout.tapMin, alignItems: 'center', justifyContent: 'center' },
  saltarTexto: { fontFamily: font.family.body, fontSize: font.size.md, color: color.accent },
});
