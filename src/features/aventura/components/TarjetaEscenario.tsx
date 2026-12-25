import React, { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Badge, Button, Card, Icon, ProgressBar } from '@/shared/ui';
import { EscenaActo } from '@/features/aventura/components/EscenaActo';
import { TOTAL_PASOS_ESCENARIO, numeroActo } from '@/domain/aventura';
import { acento, color, font, radius, space, tono } from '@/theme';
import type { AvanceEscenario, EscenarioHistoria, FinalCual } from '@/types/aventura';

interface Props {
  indice: number;
  escenario: EscenarioHistoria;
  avance: AvanceEscenario | null;
  onPress: () => void;
}

const TEXTO_FINAL: Record<FinalCual, string> = { bueno: 'Final bueno', triste: 'Final triste', malo: 'Final malo' };

function textoEstado(avance: AvanceEscenario | null): string {
  if (!avance || avance.estado === 'sin_empezar') return 'Sin empezar';
  if (avance.estado === 'en_curso') return `En curso · Acto ${numeroActo(avance.actoId)} de 3`;
  return avance.finalCual ? `Terminado · ${TEXTO_FINAL[avance.finalCual]}` : 'Terminado';
}

/** Una historia en la lista de Aventura: su número (o su palomita), de qué trata y cómo vas. */
export const TarjetaEscenario = memo(function TarjetaEscenario({ indice, escenario, avance, onPress }: Props) {
  const terminado = avance?.estado === 'terminado';
  const estado = textoEstado(avance);
  return (
    <Card compacta style={styles.fila} onPress={onPress} accessibilityLabel={`Historia ${indice + 1}: ${escenario.titulo}. ${escenario.gancho} ${escenario.nivel}. ${estado}`}>
      <View style={[styles.nodo, terminado && styles.nodoTerminado]}>
        {terminado ? <Icon name="check" size="sm" color={color.onPrimario} /> : <Text style={styles.numero}>{indice + 1}</Text>}
      </View>
      <View style={styles.textos}>
        <Text style={styles.titulo}>{escenario.titulo}</Text>
        <Text style={styles.gancho}>{escenario.gancho}</Text>
        <Text style={[styles.estado, terminado && styles.estadoTerminado]}>{`${escenario.nivel} · ${estado}`}</Text>
      </View>
      <Icon name="chevron-right" size="sm" color={color.textFaint} />
    </Card>
  );
});

/** La historia en curso, arriba de la lista: la escena donde se quedó y el botón para seguirla. */
export function EscenarioEnCurso({ escenario, avance, onPress }: Omit<Props, 'indice' | 'avance'> & { avance: AvanceEscenario }) {
  return (
    <Card>
      <EscenaActo escenarioId={escenario.id} actoId={avance.actoId} />
      <View style={styles.etiquetas}>
        <Badge label="En curso" tone="warn" />
        <Badge label={escenario.nivel} />
      </View>
      <Text style={styles.tituloGrande} accessibilityRole="header">
        {escenario.titulo}
      </Text>
      <Text style={styles.gancho}>{escenario.gancho}</Text>
      <View style={styles.avance}>
        <View style={styles.barra}>
          <ProgressBar value={avance.pasosHechos} total={TOTAL_PASOS_ESCENARIO} tint={acento.ambar} />
        </View>
        <Text style={styles.estado}>{`Acto ${numeroActo(avance.actoId)} de 3`}</Text>
      </View>
      <Button label="Seguir la historia" onPress={onPress} full />
    </Card>
  );
}

const NODO = 36;

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  nodo: { width: NODO, height: NODO, borderRadius: radius.pill, backgroundColor: tono.aviso.fondo, alignItems: 'center', justifyContent: 'center' },
  nodoTerminado: { backgroundColor: color.correct },
  numero: { fontFamily: font.family.heading, fontSize: font.size.fila, color: tono.aviso.texto },
  textos: { flex: 1, gap: space.xs },
  titulo: { fontFamily: font.family.heading, fontSize: font.size.md, color: color.text },
  tituloGrande: { fontFamily: font.family.display, fontSize: font.size.xl, color: color.text },
  gancho: { fontFamily: font.family.body, fontSize: font.size.sm, lineHeight: font.size.sm * 1.45, color: color.textMuted },
  estado: { fontFamily: font.family.bodyStrong, fontSize: font.size.xs, color: color.textMuted },
  estadoTerminado: { color: color.correct },
  etiquetas: { flexDirection: 'row', gap: space.sm },
  avance: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  barra: { flex: 1 },
});
