import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AudioButton, Button, Card } from '@/shared/ui';
import { useHaySonido } from '@/shared/hooks/useHaySonido';
import { PuntosRepeticion } from '@/shared/ui/fx/PuntosRepeticion';
import { Traduccion } from '@/features/aventura/components/Traduccion';
import { color, font, space } from '@/theme';

interface Props {
  opcionTexto: string;
  traduccion?: string;
  /** The audio of the line to repeat. Without it (or before it is on the phone) there is no listen button. */
  audio?: string | null;
  /** The line is playing right now: the repetitions have not started. */
  oyendo?: boolean;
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
  traduccion,
  audio = null,
  oyendo = false,
  ronda,
  activo,
  completo,
  esUltimoPaso,
  onAlternar,
  onSiguiente,
}: Props) {
  const hayAudio = useHaySonido(audio);

  return (
    <Card style={styles.card}>
      <Text style={styles.etiqueta}>{oyendo ? 'Tu turno · Escucha primero' : 'Tu turno · Repite en voz alta'}</Text>
      <Text style={styles.frase}>{opcionTexto}</Text>
      {traduccion ? <Traduccion texto={traduccion} /> : null}
      {audio && hayAudio ? <AudioButton path={audio} size="sm" label="Escuchar la frase" /> : null}

      <View style={styles.repeticionZona}>
        <PuntosRepeticion ronda={ronda} />
        <Text style={styles.rondaTexto}>
          {oyendo ? 'Escucha cómo suena' : completo ? 'Repetición completa' : `Repetición ${ronda} de 3`}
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
