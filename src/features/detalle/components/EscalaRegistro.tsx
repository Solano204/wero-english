import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/shared/ui/Icon';
import { PASOS_REGISTRO, PASO_EXPLICITO, pasoRegistro, textoRegistro } from '@/domain/registro';
import { color, font, layout, radius, space, tono } from '@/theme';

/** Los cinco pasos del registro en tres segmentos: cada uno junta los pasos vecinos. */
const SEGMENTOS = [
  { nombre: 'Formal', pasos: [0, 1] },
  { nombre: 'Informal', pasos: [2, 3] },
  { nombre: 'Con amigos', pasos: [PASO_EXPLICITO] },
] as const;

interface Props {
  registro: string;
  vulgaridad: number;
}

/**
 * El registro de la frase en tres segmentos, con el suyo encendido. El encendido dice el paso exacto («Neutro», «Muy
 * informal»), así que no se pierde nada de la escala de cinco. El lenguaje explícito va en `riskStrong` con su ícono:
 * nunca solo color. El lector de pantalla dice «Registro: muy informal, 4 de 5».
 */
export function EscalaRegistro({ registro, vulgaridad }: Props) {
  const actual = pasoRegistro(registro, vulgaridad);
  return (
    <View style={styles.fila} accessible accessibilityRole="text" accessibilityLabel={textoRegistro(actual)}>
      {SEGMENTOS.map(({ nombre, pasos }) => {
        const encendido = (pasos as readonly number[]).includes(actual);
        const explicito = encendido && actual === PASO_EXPLICITO;
        return (
          <View key={nombre} style={[styles.segmento, encendido && styles.encendido, explicito && styles.explicito]}>
            {explicito ? <Icon name="warning" size="sm" color={tono.oscuro.texto} /> : null}
            <Text style={[styles.texto, encendido && styles.textoEncendido]}>
              {encendido && !explicito ? PASOS_REGISTRO[actual] : nombre}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', gap: space.sm },
  segmento: {
    flex: 1,
    minHeight: layout.chip,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs,
    borderRadius: radius.sm,
    backgroundColor: color.bg,
  },
  encendido: { backgroundColor: tono.oscuro.fondo },
  explicito: { backgroundColor: color.riskStrong },
  texto: { fontFamily: font.family.bodyStrong, fontSize: font.size.sm, color: color.textMuted, textAlign: 'center' },
  textoEncendido: { color: tono.oscuro.texto },
});
