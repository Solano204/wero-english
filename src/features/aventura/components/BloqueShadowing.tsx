import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button, Card } from '@/shared/ui';
import { PuntosRepeticion } from '@/shared/ui/fx/PuntosRepeticion';
import { color, font, space } from '@/theme';

interface Props {
  opcionTexto: string;
  ronda: 1 | 2 | 3;
  activo: boolean;
  completo: boolean;
  esUltimoPaso: boolean;
  onAlternar: () => void;
  onSiguiente: () => void;
}

/**
 * Shadowing de Aventura: reutiliza `PuntosRepeticion` y la cadencia de 3
 * repeticiones en voz alta de EarModeScreen, sin reconocimiento contra modelo.
 */
export function BloqueShadowing({
  opcionTexto,
  ronda,
  activo,
  completo,
  esUltimoPaso,
  onAlternar,
  onSiguiente,
}: Props) {
  return (
    <Card elevated style={styles.card}>
      <Text style={styles.etiqueta}>Tu turno · Repite en voz alta</Text>
      <Text style={styles.frase}>{opcionTexto}</Text>

      <View style={styles.repeticionZona}>
        <PuntosRepeticion ronda={ronda} />
        <Text style={styles.rondaTexto}>
          {completo ? 'Repetición completa' : `Repetición ${ronda} de 3`}
        </Text>
      </View>

      <View style={styles.acciones}>
        <Button
          label={completo ? 'Repetir otra vez' : activo ? 'Pausar' : 'Reanudar'}
          icon={activo ? 'pause' : 'play'}
          variant="secondary"
          onPress={onAlternar}
          full
        />
        <Button
          label={esUltimoPaso ? 'Ver desenlace' : 'Siguiente'}
          icon="arrow-right"
          iconAlFinal
          onPress={onSiguiente}
          full
        />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  etiqueta: {
    fontFamily: font.family.bodyStrong,
    fontSize: font.size.xs,
    color: color.accent,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  frase: {
    fontFamily: font.family.heading,
    fontSize: font.size.lg,
    color: color.text,
    lineHeight: font.size.lg * 1.4,
  },
  repeticionZona: { alignItems: 'center', gap: space.xs, paddingVertical: space.xs },
  rondaTexto: { fontFamily: font.family.body, fontSize: font.size.sm, color: color.textMuted },
  acciones: { gap: space.sm },
});
