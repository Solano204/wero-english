import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Card, Icon, ProgressBar } from '@/shared/ui';
import { conteo, miles } from '@/domain/texto';
import { color, font, space } from '@/theme';

interface Props {
  nombre: string;
  descripcion: string;
  vistas: number;
  dominadas: number;
  total: number;
  /** Sus audios ya vienen en el teléfono. */
  incluido: boolean;
  onPress: () => void;
}

/** Un pack de un mundo: nombre, descripción, barra de vistas y cuántas frases trae. */
export function TarjetaPack({ nombre, descripcion, vistas, dominadas, total, incluido, onPress }: Props) {
  return (
    <Card onPress={onPress} style={styles.card}>
      <View style={styles.cabeza}>
        <Text style={styles.nombre}>{nombre}</Text>
        {incluido ? <Icon name="check" size="sm" color={color.correct} accessibilityLabel="Ya incluido" /> : null}
        <Icon name="chevron-right" size="sm" color={color.textFaint} />
      </View>
      <Text style={styles.descripcion}>{descripcion}</Text>
      <ProgressBar value={vistas} total={Math.max(1, total)} tint={color.correct} height={4} />
      <View style={styles.cabeza}>
        <Text style={[styles.dato, styles.crece]}>
          {vistas > 0 ? `${miles(vistas)} vistas · ${miles(dominadas)} dominadas` : 'Sin empezar'}
        </Text>
        <Text style={styles.dato}>{conteo(total, 'frase')}</Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.sm },
  cabeza: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  nombre: { flex: 1, fontFamily: font.family.heading, fontSize: font.size.lg, color: color.text },
  descripcion: { fontFamily: font.family.body, fontSize: font.size.nota, lineHeight: font.size.nota * 1.4, color: color.textMuted },
  dato: { fontFamily: font.family.bodyStrong, fontSize: font.size.xs, fontVariant: ['tabular-nums'], color: color.textFaint },
  crece: { flex: 1 },
});
