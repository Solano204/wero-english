import React, { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Card, Icon, Presionable } from '@/shared/ui';
import { TOTAL_PASOS_ESCENARIO, numeroActo } from '@/domain/aventura';
import { acento, color, font, radius, space } from '@/theme';
import type { AvanceEscenario, EscenarioHistoria, FinalCual } from '@/types/aventura';

interface Props {
  indice: number;
  escenario: EscenarioHistoria;
  avance: AvanceEscenario | null;
  onPress: () => void;
}

const TEXTO_FINAL: Record<FinalCual, string> = {
  bueno: 'Final bueno',
  triste: 'Final triste',
  malo: 'Final malo',
};

function descripcionEstado(avance: AvanceEscenario | null): {
  texto: string;
  tono: 'neutro' | 'curso' | 'bueno' | 'triste' | 'malo';
} {
  if (!avance || avance.estado === 'sin_empezar') {
    return { texto: 'Sin empezar', tono: 'neutro' };
  }
  if (avance.estado === 'en_curso') {
    const acto = numeroActo(avance.actoId);
    return {
      texto: `En curso · Acto ${acto} de 3 (${avance.pasosHechos}/${TOTAL_PASOS_ESCENARIO})`,
      tono: 'curso',
    };
  }
  const fin = avance.finalCual;
  if (!fin) return { texto: 'Terminado', tono: 'bueno' };
  return {
    texto: `Terminado · ${TEXTO_FINAL[fin]}`,
    tono: fin,
  };
}

/** Tarjeta de un escenario en el mapa de Aventura, con su estado y final alcanzado. */
export const TarjetaEscenario = memo(function TarjetaEscenario({
  indice,
  escenario,
  avance,
  onPress,
}: Props) {
  const derecha = indice % 2 === 1;
  const terminado = avance?.estado === 'terminado';
  const enCurso = avance?.estado === 'en_curso';
  const estado = descripcionEstado(avance);

  return (
    <Presionable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Escenario ${indice + 1}: ${escenario.titulo}. ${estado.texto}`}
    >
      <Card compacta style={styles.tarjeta}>
        <View style={[styles.fila, derecha && styles.filaInvertida]}>
          <View
            style={[
              styles.nodo,
              enCurso && styles.nodoEnCurso,
              terminado && styles.nodoTerminado,
            ]}
          >
            {terminado ? (
              <Icon name="check" size="md" color={color.onPrimario} />
            ) : (
              <Text style={[styles.nodoNumero, enCurso && styles.nodoNumeroActivo]}>
                {indice + 1}
              </Text>
            )}
          </View>

          <View style={styles.textos}>
            <View style={styles.metaFila}>
              <Text style={styles.nivel}>{escenario.nivel}</Text>
              <View style={[styles.estadoPill, pillTono[estado.tono]]}>
                <Text style={[styles.estadoTexto, textoTono[estado.tono]]}>
                  {estado.texto}
                </Text>
              </View>
            </View>
            <Text style={styles.titulo}>{escenario.titulo}</Text>
            <Text style={styles.gancho} numberOfLines={2}>
              {escenario.gancho}
            </Text>
          </View>

          <Icon name="chevron-right" size="md" color={color.textFaint} />
        </View>
      </Card>
    </Presionable>
  );
});

const NODO = 48;

const styles = StyleSheet.create({
  tarjeta: {},
  fila: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  filaInvertida: { flexDirection: 'row-reverse' },
  nodo: {
    width: NODO,
    height: NODO,
    borderRadius: NODO / 2,
    backgroundColor: color.accentSoft,
    borderWidth: 2,
    borderColor: color.accentBorde,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nodoEnCurso: {
    backgroundColor: color.primario,
    borderColor: color.primario,
  },
  nodoTerminado: {
    backgroundColor: color.correct,
    borderColor: color.correct,
  },
  nodoNumero: {
    fontFamily: font.family.display,
    fontSize: font.size.lg,
    color: color.accent,
  },
  nodoNumeroActivo: { color: color.onPrimario },
  textos: { flex: 1, gap: space.xs },
  metaFila: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.xs },
  nivel: {
    fontFamily: font.family.bodyStrong,
    fontSize: font.size.xs,
    color: color.textFaint,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  estadoPill: {
    paddingHorizontal: space.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  estadoTexto: { fontFamily: font.family.bodyStrong, fontSize: font.size.xs },
  titulo: { fontFamily: font.family.heading, fontSize: font.size.md, color: color.text },
  gancho: {
    fontFamily: font.family.body,
    fontSize: font.size.sm,
    color: color.textMuted,
    lineHeight: font.size.sm * 1.45,
  },
});

const pillTono = StyleSheet.create({
  neutro: { backgroundColor: color.surfaceAlt, borderColor: color.border },
  curso: { backgroundColor: color.accentSoft, borderColor: color.accentBorde },
  bueno: { backgroundColor: color.correctSoft, borderColor: color.correct },
  triste: { backgroundColor: color.accentSoft, borderColor: color.accentBorde },
  malo: { backgroundColor: color.wrongSoft, borderColor: acento.terracota },
});

const textoTono = StyleSheet.create({
  neutro: { color: color.textMuted },
  curso: { color: color.accent },
  bueno: { color: color.correct },
  triste: { color: color.accent },
  malo: { color: acento.terracota },
});
